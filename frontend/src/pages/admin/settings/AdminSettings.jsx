import { useEffect, useMemo, useState } from 'react';
import api from '../../../api/axios';
import './AdminSettings.css';

const STORAGE_KEYS = {
    notifications: 'autoassist_admin_notification_prefs'
};

const DEFAULT_GARAGE = {
    garageName: "Reid's Auto Centre",
    phone: '+1 (555) 800-1234',
    email: 'contact@reidsauto.com',
    address: 'Patan, Lalitpur, Nepal',
    taxId: 'ABN 12 345 678 901',
    currency: 'NPR - Nepalese Rupee'
};

const DEFAULT_HOURS = {
    monFriOpen: '08:00',
    monFriClose: '17:30',
    satOpen: '09:00',
    satClose: '14:00',
    sundayOpen: false,
    publicHolidayClosures: true
};

const DEFAULT_BILLING = {
    taxRate: '8',
    invoicePrefix: 'INV-',
    paymentTerms: 'Due on completion',
    autoSendInvoices: true,
    acceptOnlinePayments: true,
    loyaltyDiscounts: true
};

const DEFAULT_NOTIFICATION_PREFS = {
    newBookingAlerts: true,
    cancellationAlerts: true,
    lowStockAlerts: true,
    paymentConfirmations: true,
    dailyDigest: false
};

const DEFAULT_SECURITY = {
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
    twoFactorAuth: true,
    sessionTimeout: false
};

const AdminSettings = () => {
    const [activeTab, setActiveTab] = useState('garage');
    const [saveMessage, setSaveMessage] = useState('');
    const [settingsData, setSettingsData] = useState(null);
    const [loadingSettings, setLoadingSettings] = useState(true);
    const [settingsError, setSettingsError] = useState('');

    const tabs = [
        { id: 'garage', label: 'Garage Info', icon: '🏪' },
        { id: 'hours', label: 'Hours', icon: '🕐' },
        { id: 'billing', label: 'Billing', icon: '💳' },
        { id: 'notifs', label: 'Notifications', icon: '🔔' },
        { id: 'users', label: 'Users & Roles', icon: '👥' },
        { id: 'security', label: 'Security', icon: '🔒' }
    ];

    const showSaved = (text) => {
        setSaveMessage(text);
        setTimeout(() => setSaveMessage(''), 2200);
    };

    const loadSettings = async () => {
        try {
            setLoadingSettings(true);
            setSettingsError('');
            const response = await api.get('/settings');
            setSettingsData(response.data || {});
        } catch (error) {
            setSettingsError(error?.response?.data?.error || 'Failed to load settings.');
        } finally {
            setLoadingSettings(false);
        }
    };

    useEffect(() => {
        loadSettings();
    }, []);

    const notificationPrefs = useMemo(
        () => ({
            ...DEFAULT_NOTIFICATION_PREFS,
            ...(settingsData?.notificationPrefs?.admin || {})
        }),
        [settingsData]
    );

    const securityPrefs = useMemo(
        () => ({
            ...DEFAULT_SECURITY,
            ...(settingsData?.notificationPrefs?.security || {})
        }),
        [settingsData]
    );

    if (loadingSettings) {
        return (
            <div className="admin-settings">
                <div className="admin-settings__content">
                    <div className="admin-settings__content-inner">
                        <div className="admin-settings__table-empty">Loading settings...</div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="admin-settings">
            <div className="admin-settings__sidebar">
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`admin-settings__tab ${activeTab === tab.id ? 'admin-settings__tab--active' : ''}`}
                    >
                        <span className="admin-settings__tab-icon">{tab.icon}</span>
                        {tab.label}
                    </button>
                ))}
            </div>

            <div className="admin-settings__content">
                <div className="admin-settings__content-inner">
                    {saveMessage && <div className="admin-settings__save-msg">{saveMessage}</div>}
                    {settingsError && <div className="admin-settings__error-msg">{settingsError}</div>}

                    {activeTab === 'garage' && (
                        <GarageSettings settingsData={settingsData} refreshSettings={loadSettings} onSaved={showSaved} />
                    )}
                    {activeTab === 'hours' && (
                        <HoursSettings settingsData={settingsData} refreshSettings={loadSettings} onSaved={showSaved} />
                    )}
                    {activeTab === 'billing' && (
                        <BillingSettings settingsData={settingsData} refreshSettings={loadSettings} onSaved={showSaved} />
                    )}
                    {activeTab === 'notifs' && (
                        <NotificationSettings prefsFromApi={notificationPrefs} refreshSettings={loadSettings} onSaved={showSaved} />
                    )}
                    {activeTab === 'users' && <UserRolesSettings onSaved={showSaved} />}
                    {activeTab === 'security' && (
                        <SecuritySettings securityFromApi={securityPrefs} refreshSettings={loadSettings} onSaved={showSaved} />
                    )}
                </div>
            </div>
        </div>
    );
};

const GarageSettings = ({ settingsData, refreshSettings, onSaved }) => {
    const [form, setForm] = useState(DEFAULT_GARAGE);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        setForm({
            ...DEFAULT_GARAGE,
            garageName: settingsData?.garageName ?? DEFAULT_GARAGE.garageName,
            phone: settingsData?.phone ?? DEFAULT_GARAGE.phone,
            email: settingsData?.email ?? DEFAULT_GARAGE.email,
            address: settingsData?.address ?? DEFAULT_GARAGE.address,
            taxId: settingsData?.taxId ?? DEFAULT_GARAGE.taxId,
            currency: settingsData?.currency ?? DEFAULT_GARAGE.currency
        });
    }, [settingsData]);

    const handleChange = (name, value) => setForm((prev) => ({ ...prev, [name]: value }));

    const handleSave = async () => {
        try {
            setSaving(true);
            await api.put('/settings', form);
            await refreshSettings();
            onSaved('Garage settings saved');
        } catch (error) {
            onSaved(error?.response?.data?.error || 'Failed to save garage settings');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="admin-settings__panel">
            <div>
                <h2 className="admin-settings__title">Garage Information</h2>
                <p className="admin-settings__subtitle">Business details shown on invoices and customer communications.</p>
            </div>
            <div className="admin-settings__stack">
                <FormGroup label="Garage Name" name="garageName" value={form.garageName} onChange={handleChange} />
                <div className="admin-settings__grid admin-settings__grid--2">
                    <FormGroup label="Phone" name="phone" value={form.phone} onChange={handleChange} />
                    <FormGroup label="Email" name="email" value={form.email} onChange={handleChange} />
                </div>
                <FormGroup label="Address" name="address" value={form.address} onChange={handleChange} />
                <div className="admin-settings__grid admin-settings__grid--2">
                    <FormGroup label="ABN / Tax ID" name="taxId" value={form.taxId} onChange={handleChange} isMono />
                    <FormGroup
                        label="Currency"
                        name="currency"
                        type="select"
                        value={form.currency}
                        onChange={handleChange}
                        options={['NPR - Nepalese Rupee', 'USD - US Dollar']}
                    />
                </div>
            </div>
            <button type="button" className="admin-settings__primary-btn" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
            </button>
        </div>
    );
};

const HoursSettings = ({ settingsData, refreshSettings, onSaved }) => {
    const [form, setForm] = useState(DEFAULT_HOURS);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        setForm({
            ...DEFAULT_HOURS,
            monFriOpen: settingsData?.monFriOpen ?? DEFAULT_HOURS.monFriOpen,
            monFriClose: settingsData?.monFriClose ?? DEFAULT_HOURS.monFriClose,
            satOpen: settingsData?.satOpen ?? DEFAULT_HOURS.satOpen,
            satClose: settingsData?.satClose ?? DEFAULT_HOURS.satClose,
            sundayOpen: settingsData?.sundayOpen ?? DEFAULT_HOURS.sundayOpen,
            publicHolidayClosures: settingsData?.publicHolidayClosures ?? DEFAULT_HOURS.publicHolidayClosures
        });
    }, [settingsData]);

    const handleChange = (name, value) => setForm((prev) => ({ ...prev, [name]: value }));

    const handleSave = async () => {
        try {
            setSaving(true);
            await api.put('/settings', form);
            await refreshSettings();
            onSaved('Operating hours saved');
        } catch (error) {
            onSaved(error?.response?.data?.error || 'Failed to save operating hours');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="admin-settings__panel">
            <div>
                <h2 className="admin-settings__title">Operating Hours</h2>
                <p className="admin-settings__subtitle">Set when your garage is open for bookings.</p>
            </div>
            <div className="admin-settings__stack">
                <div className="admin-settings__grid admin-settings__grid--2">
                    <FormGroup label="Monday-Friday Open" name="monFriOpen" type="time" value={form.monFriOpen} onChange={handleChange} />
                    <FormGroup label="Monday-Friday Close" name="monFriClose" type="time" value={form.monFriClose} onChange={handleChange} />
                </div>
                <div className="admin-settings__grid admin-settings__grid--2">
                    <FormGroup label="Saturday Open" name="satOpen" type="time" value={form.satOpen} onChange={handleChange} />
                    <FormGroup label="Saturday Close" name="satClose" type="time" value={form.satClose} onChange={handleChange} />
                </div>
                <div className="admin-settings__toggle-wrap">
                    <ToggleRow title="Open on Sundays" detail="Accept bookings on Sundays" checked={form.sundayOpen} onChange={(value) => handleChange('sundayOpen', value)} />
                    <ToggleRow title="Public Holiday Closures" detail="Auto-block bookings on public holidays" checked={form.publicHolidayClosures} onChange={(value) => handleChange('publicHolidayClosures', value)} />
                </div>
            </div>
            <button type="button" className="admin-settings__primary-btn" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving...' : 'Save Hours'}
            </button>
        </div>
    );
};

const BillingSettings = ({ settingsData, refreshSettings, onSaved }) => {
    const [form, setForm] = useState(DEFAULT_BILLING);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        setForm({
            ...DEFAULT_BILLING,
            taxRate: String(settingsData?.taxRate ?? DEFAULT_BILLING.taxRate),
            invoicePrefix: settingsData?.invoicePrefix ?? DEFAULT_BILLING.invoicePrefix,
            paymentTerms: settingsData?.paymentTerms ?? DEFAULT_BILLING.paymentTerms,
            autoSendInvoices: settingsData?.autoSendInvoices ?? DEFAULT_BILLING.autoSendInvoices,
            acceptOnlinePayments: settingsData?.acceptOnlinePayments ?? DEFAULT_BILLING.acceptOnlinePayments,
            loyaltyDiscounts: settingsData?.loyaltyDiscounts ?? DEFAULT_BILLING.loyaltyDiscounts
        });
    }, [settingsData]);

    const handleChange = (name, value) => setForm((prev) => ({ ...prev, [name]: value }));

    const handleSave = async () => {
        try {
            setSaving(true);
            await api.put('/settings', {
                taxRate: parseFloat(form.taxRate),
                invoicePrefix: form.invoicePrefix,
                paymentTerms: form.paymentTerms,
                autoSendInvoices: !!form.autoSendInvoices,
                acceptOnlinePayments: !!form.acceptOnlinePayments,
                loyaltyDiscounts: !!form.loyaltyDiscounts
            });
            await refreshSettings();
            onSaved('Billing settings saved');
        } catch (error) {
            onSaved(error?.response?.data?.error || 'Failed to save billing settings');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="admin-settings__panel">
            <div>
                <h2 className="admin-settings__title">Billing Settings</h2>
                <p className="admin-settings__subtitle">Invoice and payment configuration.</p>
            </div>
            <div className="admin-settings__stack">
                <FormGroup label="Default Tax Rate (%)" name="taxRate" type="number" value={form.taxRate} onChange={handleChange} />
                <FormGroup label="Invoice Prefix" name="invoicePrefix" value={form.invoicePrefix} onChange={handleChange} isMono />
                <FormGroup
                    label="Payment Terms"
                    name="paymentTerms"
                    type="select"
                    value={form.paymentTerms}
                    onChange={handleChange}
                    options={['Due on completion', 'Net 7', 'Net 14', 'Net 30']}
                />
                <div className="admin-settings__toggle-wrap">
                    <ToggleRow title="Auto-send invoices" detail="Email invoice to customer after job completion" checked={form.autoSendInvoices} onChange={(value) => handleChange('autoSendInvoices', value)} />
                    <ToggleRow title="Accept online payments" detail="Enable payment links on invoices" checked={form.acceptOnlinePayments} onChange={(value) => handleChange('acceptOnlinePayments', value)} />
                    <ToggleRow title="Loyalty discounts" detail="Discount for repeat customers" checked={form.loyaltyDiscounts} onChange={(value) => handleChange('loyaltyDiscounts', value)} />
                </div>
            </div>
            <button type="button" className="admin-settings__primary-btn" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving...' : 'Save Billing'}
            </button>
        </div>
    );
};

const NotificationSettings = ({ prefsFromApi, refreshSettings, onSaved }) => {
    const [prefs, setPrefs] = useState(DEFAULT_NOTIFICATION_PREFS);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        setPrefs({ ...DEFAULT_NOTIFICATION_PREFS, ...prefsFromApi });
    }, [prefsFromApi]);

    const setToggle = (name, value) => setPrefs((prev) => ({ ...prev, [name]: value }));

    const handleSave = async () => {
        try {
            setSaving(true);
            const currentSettings = await api.get('/settings');
            const existingPrefs = currentSettings.data?.notificationPrefs || {};
            await api.put('/settings', {
                notificationPrefs: {
                    ...existingPrefs,
                    admin: prefs
                }
            });

            if (typeof window !== 'undefined') {
                window.localStorage.setItem(STORAGE_KEYS.notifications, JSON.stringify(prefs));
            }

            await refreshSettings();
            onSaved('Notification preferences saved');
        } catch (error) {
            onSaved(error?.response?.data?.error || 'Failed to save notification preferences');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="admin-settings__panel">
            <div>
                <h2 className="admin-settings__title">Notifications</h2>
                <p className="admin-settings__subtitle">Choose what alerts reach you and your team.</p>
            </div>
            <div className="admin-settings__divider-list">
                <ToggleRow title="New Booking Alerts" detail="Notify when a new appointment is made" checked={prefs.newBookingAlerts} onChange={(value) => setToggle('newBookingAlerts', value)} noBorder />
                <ToggleRow title="Cancellation Alerts" detail="Notify when a customer cancels" checked={prefs.cancellationAlerts} onChange={(value) => setToggle('cancellationAlerts', value)} noBorder />
                <ToggleRow title="Low Stock Alerts" detail="Alert when parts drop below threshold" checked={prefs.lowStockAlerts} onChange={(value) => setToggle('lowStockAlerts', value)} noBorder />
                <ToggleRow title="Payment Confirmations" detail="Notify on every successful payment" checked={prefs.paymentConfirmations} onChange={(value) => setToggle('paymentConfirmations', value)} noBorder />
                <ToggleRow title="Daily Digest" detail="End-of-day summary notification" checked={prefs.dailyDigest} onChange={(value) => setToggle('dailyDigest', value)} noBorder />
            </div>
            <button type="button" className="admin-settings__primary-btn" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving...' : 'Save Preferences'}
            </button>
        </div>
    );
};

const UserRolesSettings = ({ onSaved }) => {
    const [users, setUsers] = useState([]);
    const [loadingUsers, setLoadingUsers] = useState(true);
    const [usersError, setUsersError] = useState('');
    const [editingUserId, setEditingUserId] = useState(null);
    const [roleDraft, setRoleDraft] = useState('USER');
    const [savingRole, setSavingRole] = useState(false);

    const loadUsers = async () => {
        try {
            setLoadingUsers(true);
            setUsersError('');
            const res = await api.get('/auth/users');
            setUsers(res.data || []);
        } catch (error) {
            setUsersError(error?.response?.data?.error || 'Failed to load users.');
        } finally {
            setLoadingUsers(false);
        }
    };

    useEffect(() => {
        loadUsers();
    }, []);

    const roleLabel = (role) => {
        if (role === 'ADMIN') return 'Super Admin';
        if (role === 'MECHANIC') return 'Mechanic';
        return 'Customer';
    };

    const roleColor = (role) => (role === 'ADMIN' ? 'orange' : 'blue');

    const startEdit = (user) => {
        setEditingUserId(user.id);
        setRoleDraft(user.role || 'USER');
    };

    const cancelEdit = () => {
        setEditingUserId(null);
        setRoleDraft('USER');
    };

    const saveRole = async () => {
        if (!editingUserId) return;

        try {
            setSavingRole(true);
            setUsersError('');

            const res = await api.put(`/auth/users/${editingUserId}/role`, { role: roleDraft });
            const updatedUser = res.data;

            setUsers((prev) =>
                prev.map((user) => (user.id === editingUserId ? { ...user, ...updatedUser } : user))
            );

            onSaved('User role updated');
            cancelEdit();
        } catch (error) {
            setUsersError(error?.response?.data?.error || 'Failed to update user role.');
        } finally {
            setSavingRole(false);
        }
    };

    return (
        <div className="admin-settings__panel">
            <div>
                <h2 className="admin-settings__title">Users & Roles</h2>
                <p className="admin-settings__subtitle">Manage staff access and permissions.</p>
            </div>

            {usersError && <div className="admin-settings__error-msg">{usersError}</div>}

            <div className="admin-settings__table-wrap">
                <table className="admin-settings__table">
                    <thead>
                        <tr>
                            <th>Name</th>
                            <th>Role</th>
                            <th>Status</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {loadingUsers ? (
                            <tr><td colSpan="4" className="admin-settings__table-empty">Loading users...</td></tr>
                        ) : users.length === 0 ? (
                            <tr><td colSpan="4" className="admin-settings__table-empty">No users found.</td></tr>
                        ) : (
                            users.map((user) => {
                                const isEditing = editingUserId === user.id;
                                return (
                                    <tr className="admin-settings__user-row" key={user.id}>
                                        <td>
                                            <div className="admin-settings__user-name">{user.name || user.email || `User #${user.id}`}</div>
                                        </td>
                                        <td>
                                            {isEditing ? (
                                                <select className="admin-settings__role-select" value={roleDraft} onChange={(event) => setRoleDraft(event.target.value)}>
                                                    <option value="MECHANIC">Mechanic</option>
                                                    <option value="USER">Customer</option>
                                                </select>
                                            ) : (
                                                <span className={`admin-settings__role-badge ${roleColor(user.role) === 'orange' ? 'admin-settings__role-badge--orange' : 'admin-settings__role-badge--blue'}`}>
                                                    {roleLabel(user.role)}
                                                </span>
                                            )}
                                        </td>
                                        <td>
                                            <span className="admin-settings__status">
                                                <span className="admin-settings__status-dot"></span>
                                                Active
                                            </span>
                                        </td>
                                        <td className="admin-settings__actions-cell">
                                            {isEditing ? (
                                                <div className="admin-settings__row-actions">
                                                    <button type="button" className="admin-settings__edit-btn" onClick={saveRole} disabled={savingRole}>
                                                        {savingRole ? 'Saving...' : 'Save'}
                                                    </button>
                                                    <button type="button" className="admin-settings__edit-btn" onClick={cancelEdit} disabled={savingRole}>Cancel</button>
                                                </div>
                                            ) : (
                                                <button type="button" className="admin-settings__edit-btn" onClick={() => startEdit(user)}>Edit</button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>

            <button
                type="button"
                className="admin-settings__secondary-btn"
                onClick={() => onSaved('Use Mechanics page to add team members')}
            >
                <span>+</span> Invite Team Member
            </button>
        </div>
    );
};

const SecuritySettings = ({ securityFromApi, refreshSettings, onSaved }) => {
    const [form, setForm] = useState(DEFAULT_SECURITY);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        setForm((prev) => ({
            ...prev,
            currentPassword: '',
            newPassword: '',
            confirmPassword: '',
            twoFactorAuth: securityFromApi?.twoFactorAuth ?? DEFAULT_SECURITY.twoFactorAuth,
            sessionTimeout: securityFromApi?.sessionTimeout ?? DEFAULT_SECURITY.sessionTimeout
        }));
    }, [securityFromApi]);

    const handleChange = (name, value) => setForm((prev) => ({ ...prev, [name]: value }));

    const handleSave = async () => {
        setError('');

        if (form.newPassword || form.confirmPassword || form.currentPassword) {
            if (!form.currentPassword) {
                setError('Current password is required to change password.');
                return;
            }
            if (form.newPassword.length < 8) {
                setError('New password must be at least 8 characters.');
                return;
            }
            if (form.newPassword !== form.confirmPassword) {
                setError('New password and confirm password do not match.');
                return;
            }
        }

        try {
            setSaving(true);

            if (form.newPassword) {
                await api.post('/auth/change-password', {
                    currentPassword: form.currentPassword,
                    newPassword: form.newPassword
                });
            }

            const currentSettings = await api.get('/settings');
            const existingPrefs = currentSettings.data?.notificationPrefs || {};
            await api.put('/settings', {
                notificationPrefs: {
                    ...existingPrefs,
                    security: {
                        twoFactorAuth: !!form.twoFactorAuth,
                        sessionTimeout: !!form.sessionTimeout
                    }
                }
            });

            await refreshSettings();
            setForm((prev) => ({ ...prev, currentPassword: '', newPassword: '', confirmPassword: '' }));
            onSaved('Security settings updated');
        } catch (error) {
            setError(error?.response?.data?.error || 'Failed to update security settings.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="admin-settings__panel">
            <div>
                <h2 className="admin-settings__title">Security</h2>
                <p className="admin-settings__subtitle">Password and access management.</p>
            </div>
            <div className="admin-settings__stack">
                <FormGroup label="Current Password" name="currentPassword" type="password" value={form.currentPassword} onChange={handleChange} placeholder="********" />
                <FormGroup label="New Password" name="newPassword" type="password" value={form.newPassword} onChange={handleChange} placeholder="Min. 8 characters" />
                <FormGroup label="Confirm Password" name="confirmPassword" type="password" value={form.confirmPassword} onChange={handleChange} placeholder="Repeat new password" />
                {error && <div className="admin-settings__error-msg">{error}</div>}
                <div className="admin-settings__toggle-wrap">
                    <ToggleRow title="Two-Factor Authentication" detail="Require 2FA for all admin logins" checked={form.twoFactorAuth} onChange={(value) => handleChange('twoFactorAuth', value)} />
                    <ToggleRow title="Session Timeout" detail="Auto log out after 30 minutes of inactivity" checked={form.sessionTimeout} onChange={(value) => handleChange('sessionTimeout', value)} />
                </div>
            </div>
            <button type="button" className="admin-settings__primary-btn" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving...' : 'Update Security'}
            </button>
        </div>
    );
};

const FormGroup = ({ label, name, type = 'text', value, placeholder, isMono, options = [], onChange }) => (
    <div className="admin-settings__form-group">
        <label>{label}</label>
        {type === 'select' ? (
            <select
                className="admin-settings__input admin-settings__input--select"
                value={value}
                onChange={(event) => onChange(name, event.target.value)}
            >
                {options.map((option) => <option key={option}>{option}</option>)}
            </select>
        ) : (
            <input
                type={type}
                value={value}
                placeholder={placeholder}
                className={`admin-settings__input ${isMono ? 'admin-settings__input--mono' : ''}`}
                onChange={(event) => onChange(name, event.target.value)}
            />
        )}
    </div>
);

const ToggleRow = ({ title, detail, checked, onChange, noBorder }) => (
    <div className={`admin-settings__toggle-row ${!noBorder ? 'admin-settings__toggle-row--border' : ''}`}>
        <div>
            <h5>{title}</h5>
            <p>{detail}</p>
        </div>
        <button
            type="button"
            onClick={() => onChange(!checked)}
            className={`admin-settings__switch ${checked ? 'admin-settings__switch--on' : ''}`}
        >
            <div className={`admin-settings__switch-thumb ${checked ? 'admin-settings__switch-thumb--on' : ''}`}></div>
        </button>
    </div>
);

export default AdminSettings;
