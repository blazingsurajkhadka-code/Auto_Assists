import { useState, useEffect, useMemo } from 'react';
import api from '../../../api/axios';
import './AdminCustomers.css';

const formatNpr = (value) => {
    const amount = Number(value || 0);
    return new Intl.NumberFormat('en-NP', {
        style: 'currency',
        currency: 'NPR',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(Number.isFinite(amount) ? amount : 0);
};

const EMPTY_EDIT_FORM = {
    id: null,
    name: '',
    email: '',
    phone: ''
};

const AdminCustomers = () => {
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [deletingCustomerId, setDeletingCustomerId] = useState(null);
    const [pendingDeleteCustomer, setPendingDeleteCustomer] = useState(null);
    const [deleteError, setDeleteError] = useState('');
    const [editForm, setEditForm] = useState(EMPTY_EDIT_FORM);
    const [savingCustomerId, setSavingCustomerId] = useState(null);
    const [editError, setEditError] = useState('');

    const fetchCustomers = async () => {
        try {
            setLoading(true);
            const res = await api.get('/customer/all');
            setCustomers(res.data || []);
        } catch (error) {
            console.error('Error fetching customers:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCustomers();
    }, []);

    const totalSpent = useMemo(
        () => customers.reduce((sum, customer) => sum + (Number(customer.spent) || 0), 0),
        [customers]
    );

    const filteredCustomers = useMemo(() => {
        const term = searchTerm.trim().toLowerCase();
        if (!term) return customers;

        return customers.filter((customer) => {
            const haystack = [
                customer.name,
                customer.email,
                customer.phone,
                ...(customer.vehicles || [])
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            return haystack.includes(term);
        });
    }, [customers, searchTerm]);

    const getInitials = (name) => {
        if (!name) return '??';
        const parts = name.split(' ');
        if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
        return parts[0].substring(0, 2).toUpperCase();
    };

    const openEditModal = (customer) => {
        setEditError('');
        setEditForm({
            id: customer.id,
            name: customer.name || '',
            email: customer.email || '',
            phone: customer.phone === 'N/A' ? '' : (customer.phone || '')
        });
    };

    const closeEditModal = () => {
        setEditForm(EMPTY_EDIT_FORM);
        setEditError('');
    };

    const handleEditChange = (event) => {
        const { name, value } = event.target;
        setEditForm((prev) => ({ ...prev, [name]: value }));
    };

    const saveCustomer = async () => {
        if (!editForm.id) return;

        try {
            setEditError('');
            setSavingCustomerId(editForm.id);
            const res = await api.put(`/customer/${editForm.id}`, {
                name: editForm.name,
                email: editForm.email,
                phone: editForm.phone
            });

            setCustomers((prev) =>
                prev.map((customer) => (customer.id === editForm.id ? res.data : customer))
            );
            closeEditModal();
        } catch (error) {
            setEditError(error?.response?.data?.error || 'Failed to update customer');
        } finally {
            setSavingCustomerId(null);
        }
    };

    const confirmDeleteCustomer = async () => {
        if (!pendingDeleteCustomer) return;
        try {
            setDeleteError('');
            setDeletingCustomerId(pendingDeleteCustomer.id);
            await api.delete(`/customer/${pendingDeleteCustomer.id}`);
            setCustomers((prev) => prev.filter((item) => item.id !== pendingDeleteCustomer.id));
            setPendingDeleteCustomer(null);
        } catch (error) {
            const message = error?.response?.data?.error || 'Failed to delete customer';
            setDeleteError(message);
        } finally {
            setDeletingCustomerId(null);
        }
    };

    if (loading) {
        return (
            <div className="admin-customers__loading">
                <div className="admin-customers__spinner"></div>
            </div>
        );
    }

    return (
        <div className="admin-customers">
            <div className="admin-customers__topbar">
                <div className="admin-customers__count">
                    {customers.length} total customers · Total spent: {formatNpr(totalSpent)}
                </div>
                <div className="admin-customers__search-group">
                    <div className="admin-customers__search-wrap">
                        <span className="admin-customers__search-icon">🔍</span>
                        <input
                            value={searchTerm}
                            onChange={(event) => setSearchTerm(event.target.value)}
                            placeholder="Search customers..."
                            className="admin-customers__search-input"
                        />
                    </div>
                </div>
            </div>

            {deleteError && <div className="admin-customers__delete-error">{deleteError}</div>}

            <div className="admin-customers__grid">
                {filteredCustomers.length === 0 ? (
                    <div className="admin-customers__empty">
                        {searchTerm ? 'No customers matched your search.' : 'No customers found.'}
                    </div>
                ) : (
                    filteredCustomers.map((customer) => (
                        <div key={customer.id} className="admin-customers__card">
                            <div className="admin-customers__card-head">
                                <div className="admin-customers__avatar">{getInitials(customer.name)}</div>
                                <div className="admin-customers__identity">
                                    <div className="admin-customers__name">{customer.name}</div>
                                    <div className="admin-customers__email">{customer.email}</div>
                                    <div className="admin-customers__phone">{customer.phone || 'N/A'}</div>
                                </div>
                            </div>

                            <div className="admin-customers__metrics">
                                <Metric label="Visits" value={customer.visits} />
                                <Metric label="Total Spent" value={formatNpr(customer.spent)} />
                                <Metric label="Vehicles" value={customer.vehicles.length} isLast />
                            </div>

                            <div className="admin-customers__tags">
                                {customer.vehicles.length === 0 ? (
                                    <span className="admin-customers__tag">No vehicles</span>
                                ) : (
                                    customer.vehicles.map((tag) => (
                                        <span key={tag} className="admin-customers__tag">{tag}</span>
                                    ))
                                )}
                            </div>

                            <div className="admin-customers__card-actions">
                                <button
                                    type="button"
                                    className="admin-customers__edit-btn"
                                    onClick={() => openEditModal(customer)}
                                >
                                    Edit
                                </button>
                                <button
                                    type="button"
                                    className="admin-customers__delete-btn"
                                    onClick={() => {
                                        setDeleteError('');
                                        setPendingDeleteCustomer(customer);
                                    }}
                                    disabled={deletingCustomerId === customer.id}
                                >
                                    {deletingCustomerId === customer.id ? 'Deleting...' : 'Delete'}
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {pendingDeleteCustomer && (
                <div className="admin-customers__modal-overlay" role="dialog" aria-modal="true">
                    <div className="admin-customers__modal">
                        <div className="admin-customers__modal-title">Delete Customer</div>
                        <div className="admin-customers__modal-text">
                            Delete {pendingDeleteCustomer.name || 'this customer'}? This action cannot be undone.
                        </div>
                        <div className="admin-customers__modal-actions">
                            <button
                                type="button"
                                className="admin-customers__modal-btn admin-customers__modal-btn--cancel"
                                onClick={() => setPendingDeleteCustomer(null)}
                                disabled={deletingCustomerId === pendingDeleteCustomer.id}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="admin-customers__modal-btn admin-customers__modal-btn--danger"
                                onClick={confirmDeleteCustomer}
                                disabled={deletingCustomerId === pendingDeleteCustomer.id}
                            >
                                {deletingCustomerId === pendingDeleteCustomer.id ? 'Deleting...' : 'Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {editForm.id && (
                <div className="admin-customers__modal-overlay" role="dialog" aria-modal="true">
                    <div className="admin-customers__modal admin-customers__modal--wide">
                        <div className="admin-customers__modal-title">Manage Customer</div>
                        <div className="admin-customers__modal-text">
                            Update the selected customer details here.
                        </div>

                        {editError && <div className="admin-customers__delete-error admin-customers__delete-error--compact">{editError}</div>}

                        <div className="admin-customers__form-grid">
                            <label className="admin-customers__field">
                                <span className="admin-customers__field-label">Full Name</span>
                                <input
                                    name="name"
                                    value={editForm.name}
                                    onChange={handleEditChange}
                                    className="admin-customers__field-input"
                                />
                            </label>
                            <label className="admin-customers__field">
                                <span className="admin-customers__field-label">Email</span>
                                <input
                                    name="email"
                                    type="email"
                                    value={editForm.email}
                                    onChange={handleEditChange}
                                    className="admin-customers__field-input"
                                />
                            </label>
                            <label className="admin-customers__field admin-customers__field--full">
                                <span className="admin-customers__field-label">Phone</span>
                                <input
                                    name="phone"
                                    value={editForm.phone}
                                    onChange={handleEditChange}
                                    className="admin-customers__field-input"
                                />
                            </label>
                        </div>

                        <div className="admin-customers__modal-actions">
                            <button
                                type="button"
                                className="admin-customers__modal-btn admin-customers__modal-btn--cancel"
                                onClick={closeEditModal}
                                disabled={savingCustomerId === editForm.id}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="admin-customers__modal-btn admin-customers__modal-btn--primary"
                                onClick={saveCustomer}
                                disabled={savingCustomerId === editForm.id}
                            >
                                {savingCustomerId === editForm.id ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const Metric = ({ label, value, isLast }) => (
    <div className={`admin-customers__metric ${isLast ? '' : 'admin-customers__metric--divider'}`}>
        <div className="admin-customers__metric-value">{value}</div>
        <div className="admin-customers__metric-label">{label}</div>
    </div>
);

export default AdminCustomers;
