import './CustomerBooking.css';
import { useState, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
    CalendarClock,
    CarFront,
    Check,
    ChevronLeft,
    ChevronRight,
    CircleAlert,
    Cog,
    Droplets,
    Gauge,
    ShieldCheck,
    Snowflake,
    Wrench
} from 'lucide-react';
import api from '../../../api/axios';

const FALLBACK_TIME_SLOTS = ['8:00 AM', '9:00 AM', '10:30 AM', '1:00 PM', '2:30 PM', '4:00 PM'];
const DAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const SATURDAY_INDEX = 6;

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

const getStartOfDay = (date) => {
    const normalized = new Date(date);
    normalized.setHours(0, 0, 0, 0);
    return normalized;
};

const addDays = (date, days) => {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
};

const isSameDay = (left, right) => (
    left?.getFullYear() === right?.getFullYear() &&
    left?.getMonth() === right?.getMonth() &&
    left?.getDate() === right?.getDate()
);

const isSaturdayHoliday = (date) => getStartOfDay(date).getDay() === SATURDAY_INDEX;

const getNextBookableDate = (date) => {
    let candidate = getStartOfDay(date);
    while (isSaturdayHoliday(candidate)) {
        candidate = addDays(candidate, 1);
    }
    return candidate;
};

const formatBookingDate = (date) => (
    date.toLocaleString('default', { month: 'long' }) +
    ` ${String(date.getDate()).padStart(2, '0')}, ${date.getFullYear()}`
);

const formatDateKey = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const getMonthLabel = (date) => date.toLocaleString('default', { month: 'long', year: 'numeric' });

const getServiceIcon = (name) => {
    switch (name) {
        case 'Full Service':
            return <ShieldCheck size={20} />;
        case 'Brake Service':
            return <Gauge size={20} />;
        case 'Oil & Filter Change':
            return <Droplets size={20} />;
        case 'Electrical & Diagnostics':
            return <Cog size={20} />;
        case 'AC Service':
            return <Snowflake size={20} />;
        default:
            return <Wrench size={20} />;
    }
};

const CustomerBooking = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [step, setStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [vehicles, setVehicles] = useState([]);

    const initialDate = useMemo(() => getNextBookableDate(addDays(new Date(), 1)), []);
    const [selectedServices, setSelectedServices] = useState(['Oil & Filter Change']);
    const [selectedVehicle, setSelectedVehicle] = useState(null);
    const [selectedDate, setSelectedDate] = useState(initialDate);
    const [visibleMonth, setVisibleMonth] = useState(
        () => new Date(initialDate.getFullYear(), initialDate.getMonth(), 1)
    );
    const [selectedTime, setSelectedTime] = useState('9:00 AM');
    const [availableTimeSlots, setAvailableTimeSlots] = useState(
        FALLBACK_TIME_SLOTS.map((label) => ({ label, isDisabled: false }))
    );
    const [loadingAvailability, setLoadingAvailability] = useState(false);
    const hasInitializedReschedule = useRef(false);

    const rescheduleBooking = location.state?.rescheduleBooking || null;
    const isRescheduleMode = useMemo(() => Boolean(rescheduleBooking?.id), [rescheduleBooking]);

    const now = useMemo(() => new Date(), []);
    const todayStart = useMemo(() => getStartOfDay(now), [now]);
    const currentMinutes = (now.getHours() * 60) + now.getMinutes();
    const isSelectedToday = isSameDay(selectedDate, todayStart);

    const daysInMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0).getDate();
    const firstWeekday = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1).getDay();
    const currentMonthFloor = new Date(todayStart.getFullYear(), todayStart.getMonth(), 1);
    const visibleMonthFloor = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
    const canGoToPreviousMonth = visibleMonthFloor > currentMonthFloor;

    const calendarDays = useMemo(() => {
        const leadingEmptyDays = Array.from({ length: firstWeekday }, (_, index) => ({
            key: `empty-${index}`,
            isEmpty: true
        }));

        const monthDays = Array.from({ length: daysInMonth }, (_, index) => {
            const date = getStartOfDay(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), index + 1));
            const isHoliday = isSaturdayHoliday(date);

            return {
                key: date.toISOString(),
                date,
                dayNumber: index + 1,
                isEmpty: false,
                isHoliday,
                isDisabled: date < todayStart || isHoliday
            };
        });

        return [...leadingEmptyDays, ...monthDays];
    }, [daysInMonth, firstWeekday, todayStart, visibleMonth]);

    const nextAvailableSlot = useMemo(
        () => availableTimeSlots.find((slot) => !slot.isDisabled) || null,
        [availableTimeSlots]
    );

    useEffect(() => {
        const fetchVehicles = async () => {
            try {
                const response = await api.get('/customer/profile');
                const userVehicles = response.data.vehicles || [];
                setVehicles(userVehicles);

                if (userVehicles.length > 0) {
                    if (isRescheduleMode && rescheduleBooking?.vehicleId) {
                        const matchingVehicle = userVehicles.find((v) => v.id === rescheduleBooking.vehicleId);
                        setSelectedVehicle(matchingVehicle || userVehicles[0]);
                    } else {
                        setSelectedVehicle(userVehicles[0]);
                    }
                }
            } catch (error) {
                console.error('Error fetching vehicles:', error);
            }
        };

        fetchVehicles();
    }, [isRescheduleMode, rescheduleBooking]);

    useEffect(() => {
        if (!isRescheduleMode || hasInitializedReschedule.current) return;

        const parsedServices = String(rescheduleBooking.service || '')
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean);

        if (parsedServices.length > 0) {
            setSelectedServices(parsedServices);
        }

        const [datePartRaw, timePartRaw] = String(rescheduleBooking.time || '')
            .split(/·|Â·|Ã‚Â·/)
            .map((part) => part.trim());
        const parsedDate = datePartRaw ? new Date(datePartRaw) : null;

        if (parsedDate && !Number.isNaN(parsedDate.getTime())) {
            const normalizedDate = getStartOfDay(parsedDate) < todayStart
                ? initialDate
                : getNextBookableDate(parsedDate);
            setSelectedDate(normalizedDate);
            setVisibleMonth(new Date(normalizedDate.getFullYear(), normalizedDate.getMonth(), 1));
        }

        if (timePartRaw) {
            setSelectedTime(timePartRaw);
        }

        setStep(3);
        hasInitializedReschedule.current = true;
    }, [initialDate, isRescheduleMode, rescheduleBooking, todayStart]);

    useEffect(() => {
        const adjustedDate = getNextBookableDate(selectedDate);
        if (!isSameDay(adjustedDate, selectedDate)) {
            setSelectedDate(adjustedDate);
        }
    }, [selectedDate]);

    useEffect(() => {
        const loadAvailability = async () => {
            try {
                setLoadingAvailability(true);

                const response = await api.get('/bookings/availability', {
                    params: {
                        date: formatDateKey(selectedDate),
                        excludeAppointmentId: isRescheduleMode ? rescheduleBooking?.id : undefined
                    }
                });

                if (response.data?.closed) {
                    setAvailableTimeSlots([]);
                    return;
                }

                const slots = (response.data?.slots || []).map((slot) => {
                    const slotMinutes = parseTimeLabelToMinutes(slot.label);
                    const blockedByPastTime = isSelectedToday && slotMinutes !== null ? slotMinutes <= currentMinutes : false;
                    return {
                        label: slot.label,
                        isDisabled: blockedByPastTime || !slot.available
                    };
                });

                setAvailableTimeSlots(slots);
            } catch (error) {
                console.error('Error loading booking availability:', error);
                setAvailableTimeSlots(
                    FALLBACK_TIME_SLOTS.map((label) => {
                        const slotMinutes = parseTimeLabelToMinutes(label);
                        const blockedByPastTime = isSelectedToday && slotMinutes !== null ? slotMinutes <= currentMinutes : false;
                        return { label, isDisabled: blockedByPastTime };
                    })
                );
            } finally {
                setLoadingAvailability(false);
            }
        };

        loadAvailability();
    }, [currentMinutes, isRescheduleMode, isSelectedToday, rescheduleBooking?.id, selectedDate]);

    useEffect(() => {
        const isSelectedSlotValid = availableTimeSlots.some(
            (slot) => slot.label === selectedTime && !slot.isDisabled
        );

        if (!isSelectedSlotValid && nextAvailableSlot) {
            setSelectedTime(nextAvailableSlot.label);
        }
    }, [availableTimeSlots, selectedTime, nextAvailableSlot]);

    const services = [
        { name: 'Full Service', icon: getServiceIcon('Full Service'), desc: 'All major systems checked. Ideal for every 10,000 km' },
        { name: 'Brake Service', icon: getServiceIcon('Brake Service'), desc: 'Pads, rotors, calipers - full brake system' },
        { name: 'Oil & Filter Change', icon: getServiceIcon('Oil & Filter Change'), desc: 'Synthetic or conventional. Quick and essential' },
        { name: 'Electrical & Diagnostics', icon: getServiceIcon('Electrical & Diagnostics'), desc: 'Battery, ECU scan, wiring faults' },
        { name: 'AC Service', icon: getServiceIcon('AC Service'), desc: 'Refrigerant recharge, filter, compressor check' },
        { name: 'Custom Repair / Maintenance', icon: getServiceIcon('Custom Repair / Maintenance'), desc: 'General diagnostics or specific issue not listed' }
    ];

    const toggleSvc = (name) => {
        if (selectedServices.includes(name)) {
            if (selectedServices.length === 1) return;
            setSelectedServices(selectedServices.filter((service) => service !== name));
        } else {
            setSelectedServices([...selectedServices, name]);
        }
    };

    const calculateTotal = () => '0.00';

    const confirmBk = async () => {
        if (!selectedVehicle) {
            alert('Please select a vehicle first.');
            setStep(2);
            return;
        }

        if (selectedDate < todayStart || isSaturdayHoliday(selectedDate)) {
            alert('Please select a valid working day. Saturday is closed.');
            setStep(3);
            return;
        }

        const selectedSlot = availableTimeSlots.find((slot) => slot.label === selectedTime);
        if (!selectedSlot || selectedSlot.isDisabled) {
            alert('Please select a valid upcoming time slot.');
            setStep(3);
            return;
        }

        try {
            setLoading(true);
            const bookingData = {
                service: selectedServices.join(', '),
                time: `${formatBookingDate(selectedDate)} · ${selectedTime}`,
                vehicleId: selectedVehicle.id,
                amount: parseFloat(calculateTotal())
            };

            if (isRescheduleMode) {
                await api.put(`/bookings/${rescheduleBooking.id}`, bookingData);
                alert('Booking rescheduled successfully.');
                navigate('/customer/history');
            } else {
                await api.post('/bookings', bookingData);
                alert("Booking confirmed! We've assigned a specialist for your service.");
                navigate('/customer/tracking');
            }
        } catch (error) {
            console.error('Booking error:', error);
            alert(error.response?.data?.error || `Failed to ${isRescheduleMode ? 'reschedule' : 'confirm'} booking. Please try again.`);
        } finally {
            setLoading(false);
        }
    };

    const nextStep = () => {
        if (step === 2 && !selectedVehicle && vehicles.length > 0) {
            alert('Please select a vehicle to continue.');
            return;
        }

        if (step === 3) {
            if (selectedDate < todayStart || isSaturdayHoliday(selectedDate)) {
                alert('Saturday is a holiday. Please choose another date.');
                return;
            }

            const selectedSlot = availableTimeSlots.find((slot) => slot.label === selectedTime);
            if (!selectedSlot || selectedSlot.isDisabled) {
                alert('Please select a valid upcoming time slot.');
                return;
            }
        }

        setStep(step + 1);
    };

    const handleMonthChange = (direction) => {
        const nextMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + direction, 1);
        if (nextMonth < currentMonthFloor) return;
        setVisibleMonth(nextMonth);
    };

    return (
        <div className="customer-booking-page">
            <div className="customer-booking-shell">
                <div className="customer-booking-step-track">
                    <BookStep num="1" label="Service" active={step === 1} done={step > 1} />
                    <div className={`customer-booking-step-connector ${step > 1 ? 'is-done' : ''}`}></div>
                    <BookStep num="2" label="Vehicle" active={step === 2} done={step > 2} />
                    <div className={`customer-booking-step-connector ${step > 2 ? 'is-done' : ''}`}></div>
                    <BookStep num="3" label="Time" active={step === 3} done={step > 3} />
                    <div className={`customer-booking-step-connector ${step > 3 ? 'is-done' : ''}`}></div>
                    <BookStep num="4" label="Review" active={step === 4} done={false} />
                </div>

                {step === 1 && (
                    <div className="customer-booking-step-panel">
                        <div className="customer-booking-section-title">What does your car need?</div>
                        <div className="customer-booking-service-list">
                            {services.map((service) => (
                                <div
                                    key={service.name}
                                    className={`customer-booking-service-card ${selectedServices.includes(service.name) ? 'is-selected' : ''}`}
                                    onClick={() => toggleSvc(service.name)}
                                >
                                    <div className="customer-booking-service-icon">{service.icon}</div>
                                    <div className="customer-booking-service-copy">
                                        <div className="customer-booking-service-name">{service.name}</div>
                                        <div className="customer-booking-service-desc">{service.desc}</div>
                                    </div>
                                    {selectedServices.includes(service.name) && (
                                        <div className="customer-booking-service-check"><Check size={12} /></div>
                                    )}
                                </div>
                            ))}
                        </div>
                        <button className="customer-booking-primary-button" onClick={nextStep}>Select Vehicle</button>
                    </div>
                )}

                {step === 2 && (
                    <div className="customer-booking-step-panel">
                        <div className="customer-booking-section-title">Select your vehicle</div>
                        {vehicles.length === 0 ? (
                            <div className="customer-booking-empty-vehicle-state">
                                <div className="customer-booking-empty-vehicle-icon"><CarFront size={36} /></div>
                                <h3 className="customer-booking-empty-vehicle-title">No vehicles in your garage</h3>
                                <p className="customer-booking-empty-vehicle-text">You need to add a vehicle before booking a service.</p>
                                <button onClick={() => navigate('/customer/profile')} className="customer-booking-dark-button">Add Vehicle Now</button>
                            </div>
                        ) : (
                            <div className="customer-booking-vehicle-list">
                                {vehicles.map((vehicle) => (
                                    <div
                                        key={vehicle.id}
                                        onClick={() => setSelectedVehicle(vehicle)}
                                        className={`customer-booking-vehicle-card ${selectedVehicle?.id === vehicle.id ? 'is-selected' : ''}`}
                                    >
                                        <div className="customer-booking-vehicle-icon"><CarFront size={22} /></div>
                                        <div className="customer-booking-vehicle-copy">
                                            <div className="customer-booking-vehicle-name">{vehicle.year} {vehicle.make} {vehicle.model}</div>
                                            <div className="customer-booking-vehicle-meta">
                                                {vehicle.plate} <span className="customer-booking-vehicle-dot">·</span> {vehicle.color}
                                            </div>
                                        </div>
                                        {selectedVehicle?.id === vehicle.id && (
                                            <div className="customer-booking-vehicle-check"><Check size={12} /></div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                        <div className="customer-booking-action-row">
                            <button onClick={() => setStep(1)} className="customer-booking-secondary-button">Back</button>
                            <button
                                disabled={!selectedVehicle}
                                className="customer-booking-primary-button customer-booking-flex-button"
                                onClick={nextStep}
                            >
                                Choose Date & Time
                            </button>
                        </div>
                    </div>
                )}

                {step === 3 && (
                    <div className="customer-booking-step-panel">
                        <div className="customer-booking-section-title">Pick a date</div>
                        <div className="customer-booking-calendar-card">
                            <div className="customer-booking-calendar-head">
                                <button
                                    type="button"
                                    className="customer-booking-calendar-nav"
                                    onClick={() => handleMonthChange(-1)}
                                    disabled={!canGoToPreviousMonth}
                                >
                                    <ChevronLeft size={18} />
                                </button>
                                <div className="customer-booking-calendar-month">{getMonthLabel(visibleMonth)}</div>
                                <button
                                    type="button"
                                    className="customer-booking-calendar-nav"
                                    onClick={() => handleMonthChange(1)}
                                >
                                    <ChevronRight size={18} />
                                </button>
                            </div>
                            <div className="customer-booking-calendar-days-row">
                                {DAY_LABELS.map((label) => (
                                    <div key={label} className="customer-booking-calendar-day-label">{label}</div>
                                ))}
                            </div>
                            <div className="customer-booking-calendar-grid">
                                {calendarDays.map((day) => (
                                    day.isEmpty ? (
                                        <div key={day.key} className="customer-booking-calendar-date customer-booking-calendar-date--empty"></div>
                                    ) : (
                                        <div
                                            key={day.key}
                                            onClick={() => !day.isDisabled && setSelectedDate(day.date)}
                                            className={`customer-booking-calendar-date ${isSameDay(selectedDate, day.date) ? 'is-selected' : ''} ${day.isDisabled ? 'is-disabled' : ''}`}
                                            title={day.isHoliday ? 'Saturday holiday' : ''}
                                        >
                                            {day.dayNumber}
                                        </div>
                                    )
                                ))}
                            </div>
                        </div>

                        <div className="customer-booking-note-box">
                            <span className="customer-booking-note-icon"><CalendarClock size={18} /></span>
                            <p className="customer-booking-note-text">Saturday is marked as a holiday and cannot be booked.</p>
                        </div>

                        <div className="customer-booking-section-title">Pick a time - <span className="customer-booking-time-caption-date">{formatBookingDate(selectedDate)}</span></div>
                        <div className="customer-booking-time-grid">
                            {availableTimeSlots.map(({ label, isDisabled }) => (
                                <div
                                    key={label}
                                    className={`customer-booking-time-slot ${selectedTime === label ? 'is-selected' : ''} ${isDisabled ? 'is-disabled' : ''}`}
                                    onClick={() => !isDisabled && setSelectedTime(label)}
                                >
                                    <span>{label}</span>
                                </div>
                            ))}
                        </div>
                        {loadingAvailability && (
                            <div className="customer-booking-note-box">
                                <span className="customer-booking-note-icon"><CircleAlert size={18} /></span>
                                <p className="customer-booking-note-text">Checking live slot availability...</p>
                            </div>
                        )}
                        <div className="customer-booking-action-row">
                            <button onClick={() => setStep(2)} className="customer-booking-secondary-button">Back</button>
                            <button
                                className="customer-booking-primary-button customer-booking-flex-button"
                                onClick={nextStep}
                                disabled={loadingAvailability || !nextAvailableSlot}
                            >
                                Review Booking
                            </button>
                        </div>
                    </div>
                )}

                {step === 4 && (
                    <div className="customer-booking-step-panel">
                        <div className="customer-booking-section-title">{isRescheduleMode ? 'Review your reschedule' : 'Review your booking'}</div>
                        <div className="customer-booking-review-card">
                            <div className="customer-booking-review-strip"></div>
                            <div className="customer-booking-review-list">
                                <ConfirmRow label="Vehicle" val={`${selectedVehicle?.year} ${selectedVehicle?.make} ${selectedVehicle?.model} (${selectedVehicle?.plate})`} />
                                <ConfirmRow label="Service" val={selectedServices.join(', ')} />
                                <ConfirmRow label="Date & Time" val={`${formatBookingDate(selectedDate)} · ${selectedTime}`} />
                                <ConfirmRow label="Mechanic" val="Pro-assigned specialist (Automated)" />
                                <div className="customer-booking-review-total-row">
                                    <span className="customer-booking-review-total-label">Estimated total</span>
                                    <span className="customer-booking-review-total-value">Professional Quote</span>
                                </div>
                            </div>
                        </div>
                        <div className="customer-booking-note-box">
                            <span className="customer-booking-note-icon"><CircleAlert size={18} /></span>
                            <p className="customer-booking-note-text">
                                Pricing is determined after diagnostics. Your technician will add parts and labor costs as the repair progresses, which you can track in real-time.
                            </p>
                        </div>
                        <div className="customer-booking-action-row">
                            <button onClick={() => setStep(3)} className="customer-booking-secondary-button">Edit</button>
                            <button disabled={loading} className="customer-booking-confirm-button" onClick={confirmBk}>
                                {loading ? (isRescheduleMode ? 'Saving...' : 'Confirming...') : (isRescheduleMode ? 'Save New Time' : 'Confirm Booking')}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

const BookStep = ({ num, label, active, done }) => (
    <div className="customer-booking-step-item">
        <div className={`customer-booking-step-dot ${active ? 'is-active' : done ? 'is-done' : ''}`}>
            {done ? <Check size={14} /> : num}
        </div>
        <div className={`customer-booking-step-label ${active || done ? 'is-highlighted' : ''}`}>
            {label}
        </div>
    </div>
);

const ConfirmRow = ({ label, val }) => (
    <div className="customer-booking-confirm-row">
        <span className="customer-booking-confirm-label">{label}</span>
        <span className="customer-booking-confirm-value">{val}</span>
    </div>
);

export default CustomerBooking;
