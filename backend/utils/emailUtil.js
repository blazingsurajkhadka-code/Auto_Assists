const nodemailer = require('nodemailer');

const parseBookingTime = (rawTime) => {
    if (!rawTime) return null;

    const directDate = new Date(rawTime);
    if (!Number.isNaN(directDate.getTime())) {
        return directDate;
    }

    const normalized = String(rawTime).replace(/·/g, '').replace(/\s+/g, ' ').trim();
    const normalizedDate = new Date(normalized);
    if (!Number.isNaN(normalizedDate.getTime())) {
        return normalizedDate;
    }

    return null;
};

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

const formatCurrency = (amount) => `NPR ${Number(amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const buildEmailShell = (title, bodyMarkup) => `
    <div style="margin:0; padding:24px 12px; background-color:#f4f7fb;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:640px; margin:0 auto; border-collapse:collapse;">
            <tr>
                <td style="background-color:#ffffff; border:1px solid #dbe4ee; border-radius:16px; padding:32px 28px; font-family:Arial, Helvetica, sans-serif; color:#0f172a;">
                    <div style="font-size:13px; font-weight:700; letter-spacing:0.12em; text-transform:uppercase; color:#f97316; margin-bottom:8px;">Auto Assist</div>
                    <div style="font-size:30px; line-height:1.15; font-weight:800; color:#0f172a; margin-bottom:20px;">${title}</div>
                    ${bodyMarkup}
                </td>
            </tr>
        </table>
    </div>
`;

const buildInfoCard = (rows = [], accent = '#f97316') => {
    const rowMarkup = rows.map(({ label, value, emphasize = false }) => `
        <tr>
            <td style="padding:10px 0; font-size:15px; color:#475569; border-bottom:1px solid #e5e7eb;">${label}</td>
            <td style="padding:10px 0; font-size:${emphasize ? '17px' : '15px'}; font-weight:${emphasize ? '800' : '700'}; color:#0f172a; text-align:right; border-bottom:1px solid #e5e7eb;">${value}</td>
        </tr>
    `).join('');

    return `
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:separate; border-spacing:0; margin:0 0 24px; background-color:#ffffff; border:1px solid #cbd5e1; border-left:5px solid ${accent}; border-radius:14px;">
            <tr>
                <td style="padding:8px 18px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">
                        ${rowMarkup}
                    </table>
                </td>
            </tr>
        </table>
    `;
};

const buildEmailParagraph = (text, margin = '0 0 12px', color = '#334155') => `
    <p style="margin:${margin}; font-size:16px; line-height:1.65; color:${color};">${text}</p>
`;

const buildEmailButton = (label, href, background = '#f97316') => `
    <div style="margin:24px 0;">
        <a href="${href}" style="display:inline-block; background:${background}; color:#ffffff; text-decoration:none; padding:13px 18px; border-radius:10px; font-size:15px; font-weight:800;">
            ${label}
        </a>
    </div>
`;

const sendCredentialsEmail = async (email, password, name) => {
    const mailOptions = {
        from: `"Auto Assist" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: 'Your Auto Assist Mechanic Credentials',
        html: buildEmailShell(
            `Welcome to Auto Assist, ${name}!`,
            `
                ${buildEmailParagraph('You have been added as a mechanic to the Auto Assist dashboard.', '0 0 10px')}
                ${buildEmailParagraph('Use the credentials below to sign in, then change your password from settings after your first login.', '0 0 20px')}
                ${buildInfoCard([
                    { label: 'Email', value: email },
                    { label: 'Temporary Password', value: password }
                ])}
                ${buildEmailParagraph('This is an automated message. Please do not reply.', '24px 0 0', '#64748b')}
            `
        )
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`Credentials email sent to ${email}`);
    } catch (error) {
        console.error('Error sending email:', error);
        throw new Error('Failed to send credentials email');
    }
};

const sendConfirmationEmail = async (email, name, bookingDetails) => {
    const serviceName = bookingDetails?.service || 'Service Booking';
    const vehicleNameRaw = bookingDetails?.vehicle
        ? `${bookingDetails.vehicle.year || ''} ${bookingDetails.vehicle.make || ''} ${bookingDetails.vehicle.model || ''}`.replace(/\s+/g, ' ').trim()
        : '';
    const vehicleName = vehicleNameRaw || 'N/A';
    const plateNumber = bookingDetails?.vehicle?.plateNumber || bookingDetails?.vehicle?.plate || 'N/A';

    const mailOptions = {
        from: `"Auto Assist" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: 'Booking Confirmation - Auto Assist',
        html: buildEmailShell(
            'Booking Confirmed',
            `
                ${buildEmailParagraph(`Hello ${name},`, '0 0 10px', '#0f172a')}
                ${buildEmailParagraph('Your booking has been received and confirmed by Auto Assist.', '0 0 20px')}
                ${buildInfoCard([
                    { label: 'Service', value: serviceName },
                    { label: 'Vehicle', value: vehicleName },
                    { label: 'Plate Number', value: plateNumber }
                ], '#10b981')}
                ${buildEmailParagraph('Thank you for choosing Auto Assist.', '24px 0 0', '#475569')}
            `
        )
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`Confirmation email sent to ${email}`);
    } catch (error) {
        console.error('Error sending confirmation email:', error);
    }
};

const sendMechanicAssignedCustomerEmail = async (email, name, assignmentDetails = {}) => {
    const serviceName = assignmentDetails?.service || 'your service';
    const mechanicName = assignmentDetails?.mechanicName || 'a mechanic';

    const mailOptions = {
        from: `"Auto Assist" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: 'Mechanic Assigned - Auto Assist',
        html: buildEmailShell(
            'Mechanic Assigned',
            `
                ${buildEmailParagraph(`Hello ${name},`, '0 0 10px', '#0f172a')}
                ${buildEmailParagraph('Your booking has now been assigned to a mechanic.', '0 0 20px')}
                ${buildInfoCard([
                    { label: 'Service', value: serviceName },
                    { label: 'Mechanic', value: mechanicName }
                ], '#3b82f6')}
                ${buildEmailParagraph('Thank you for choosing Auto Assist.', '24px 0 0', '#475569')}
            `
        )
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`Mechanic assigned email sent to customer ${email}`);
    } catch (error) {
        console.error('Error sending mechanic assigned customer email:', error);
    }
};

const sendUpdateEmail = async (email, name, service, updateMessage) => {
    const mailOptions = {
        from: `"Auto Assist" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: 'Job Update - Auto Assist',
        html: buildEmailShell(
            'Update On Your Vehicle',
            `
                ${buildEmailParagraph(`Hello ${name},`, '0 0 10px', '#0f172a')}
                ${buildEmailParagraph(`There is a new update regarding your <strong>${service}</strong> service.`, '0 0 20px')}
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:separate; border-spacing:0; margin:0 0 24px; background-color:#ffffff; border:1px solid #cbd5e1; border-left:5px solid #3b82f6; border-radius:14px;">
                    <tr>
                        <td style="padding:18px; font-size:15px; line-height:1.7; color:#0f172a; white-space:pre-wrap;">${updateMessage}</td>
                    </tr>
                </table>
                ${buildEmailParagraph('We will keep you informed as work progresses.', '24px 0 0', '#475569')}
            `
        )
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`Update email sent to ${email}`);
    } catch (error) {
        console.error('Error sending update email:', error);
    }
};

const sendReminderEmail = async (email, name, bookingDetails) => {
    const parsedBookingTime = parseBookingTime(bookingDetails?.time);
    const displayBookingTime = parsedBookingTime
        ? parsedBookingTime.toLocaleString()
        : (bookingDetails?.time || 'As scheduled');

    const mailOptions = {
        from: `"Auto Assist" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: 'Upcoming Appointment Reminder - Auto Assist',
        html: buildEmailShell(
            'Appointment Reminder',
            `
                ${buildEmailParagraph(`Hello ${name},`, '0 0 10px', '#0f172a')}
                ${buildEmailParagraph(`This is a reminder for your upcoming <strong>${bookingDetails.service}</strong> service.`, '0 0 20px')}
                ${buildInfoCard([
                    { label: 'Date and Time', value: displayBookingTime }
                ], '#f59e0b')}
                ${buildEmailParagraph('We look forward to seeing you.', '24px 0 0', '#475569')}
            `
        )
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`Reminder email sent to ${email}`);
    } catch (error) {
        console.error('Error sending reminder email:', error);
    }
};

const sendPaymentReceivedEmail = async (email, name, paymentDetails = {}) => {
    const amount = Number(paymentDetails?.amount || 0);
    const formattedAmount = amount > 0 ? formatCurrency(amount) : 'NPR 0.00';
    const typeLabel = paymentDetails?.mode === 'parts' ? 'Parts Purchase' : 'Service Payment';
    const invoiceMarkup = paymentDetails?.invoiceMarkup || '';
    const reference = paymentDetails?.reference || paymentDetails?.pidx || 'N/A';
    const attachments = Array.isArray(paymentDetails?.attachments) ? paymentDetails.attachments : [];

    const mailOptions = {
        from: `"Auto Assist" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: 'Payment Received - Auto Assist',
        attachments,
        html: buildEmailShell(
            'Payment Successfully Received',
            `
                <p style="margin:0 0 10px; font-size:16px; line-height:1.6; color:#0f172a;">Hello ${name},</p>
                <p style="margin:0 0 20px; font-size:16px; line-height:1.6; color:#334155;">Your payment has been received successfully.</p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:separate; border-spacing:0; margin:0 0 24px; background-color:#ffffff; border:1px solid #cbd5e1; border-left:5px solid #10b981; border-radius:14px;">
                    <tr>
                        <td style="padding:18px 18px 8px; font-size:15px; line-height:1.5; color:#0f172a;"><strong>Type:</strong> ${typeLabel}</td>
                    </tr>
                    <tr>
                        <td style="padding:0 18px 8px; font-size:15px; line-height:1.5; color:#0f172a;"><strong>Reference:</strong> ${reference}</td>
                    </tr>
                    <tr>
                        <td style="padding:0 18px 18px; font-size:15px; line-height:1.5; color:#0f172a;"><strong>Amount:</strong> ${formattedAmount}</td>
                    </tr>
                </table>
                ${invoiceMarkup}
                <p style="margin:24px 0 0; font-size:15px; line-height:1.6; color:#475569;">Thank you for choosing Auto Assist.</p>
            `
        )
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`Payment received email sent to ${email}`);
    } catch (error) {
        console.error('Error sending payment received email:', error);
        throw new Error('Failed to send payment received email');
    }
};

const sendServiceFinalizedEmail = async (email, name, serviceDetails = {}) => {
    const serviceName = serviceDetails?.service || 'your service';
    const reference = serviceDetails?.reference || serviceDetails?.appointmentId || 'N/A';
    const totalAmount = serviceDetails?.totalAmount ? formatCurrency(serviceDetails.totalAmount) : null;

    const mailOptions = {
        from: `"Auto Assist" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: 'Service Finalized - Auto Assist',
        html: buildEmailShell(
            'Service Finalized',
            `
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">
                    <tr>
                        <td style="padding:0 0 10px; font-size:16px; line-height:1.6; color:#0f172a;">Hello ${name},</td>
                    </tr>
                    <tr>
                        <td style="padding:0 0 18px; font-size:16px; line-height:1.7; color:#334155;">
                            Your service has been completed and finalized successfully. Your garage team has closed the job and the final record is now ready.
                        </td>
                    </tr>
                </table>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:separate; border-spacing:0; width:100%; margin:0 0 22px; background-color:#ffffff; border:1px solid #cbd5e1; border-left:5px solid #10b981; border-radius:14px;">
                    <tr>
                        <td style="padding:18px;">
                            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">
                                <tr>
                                    <td style="padding:0 0 12px; font-size:15px; color:#475569; border-bottom:1px solid #e5e7eb;">Service</td>
                                    <td style="padding:0 0 12px; font-size:15px; color:#0f172a; font-weight:700; text-align:right; border-bottom:1px solid #e5e7eb;">${serviceName}</td>
                                </tr>
                                <tr>
                                    <td style="padding:12px 0; font-size:15px; color:#475569; border-bottom:${totalAmount ? '1px solid #e5e7eb' : '0'};">Reference</td>
                                    <td style="padding:12px 0; font-size:15px; color:#0f172a; font-weight:700; text-align:right; border-bottom:${totalAmount ? '1px solid #e5e7eb' : '0'};">#${reference}</td>
                                </tr>
                                ${totalAmount ? `
                                <tr>
                                    <td style="padding:12px 0 0; font-size:15px; color:#475569;">Final Amount</td>
                                    <td style="padding:12px 0 0; font-size:16px; color:#0f172a; font-weight:800; text-align:right;">${totalAmount}</td>
                                </tr>
                                ` : ''}
                            </table>
                        </td>
                    </tr>
                </table>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">
                    <tr>
                        <td style="padding:0; font-size:15px; line-height:1.7; color:#475569;">
                            Thank you for choosing Auto Assist. You can check your customer panel for tracking history, invoice details, and payment records.
                        </td>
                    </tr>
                </table>
            `
        )
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`Service finalized email sent to ${email}`);
    } catch (error) {
        console.error('Error sending service finalized email:', error);
        throw new Error('Failed to send service finalized email');
    }
};

const sendMechanicJobAssignedEmail = async (email, name, assignmentDetails = {}) => {
    const serviceName = assignmentDetails?.service || 'New Service Job';
    const appointmentId = assignmentDetails?.appointmentId || 'N/A';
    const schedule = assignmentDetails?.time ? new Date(assignmentDetails.time).toLocaleString() : 'As scheduled';

    const mailOptions = {
        from: `"Auto Assist" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: 'New Job Assigned - Auto Assist',
        html: buildEmailShell(
            'New Job Assigned',
            `
                ${buildEmailParagraph(`Hello ${name},`, '0 0 10px', '#0f172a')}
                ${buildEmailParagraph('A new job has been assigned to you.', '0 0 20px')}
                ${buildInfoCard([
                    { label: 'Job ID', value: `#${appointmentId}` },
                    { label: 'Service', value: serviceName },
                    { label: 'Schedule', value: schedule }
                ], '#3b82f6')}
                ${buildEmailParagraph('Please check your mechanic dashboard for full details.', '24px 0 0', '#475569')}
            `
        )
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`Mechanic assignment email sent to ${email}`);
    } catch (error) {
        console.error('Error sending mechanic assignment email:', error);
        throw new Error('Failed to send mechanic assignment email');
    }
};

const buildServiceInvoiceMarkup = (invoiceDetails = {}) => {
    const parts = Array.isArray(invoiceDetails.parts) ? invoiceDetails.parts : [];
    const partsRows = parts.length > 0
        ? parts.map((item) => {
            const partName = item.part?.name || item.name || 'Part';
            const quantity = Number(item.quantity || 1);
            const price = Number(item.priceAtTime || item.part?.price || 0);
            return `
                <tr>
                    <td style="padding: 10px 0; border-bottom: 1px solid #e5e7eb; font-size: 15px; color:#0f172a;">${partName}</td>
                    <td style="padding: 10px 0; border-bottom: 1px solid #e5e7eb; text-align: center; font-size: 15px; color:#0f172a;">${quantity}</td>
                    <td style="padding: 10px 0; border-bottom: 1px solid #e5e7eb; text-align: right; font-size: 15px; color:#0f172a;">${formatCurrency(price * quantity)}</td>
                </tr>
            `;
        }).join('')
        : `<tr><td colspan="3" style="padding: 12px 0; color: #64748b; text-align: center; font-size: 14px;">No parts recorded.</td></tr>`;

    return `
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:separate; border-spacing:0; margin:24px 0 0; background-color:#ffffff; border:1px solid #cbd5e1; border-radius:16px;">
            <tr>
                <td style="padding:22px;">
                    <div style="margin: 0 0 12px; color: #f97316; font-size: 24px; font-weight: 800; line-height: 1.2;">Service Invoice</div>
                    <p style="margin: 0 0 8px; color:#0f172a; font-size:15px;"><strong>Invoice #:</strong> ${invoiceDetails.invoiceNumber || 'N/A'}</p>
                    <p style="margin: 0 0 8px; color:#0f172a; font-size:15px;"><strong>Vehicle:</strong> ${invoiceDetails.vehicleName || 'N/A'}</p>
                    <p style="margin: 0 0 16px; color:#0f172a; font-size:15px;"><strong>Service:</strong> ${invoiceDetails.serviceName || 'Service Appointment'}</p>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
                <thead>
                    <tr>
                        <th style="text-align: left; color: #64748b; padding-bottom: 10px; font-size:13px;">Part</th>
                        <th style="text-align: center; color: #64748b; padding-bottom: 10px; font-size:13px;">Qty</th>
                        <th style="text-align: right; color: #64748b; padding-bottom: 10px; font-size:13px;">Amount</th>
                    </tr>
                </thead>
                <tbody>${partsRows}</tbody>
                    </table>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">
                        <tr>
                            <td style="padding:6px 0; font-size:15px; color:#334155;">Labor</td>
                            <td style="padding:6px 0; font-size:15px; color:#0f172a; text-align:right;">${formatCurrency(invoiceDetails.laborCost || 0)}</td>
                        </tr>
                        <tr>
                            <td style="padding:6px 0; font-size:15px; color:#334155;">Discount</td>
                            <td style="padding:6px 0; font-size:15px; color:#0f172a; text-align:right;">-${formatCurrency(invoiceDetails.discountAmount || 0)}</td>
                        </tr>
                        <tr>
                            <td style="padding:6px 0; font-size:15px; color:#334155;">Tax</td>
                            <td style="padding:6px 0; font-size:15px; color:#0f172a; text-align:right;">${formatCurrency(invoiceDetails.taxAmount || invoiceDetails.tax || 0)}</td>
                        </tr>
                        <tr>
                            <td style="padding:12px 0 0; font-size:20px; color:#f97316; font-weight:800;">Total</td>
                            <td style="padding:12px 0 0; font-size:20px; color:#f97316; font-weight:800; text-align:right;">${formatCurrency(invoiceDetails.totalAmount || 0)}</td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
    `;
};

const buildPartsInvoiceMarkup = (invoiceDetails = {}) => {
    const items = Array.isArray(invoiceDetails.items) ? invoiceDetails.items : [];
    const itemRows = items.length > 0
        ? items.map((item) => `
            <tr>
                <td style="padding: 10px 0; border-bottom: 1px solid #e5e7eb; font-size:15px; color:#0f172a;">${item.name || 'Part'}</td>
                <td style="padding: 10px 0; border-bottom: 1px solid #e5e7eb; text-align: center; font-size:15px; color:#0f172a;">${Number(item.quantity || 1)}</td>
                <td style="padding: 10px 0; border-bottom: 1px solid #e5e7eb; text-align: right; font-size:15px; color:#0f172a;">${formatCurrency(item.lineTotal || 0)}</td>
            </tr>
        `).join('')
        : `<tr><td colspan="3" style="padding: 12px 0; color: #64748b; text-align: center; font-size:14px;">No parts recorded.</td></tr>`;

    return `
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:separate; border-spacing:0; margin:24px 0 0; background-color:#ffffff; border:1px solid #cbd5e1; border-radius:16px;">
            <tr>
                <td style="padding:22px;">
                    <div style="margin: 0 0 12px; color: #f97316; font-size: 24px; font-weight: 800; line-height: 1.2;">Parts Invoice</div>
                    <p style="margin: 0 0 12px; color:#0f172a; font-size:15px;"><strong>Receipt #:</strong> ${invoiceDetails.invoiceNumber || invoiceDetails.reference || 'N/A'}</p>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
                <thead>
                    <tr>
                        <th style="text-align: left; color: #64748b; padding-bottom: 10px; font-size:13px;">Part</th>
                        <th style="text-align: center; color: #64748b; padding-bottom: 10px; font-size:13px;">Qty</th>
                        <th style="text-align: right; color: #64748b; padding-bottom: 10px; font-size:13px;">Amount</th>
                    </tr>
                </thead>
                <tbody>${itemRows}</tbody>
                    </table>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;">
                        <tr>
                            <td style="padding-top:12px; font-size:20px; color:#f97316; font-weight:800;">Total</td>
                            <td style="padding-top:12px; font-size:20px; color:#f97316; font-weight:800; text-align:right;">${formatCurrency(invoiceDetails.totalAmount || 0)}</td>
                        </tr>
                    </table>
                </td>
            </tr>
        </table>
    `;
};

const sendPasswordResetEmail = async (email, name, resetUrl) => {
    const mailOptions = {
        from: `"Auto Assist" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: 'Reset Your Auto Assist Password',
        html: buildEmailShell(
            'Password Reset Request',
            `
                ${buildEmailParagraph(`Hello ${name || 'there'},`, '0 0 10px', '#0f172a')}
                ${buildEmailParagraph('We received a request to reset your Auto Assist password.', '0 0 12px')}
                ${buildEmailParagraph('Use the button below to choose a new password. This link expires in 15 minutes.', '0 0 20px')}
                ${buildEmailButton('Reset Password', resetUrl)}
                ${buildEmailParagraph('If the button above does not work, open this link:', '0 0 8px', '#475569')}
                <p style="margin:0; font-size:14px; line-height:1.7; color:#64748b; word-break:break-all;">${resetUrl}</p>
                ${buildEmailParagraph('If you did not request this, you can safely ignore this email.', '24px 0 0', '#64748b')}
            `
        )
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`Password reset email sent to ${email}`);
    } catch (error) {
        console.error('Error sending password reset email:', error);
        throw new Error('Failed to send password reset email');
    }
};

module.exports = {
    sendCredentialsEmail,
    sendConfirmationEmail,
    sendMechanicAssignedCustomerEmail,
    sendUpdateEmail,
    sendReminderEmail,
    sendPaymentReceivedEmail,
    buildServiceInvoiceMarkup,
    buildPartsInvoiceMarkup,
    sendServiceFinalizedEmail,
    sendMechanicJobAssignedEmail,
    sendPasswordResetEmail
};
