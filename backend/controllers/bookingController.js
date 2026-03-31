const prisma = require('../config/db');
const {
  sendConfirmationEmail,
  sendUpdateEmail,
  sendServiceFinalizedEmail,
  sendMechanicAssignedCustomerEmail
} = require('../utils/emailUtil');
const { getIO } = require('../utils/socket');

const SLOT_LABELS = ['8:00 AM', '9:00 AM', '10:30 AM', '1:00 PM', '2:30 PM', '4:00 PM'];
const ACTIVE_SLOT_STATUSES = ['Pending', 'In Progress', 'Estimate Pending Approval', 'Estimate Approved', 'Estimate Rejected'];
const CANCELLABLE_STATUSES = ['Pending', 'Estimate Pending Approval', 'Estimate Approved', 'Estimate Rejected'];

const isMechanicMarkedActive = (notificationPrefs) => {
  if (!notificationPrefs || typeof notificationPrefs !== 'object' || Array.isArray(notificationPrefs)) {
    return true;
  }

  if (typeof notificationPrefs.mechanicAvailability?.isActive === 'boolean') {
    return notificationPrefs.mechanicAvailability.isActive;
  }

  return true;
};

const parseTimeLabelToMinutes = (label) => {
  const match = String(label || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return null;

  let hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  const period = match[3].toUpperCase();

  if (period === 'PM' && hour !== 12) hour += 12;
  if (period === 'AM' && hour === 12) hour = 0;

  return hour * 60 + minute;
};

const normalizeDate = (dateInput) => {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return null;
  date.setHours(0, 0, 0, 0);
  return date;
};

const formatDateKey = (dateInput) => {
  const date = normalizeDate(dateInput);
  if (!date) return null;

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatDisplayDate = (dateInput) => {
  const date = normalizeDate(dateInput);
  if (!date) return null;

  const month = date.toLocaleString('default', { month: 'long' });
  const day = String(date.getDate()).padStart(2, '0');
  return `${month} ${day}, ${date.getFullYear()}`;
};

const parseStoredAppointmentTime = (value) => {
  const normalized = String(value || '')
    .replace(/Â·|Ã‚Â·/g, '·')
    .trim();

  const [datePartRaw, slotLabelRaw] = normalized.split('·').map((part) => part.trim());
  if (!datePartRaw || !slotLabelRaw) return null;

  const date = normalizeDate(datePartRaw);
  if (!date) return null;

  return {
    date,
    dateKey: formatDateKey(date),
    slotLabel: slotLabelRaw
  };
};

const normalizeStoredTimeValue = (value) => {
  const parsed = parseStoredAppointmentTime(value);
  if (!parsed) return String(value || '');
  return `${formatDisplayDate(parsed.date)} · ${parsed.slotLabel}`;
};

const getDayConfig = (settings, dateInput) => {
  const date = normalizeDate(dateInput);
  if (!date) {
    return { closed: true, reason: 'Invalid booking date', slotLabels: [] };
  }

  const day = date.getDay();
  if (day === 6) {
    return { closed: true, reason: 'Saturday is closed', slotLabels: [] };
  }

  if (day === 0 && !settings?.sundayOpen) {
    return { closed: true, reason: 'Sunday is closed', slotLabels: [] };
  }

  const openTime = day === 0 ? (settings?.monFriOpen || '08:00') : (settings?.monFriOpen || '08:00');
  const closeTime = day === 0 ? (settings?.monFriClose || '17:30') : (settings?.monFriClose || '17:30');
  const openMinutes = parseTimeLabelToMinutes(convert24hTo12h(openTime));
  const closeMinutes = parseTimeLabelToMinutes(convert24hTo12h(closeTime));

  const slotLabels = SLOT_LABELS.filter((slot) => {
    const slotMinutes = parseTimeLabelToMinutes(slot);
    return slotMinutes !== null && slotMinutes >= openMinutes && slotMinutes < closeMinutes;
  });

  return {
    closed: slotLabels.length === 0,
    reason: slotLabels.length === 0 ? 'No booking slots available for this date' : null,
    slotLabels
  };
};

const convert24hTo12h = (value) => {
  const [hourString = '8', minuteString = '00'] = String(value || '08:00').split(':');
  let hour = parseInt(hourString, 10);
  const minute = minuteString.padStart(2, '0');
  const period = hour >= 12 ? 'PM' : 'AM';
  if (hour === 0) hour = 12;
  if (hour > 12) hour -= 12;
  return `${hour}:${minute} ${period}`;
};

const getActiveAppointments = async () => {
  const appointments = await prisma.appointment.findMany({
    where: { status: { in: ACTIVE_SLOT_STATUSES } },
    select: {
      id: true,
      userId: true,
      mechanicId: true,
      time: true,
      status: true
    }
  });

  return appointments.map((appointment) => ({
    ...appointment,
    parsedTime: parseStoredAppointmentTime(appointment.time)
  }));
};

const getMechanicsWithWorkload = async () => (
  prisma.user.findMany({
    where: { role: 'MECHANIC' },
    select: {
      id: true,
      name: true,
      notificationPrefs: true,
      mechanicAssignments: {
        where: { status: { in: ACTIVE_SLOT_STATUSES } },
        select: { id: true, time: true, status: true }
      }
    }
  })
);

const getSlotContext = async ({ dateKey, slotLabel, excludeAppointmentId = null }) => {
  const [settings, mechanics, activeAppointments] = await Promise.all([
    prisma.settings.findFirst(),
    getMechanicsWithWorkload(),
    getActiveAppointments()
  ]);

  const sameSlotAppointments = activeAppointments.filter((appointment) =>
    appointment.parsedTime &&
    appointment.parsedTime.dateKey === dateKey &&
    appointment.parsedTime.slotLabel === slotLabel &&
    appointment.id !== excludeAppointmentId
  );

  const busyMechanicIds = new Set(
    sameSlotAppointments
      .map((appointment) => appointment.mechanicId)
      .filter((mechanicId) => mechanicId !== null && mechanicId !== undefined)
  );

  const availableMechanics = mechanics
    .filter((mechanic) => isMechanicMarkedActive(mechanic.notificationPrefs))
    .filter((mechanic) => !busyMechanicIds.has(mechanic.id))
    .sort((left, right) => left.mechanicAssignments.length - right.mechanicAssignments.length);

  return {
    settings,
    mechanics,
    activeAppointments,
    sameSlotAppointments,
    availableMechanics
  };
};

const buildAvailabilityPayload = async ({ dateInput, excludeAppointmentId = null }) => {
  const date = normalizeDate(dateInput);
  const dateKey = formatDateKey(date);
  const { settings, sameSlotAppointments, availableMechanics } = await getSlotContext({
    dateKey,
    slotLabel: SLOT_LABELS[0],
    excludeAppointmentId
  });

  const dayConfig = getDayConfig(settings, date);
  if (dayConfig.closed) {
    return {
      date: dateKey,
      closed: true,
      reason: dayConfig.reason,
      slots: []
    };
  }

  const activeAppointments = await getActiveAppointments();
  const mechanics = await getMechanicsWithWorkload();

  const slots = dayConfig.slotLabels.map((slotLabel) => {
    const bookedAtSlot = activeAppointments.filter((appointment) =>
      appointment.parsedTime &&
      appointment.parsedTime.dateKey === dateKey &&
      appointment.parsedTime.slotLabel === slotLabel &&
      appointment.id !== excludeAppointmentId
    );

    const busyIds = new Set(bookedAtSlot.map((appointment) => appointment.mechanicId).filter(Boolean));
    const freeMechanics = mechanics
      .filter((mechanic) => isMechanicMarkedActive(mechanic.notificationPrefs))
      .filter((mechanic) => !busyIds.has(mechanic.id));

    return {
      label: slotLabel,
      available: freeMechanics.length > 0,
      bookedCount: bookedAtSlot.length,
      availableMechanics: freeMechanics.length
    };
  });

  return {
    date: dateKey,
    closed: false,
    reason: null,
    slots
  };
};

const ensureBookingSlotAvailable = async ({ time, userId, excludeAppointmentId = null, preferredMechanicId = null }) => {
  const safeTimeValue = String(time || '').replace(/·/g, 'Â·');
  let parsedTime = parseStoredAppointmentTime(safeTimeValue);

  if (!parsedTime) {
    const rawValue = String(time || '').trim();
    const match = rawValue.match(/^(.*?)[\s·ÂÃ‚]*?(\d{1,2}:\d{2}\s*[AP]M)$/i);
    const datePartRaw = match?.[1]?.replace(/[·ÂÃ‚]+/g, '').trim();
    const slotLabelRaw = match?.[2]?.trim();
    const parsedDate = datePartRaw ? normalizeDate(datePartRaw) : null;

    if (parsedDate && slotLabelRaw) {
      parsedTime = {
        date: parsedDate,
        dateKey: formatDateKey(parsedDate),
        slotLabel: slotLabelRaw
      };
    }
  }

  if (!parsedTime) {
    return { ok: false, status: 400, error: 'Invalid booking time format' };
  }

  const { settings, activeAppointments, availableMechanics } = await getSlotContext({
    dateKey: parsedTime.dateKey,
    slotLabel: parsedTime.slotLabel,
    excludeAppointmentId
  });

  const dayConfig = getDayConfig(settings, parsedTime.date);
  if (dayConfig.closed) {
    return { ok: false, status: 400, error: dayConfig.reason };
  }

  if (!dayConfig.slotLabels.includes(parsedTime.slotLabel)) {
    return { ok: false, status: 400, error: 'Selected time slot is outside booking hours' };
  }

  const hasCustomerConflict = activeAppointments.some((appointment) =>
    appointment.userId === userId &&
    appointment.parsedTime &&
    appointment.parsedTime.dateKey === parsedTime.dateKey &&
    appointment.parsedTime.slotLabel === parsedTime.slotLabel &&
    appointment.id !== excludeAppointmentId
  );

  if (hasCustomerConflict) {
    return { ok: false, status: 409, error: 'You already have another booking at this time' };
  }

  if (availableMechanics.length === 0) {
    return { ok: false, status: 409, error: 'Selected time slot is fully booked. Please choose another time.' };
  }

  const assignedMechanic = availableMechanics.find((mechanic) => mechanic.id === preferredMechanicId) || availableMechanics[0];

  return {
    ok: true,
    parsedTime,
    normalizedTime: `${formatDisplayDate(parsedTime.date)} · ${parsedTime.slotLabel}`,
    assignedMechanic
  };
};

const buildInvoiceValues = async (appointmentId, laborCost, notes) => {
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: { parts: true, user: true }
  });

  if (!appointment) {
    return { error: 'Appointment not found' };
  }

  const settings = await prisma.settings.findFirst();
  const taxRate = settings?.taxRate || 8.0;
  const loyaltyDiscountRate = settings?.loyaltyDiscountRate || 10.0;
  const loyaltyEnabled = settings?.loyaltyDiscounts && settings?.loyaltyDiscountRate;

  const partsTotal = appointment.parts.reduce((sum, jobPart) => sum + ((jobPart.quantity || 0) * (jobPart.priceAtTime || 0)), 0);
  const labor = parseFloat(laborCost) || 0;
  const discountAmount = loyaltyEnabled ? ((partsTotal + labor) * loyaltyDiscountRate) / 100 : 0;
  const subtotal = partsTotal + labor - discountAmount;
  const taxAmount = (subtotal * taxRate) / 100;
  const totalAmount = subtotal + taxAmount;

  const invoice = await prisma.invoice.upsert({
    where: { appointmentId },
    update: {
      laborCost: labor,
      partsTotal,
      tax: taxAmount,
      discountAmount,
      totalAmount,
      notes
    },
    create: {
      appointmentId,
      invoiceNumber: `INV-${Date.now()}-${appointmentId}`,
      laborCost: labor,
      partsTotal,
      tax: taxAmount,
      discountAmount,
      totalAmount,
      notes
    }
  });

  await prisma.appointment.update({
    where: { id: appointmentId },
    data: { amount: totalAmount }
  });

  return {
    appointment,
    invoice,
    totals: {
      partsTotal,
      labor,
      discountAmount,
      taxAmount,
      totalAmount
    }
  };
};

const getBookingAvailability = async (req, res) => {
  const { date, excludeAppointmentId } = req.query;

  if (!date) {
    return res.status(400).json({ error: 'date query is required in YYYY-MM-DD format' });
  }

  try {
    const payload = await buildAvailabilityPayload({
      dateInput: date,
      excludeAppointmentId: excludeAppointmentId ? parseInt(excludeAppointmentId, 10) : null
    });
    res.json(payload);
  } catch (error) {
    console.error('Error loading booking availability:', error);
    res.status(500).json({ error: 'Failed to load booking availability' });
  }
};

const createBooking = async (req, res) => {
  const { service, time, vehicleId } = req.body;

  if (!service || !time || !vehicleId) {
    return res.status(400).json({ error: 'Please provide service, time, and vehicleId' });
  }

  try {
    const parsedVehicleId = parseInt(vehicleId, 10);

    if (Number.isNaN(parsedVehicleId)) {
      return res.status(400).json({ error: 'Invalid vehicle selected' });
    }

    const vehicle = await prisma.vehicle.findFirst({
      where: {
        id: parsedVehicleId,
        ownerId: req.user.id
      }
    });

    if (!vehicle) {
      return res.status(404).json({ error: 'Selected vehicle was not found for this account' });
    }

    const slotCheck = await ensureBookingSlotAvailable({
      time,
      userId: req.user.id
    });

    if (!slotCheck.ok) {
      return res.status(slotCheck.status).json({ error: slotCheck.error });
    }

    const appointment = await prisma.appointment.create({
      data: {
        service,
        time: slotCheck.normalizedTime,
        status: 'Pending',
        stage: 'Pending',
        userId: req.user.id,
        vehicleId: parsedVehicleId,
        mechanicId: slotCheck.assignedMechanic.id
      },
      include: {
        mechanic: {
          select: { id: true, name: true }
        },
        vehicle: true
      }
    });

    res.status(201).json({
      message: 'Booking successful',
      appointment
    });

    try {
      const io = getIO();
      io.to(`user_${req.user.id}`).emit('booking_confirmed_customer', {
        appointmentId: appointment.id,
        service: appointment.service,
        message: `Your booking for ${appointment.service} has been confirmed.`
      });

      io.to(`user_${slotCheck.assignedMechanic.id}`).emit('mechanic_job_assigned', {
        appointmentId: appointment.id,
        service: appointment.service,
        time: appointment.time,
        message: `New job assigned: ${appointment.service}`
      });
    } catch (socketError) {
      console.error('Booking confirmation socket emit failed:', socketError.message);
    }

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (user?.email) {
      sendConfirmationEmail(user.email, user.name || 'Customer', appointment).catch((emailError) => {
        console.error('Booking confirmation email failed:', emailError.message);
      });
    }
  } catch (error) {
    console.error('Error creating booking:', error);
    res.status(500).json({ error: 'Server error while creating booking' });
  }
};

const getCustomerBookings = async (req, res) => {
  try {
    const appointments = await prisma.appointment.findMany({
      where: { userId: req.user.id },
      include: {
        mechanic: {
          select: { id: true, name: true, speciality: true }
        },
        user: {
          select: { id: true, name: true, email: true, phone: true }
        },
        vehicle: true,
        invoice: true,
        parts: { include: { part: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json(appointments);
  } catch (error) {
    console.error('Error fetching bookings:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

const getMechanicJobs = async (req, res) => {
  try {
    const appointments = await prisma.appointment.findMany({
      where: { mechanicId: req.user.id },
      include: {
        user: {
          select: { id: true, name: true, phone: true, email: true }
        },
        vehicle: true,
        invoice: true
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json(appointments);
  } catch (error) {
    console.error('Error fetching mechanic jobs:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

const getAllBookings = async (req, res) => {
  try {
    const appointments = await prisma.appointment.findMany({
      include: {
        user: {
          select: { id: true, name: true, email: true }
        },
        mechanic: {
          select: { id: true, name: true }
        },
        vehicle: true,
        invoice: true,
        parts: { include: { part: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json(appointments);
  } catch (error) {
    console.error('Error fetching all bookings:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

const updateBookingStatus = async (req, res) => {
  const { id } = req.params;
  const { status, amount, mechanicId, progress, stage, isPaid, time, service, vehicleId } = req.body;

  try {
    const appointment = await prisma.appointment.findUnique({
      where: { id: parseInt(id, 10) }
    });

    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found' });
    }

    if (req.user.role === 'USER' && appointment.userId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    if (req.user.role === 'MECHANIC' && appointment.mechanicId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const isCustomerRescheduleAttempt = req.user.role === 'USER' && (time !== undefined || service !== undefined || vehicleId !== undefined);
    if (isCustomerRescheduleAttempt && appointment.status !== 'Pending') {
      return res.status(400).json({ error: 'Only pending bookings can be rescheduled' });
    }

    let nextMechanicId = appointment.mechanicId;
    let nextTimeValue = appointment.time;

    if (time !== undefined) {
      const slotCheck = await ensureBookingSlotAvailable({
        time,
        userId: appointment.userId,
        excludeAppointmentId: appointment.id,
        preferredMechanicId: appointment.mechanicId
      });

      if (!slotCheck.ok) {
        return res.status(slotCheck.status).json({ error: slotCheck.error });
      }

      nextMechanicId = slotCheck.assignedMechanic.id;
      nextTimeValue = slotCheck.normalizedTime;
    } else if (mechanicId !== undefined && mechanicId) {
      nextMechanicId = parseInt(mechanicId, 10);
    } else if (mechanicId === null || mechanicId === '') {
      nextMechanicId = null;
    }

    const updatedAppointment = await prisma.appointment.update({
      where: { id: parseInt(id, 10) },
      data: {
        status: status || appointment.status,
        amount: amount !== undefined ? parseFloat(amount) : appointment.amount,
        mechanicId: nextMechanicId,
        progress: progress !== undefined ? parseInt(progress, 10) : appointment.progress,
        stage: stage || appointment.stage,
        isPaid: isPaid !== undefined ? Boolean(isPaid) : appointment.isPaid,
        time: nextTimeValue,
        service: service !== undefined ? String(service) : appointment.service,
        vehicleId: vehicleId !== undefined ? parseInt(vehicleId, 10) : appointment.vehicleId
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        mechanic: { select: { id: true, name: true, email: true } },
        vehicle: true,
        invoice: true,
        parts: { include: { part: true } }
      }
    });

    res.json(updatedAppointment);

    const shouldNotifyServiceFinalized =
      updatedAppointment.status === 'Completed' && appointment.status !== 'Completed';

    if (!shouldNotifyServiceFinalized && ((status && status !== appointment.status) || (stage && stage !== appointment.stage))) {
      const user = updatedAppointment.user;
      if (user?.email) {
        const updateMsg = `Status changed to: ${updatedAppointment.status}, Stage changed to: ${updatedAppointment.stage}`;
        sendUpdateEmail(user.email, user.name || 'Customer', updatedAppointment.service, updateMsg).catch((emailError) => {
          console.error('Status update email failed:', emailError.message);
        });
      }
    }

    if (shouldNotifyServiceFinalized) {
      if (updatedAppointment.user?.email) {
        sendServiceFinalizedEmail(
          updatedAppointment.user.email,
          updatedAppointment.user.name || 'Customer',
          {
            appointmentId: updatedAppointment.id,
            service: updatedAppointment.service,
            reference: updatedAppointment.id,
            totalAmount: updatedAppointment.invoice?.totalAmount || updatedAppointment.amount || 0
          }
        ).catch((emailError) => {
          console.error('Service finalized email failed:', emailError.message);
        });
      }

      try {
        const io = getIO();
        io.to(`user_${updatedAppointment.userId}`).emit('service_finalized_customer', {
          appointmentId: updatedAppointment.id,
          service: updatedAppointment.service,
          message: `Your service has been finalized: ${updatedAppointment.service}.`
        });
      } catch (socketError) {
        console.error('Service finalized socket emit failed:', socketError.message);
      }
    }

    const mechanicChanged =
      updatedAppointment.mechanicId &&
      updatedAppointment.mechanicId !== appointment.mechanicId;

    if (mechanicChanged) {
      if (updatedAppointment.user?.email) {
        sendMechanicAssignedCustomerEmail(
          updatedAppointment.user.email,
          updatedAppointment.user.name || 'Customer',
          {
            service: updatedAppointment.service,
            mechanicName: updatedAppointment.mechanic?.name || 'Assigned Mechanic'
          }
        ).catch((emailError) => {
          console.error('Mechanic assigned customer email failed:', emailError.message);
        });
      }

      try {
        const io = getIO();
        io.to(`user_${updatedAppointment.mechanicId}`).emit('mechanic_job_assigned', {
          appointmentId: updatedAppointment.id,
          service: updatedAppointment.service,
          time: updatedAppointment.time,
          message: `New job assigned: ${updatedAppointment.service}`
        });
      } catch (socketError) {
        console.error('Mechanic reassignment socket emit failed:', socketError.message);
      }
    }
  } catch (error) {
    console.error('Error updating booking:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

const sendEstimateForApproval = async (req, res) => {
  const appointmentId = parseInt(req.params.id, 10);
  const { laborCost, notes } = req.body || {};

  try {
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        user: true,
        mechanic: true,
        parts: true
      }
    });

    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found' });
    }

    const isAdmin = req.user.role === 'ADMIN';
    const isAssignedMechanic = req.user.role === 'MECHANIC' && appointment.mechanicId === req.user.id;
    if (!isAdmin && !isAssignedMechanic) {
      return res.status(403).json({ error: 'Not authorized to send estimate' });
    }

    if (['Completed', 'Cancelled'].includes(appointment.status)) {
      return res.status(400).json({ error: 'This job can no longer be edited for estimate changes' });
    }

    const invoiceResult = await buildInvoiceValues(appointmentId, laborCost, notes);
    if (invoiceResult.error) {
      return res.status(404).json({ error: invoiceResult.error });
    }

    const isRevision = ['Estimate Pending Approval', 'Estimate Approved', 'Estimate Rejected'].includes(appointment.status) || Boolean(appointment.invoice);

    const updatedAppointment = await prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status: 'Estimate Pending Approval',
        stage: 'Estimate Sent'
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        mechanic: { select: { id: true, name: true } },
        vehicle: true,
        invoice: true,
        parts: { include: { part: true } }
      }
    });

    await prisma.jobUpdate.create({
      data: {
        appointmentId,
        content: `${isRevision ? 'Estimate updated' : 'Estimate sent'} for customer approval. Estimated total: Rs. ${invoiceResult.totals.totalAmount.toLocaleString()}${notes ? ` - ${notes}` : ''}`
      }
    });

    if (updatedAppointment.user?.email) {
      sendUpdateEmail(
        updatedAppointment.user.email,
        updatedAppointment.user.name || 'Customer',
        updatedAppointment.service,
        `${isRevision ? 'A revised estimate is ready for your approval.' : 'An estimate is ready for your approval.'} Total estimated amount: Rs. ${invoiceResult.totals.totalAmount.toLocaleString()}.`
      ).catch((emailError) => {
        console.error('Estimate email failed:', emailError.message);
      });
    }

    return res.json(updatedAppointment);
  } catch (error) {
    console.error('Error sending estimate for approval:', error);
    return res.status(500).json({ error: 'Failed to send estimate for approval' });
  }
};

const respondToEstimate = async (req, res) => {
  const appointmentId = parseInt(req.params.id, 10);
  const { action, comment } = req.body || {};

  if (!['approve', 'reject'].includes(String(action || '').toLowerCase())) {
    return res.status(400).json({ error: 'action must be approve or reject' });
  }

  try {
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        user: true,
        mechanic: true,
        vehicle: true,
        invoice: true,
        parts: { include: { part: true } }
      }
    });

    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found' });
    }

    if (req.user.role !== 'USER' || appointment.userId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to respond to estimate' });
    }

    if (appointment.status !== 'Estimate Pending Approval') {
      return res.status(400).json({ error: 'This booking is not waiting for estimate approval' });
    }

    const approved = String(action).toLowerCase() === 'approve';
    const updatedAppointment = await prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status: approved ? 'Estimate Approved' : 'Estimate Rejected',
        stage: approved ? 'Estimate Approved' : 'Estimate Rejected'
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        mechanic: { select: { id: true, name: true, email: true } },
        vehicle: true,
        invoice: true,
        parts: { include: { part: true } }
      }
    });

    await prisma.jobUpdate.create({
      data: {
        appointmentId,
        content: approved
          ? `Customer approved the estimate.${comment ? ` Comment: ${comment}` : ''}`
          : `Customer rejected the estimate.${comment ? ` Reason: ${comment}` : ''}`
      }
    });

    return res.json(updatedAppointment);
  } catch (error) {
    console.error('Error responding to estimate:', error);
    return res.status(500).json({ error: 'Failed to respond to estimate' });
  }
};

const cancelBookingByCustomer = async (req, res) => {
  const appointmentId = parseInt(req.params.id, 10);
  const reason = String(req.body?.reason || '').trim();

  try {
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        user: true,
        mechanic: true,
        vehicle: true
      }
    });

    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found' });
    }

    if (req.user.role !== 'USER' || appointment.userId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to cancel this booking' });
    }

    if (!CANCELLABLE_STATUSES.includes(appointment.status)) {
      return res.status(400).json({ error: 'This booking can no longer be cancelled online' });
    }

    const updatedAppointment = await prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status: 'Cancelled',
        stage: 'Cancelled',
        progress: 0
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        mechanic: { select: { id: true, name: true, email: true } },
        vehicle: true,
        invoice: true,
        parts: { include: { part: true } }
      }
    });

    await prisma.jobUpdate.create({
      data: {
        appointmentId,
        content: `Booking cancelled by customer${reason ? `: ${reason}` : '.'}`
      }
    });

    return res.json(updatedAppointment);
  } catch (error) {
    console.error('Error cancelling booking:', error);
    return res.status(500).json({ error: 'Failed to cancel booking' });
  }
};

const getRevenueStats = async (req, res) => {
  try {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    const startOfWeek = new Date(now);
    const dayOfWeek = startOfWeek.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    startOfWeek.setDate(now.getDate() + mondayOffset);
    startOfWeek.setHours(0, 0, 0, 0);
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 7);
    const monthWeekRevenue = new Array(4).fill(0);
    const weekRevenue = new Array(7).fill(0);

    const completedAppointments = await prisma.appointment.findMany({
      where: { status: 'Completed' },
      include: {
        mechanic: { select: { name: true } },
        parts: { include: { part: true } }
      }
    });

    let totalRevenueMonth = 0;
    let totalRevenueYear = 0;
    const monthlyRevenue = new Array(12).fill(0);
    const serviceMap = {};
    const serviceMapWeek = {};
    const serviceMapMonth = {};
    const serviceMapYear = {};
    const mechanicMap = {};
    let partsRevenue = 0;
    let partsRevenueWeek = 0;
    let partsRevenueMonth = 0;
    let partsRevenueYear = 0;

    completedAppointments.forEach((app) => {
      const appDate = new Date(app.createdAt);
      const amount = app.amount || 0;

      let jobPartsTotal = 0;
      if (app.parts?.length) {
        jobPartsTotal = app.parts.reduce((sum, jobPart) => sum + ((jobPart.priceAtTime || jobPart.part?.price || 0) * (jobPart.quantity || 1)), 0);
        partsRevenue += jobPartsTotal;
      }

      serviceMap[app.service] = (serviceMap[app.service] || 0) + amount;

      if (appDate.getFullYear() === currentYear) {
        serviceMapYear[app.service] = (serviceMapYear[app.service] || 0) + amount;
        totalRevenueYear += amount;
        monthlyRevenue[appDate.getMonth()] += amount;
        partsRevenueYear += jobPartsTotal;

        if (appDate.getMonth() === currentMonth) {
          serviceMapMonth[app.service] = (serviceMapMonth[app.service] || 0) + amount;
          totalRevenueMonth += amount;
          partsRevenueMonth += jobPartsTotal;

          const weekOfMonth = Math.min(Math.floor(appDate.getDate() / 8), 3);
          monthWeekRevenue[weekOfMonth] += amount;
        }
      }

      if (appDate >= startOfWeek && appDate < endOfWeek) {
        const weekdayIndex = Math.floor((appDate - startOfWeek) / (1000 * 60 * 60 * 24));
        if (weekdayIndex >= 0 && weekdayIndex < 7) {
          weekRevenue[weekdayIndex] += amount;
        }
        serviceMapWeek[app.service] = (serviceMapWeek[app.service] || 0) + amount;
        partsRevenueWeek += jobPartsTotal;
      }

      if (app.mechanic) {
        if (!mechanicMap[app.mechanic.name]) {
          mechanicMap[app.mechanic.name] = { revenue: 0, count: 0 };
        }
        mechanicMap[app.mechanic.name].revenue += amount;
        mechanicMap[app.mechanic.name].count += 1;
      }
    });

    const avgJobValue = completedAppointments.length > 0 ? totalRevenueYear / completedAppointments.length : 0;

    serviceMap.Parts = partsRevenue;
    serviceMapWeek.Parts = partsRevenueWeek;
    serviceMapYear.Parts = partsRevenueYear;
    serviceMapMonth.Parts = partsRevenueMonth;

    res.json({
      thisMonth: totalRevenueMonth,
      thisYear: totalRevenueYear,
      avgJobValue,
      weeklyRevenue: weekRevenue,
      monthlyWeekRevenue: monthWeekRevenue,
      monthlyRevenue,
      serviceBreakdown: Object.entries(serviceMap).map(([name, value]) => ({ name, value })),
      serviceBreakdownWeek: Object.entries(serviceMapWeek).map(([name, value]) => ({ name, value })),
      serviceBreakdownYear: Object.entries(serviceMapYear).map(([name, value]) => ({ name, value })),
      serviceBreakdownMonth: Object.entries(serviceMapMonth).map(([name, value]) => ({ name, value })),
      mechanicPerformance: Object.entries(mechanicMap).map(([name, stats]) => ({
        name,
        revenue: stats.revenue,
        jobs: stats.count,
        avg: stats.revenue / stats.count
      }))
    });
  } catch (error) {
    console.error('Error fetching revenue stats:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

const deleteBooking = async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.appointment.delete({
      where: { id: parseInt(id, 10) }
    });
    res.json({ message: 'Booking deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  createBooking,
  getCustomerBookings,
  getMechanicJobs,
  getAllBookings,
  updateBookingStatus,
  deleteBooking,
  getRevenueStats,
  getBookingAvailability,
  sendEstimateForApproval,
  respondToEstimate,
  cancelBookingByCustomer
};
