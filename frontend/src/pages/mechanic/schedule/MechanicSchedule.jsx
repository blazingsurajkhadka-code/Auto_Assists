import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CircleCheck, CirclePause, Power } from 'lucide-react';
import api from '../../../api/axios';
import './MechanicSchedule.css';

const MechanicSchedule = () => {
    const navigate = useNavigate();
    const [jobs, setJobs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedDay, setSelectedDay] = useState(new Date().toDateString());
    const [mechanicProfile, setMechanicProfile] = useState(null);
    const [updatingAvailability, setUpdatingAvailability] = useState(false);

    useEffect(() => {
        const fetchJobs = async () => {
            try {
                const [jobsRes, profileRes] = await Promise.all([
                    api.get('/bookings/mechanic'),
                    api.get('/mechanics/profile')
                ]);
                setJobs(jobsRes.data);
                setMechanicProfile(profileRes.data);
            } catch (error) {
                console.error('Error fetching mechanic jobs:', error);
            } finally {
                setLoading(false);
            }
        };
        fetchJobs();
    }, []);

    const days = [...new Set(jobs.map(j => new Date(j.createdAt).toDateString()))];
    if (days.length === 0) days.push(new Date().toDateString());

    const filteredJobs = jobs.filter(j => new Date(j.createdAt).toDateString() === selectedDay);

    const handleAvailabilityToggle = async (nextStatus) => {
        try {
            setUpdatingAvailability(true);
            const res = await api.put('/mechanics/profile/availability', { isActive: nextStatus });
            setMechanicProfile(res.data.mechanic);
        } catch (error) {
            alert(error.response?.data?.error || 'Failed to update availability');
        } finally {
            setUpdatingAvailability(false);
        }
    };

    const stats = [
        { label: 'Active Jobs', val: jobs.filter(j => j.status === 'In Progress').length.toString(), hi: true },
        { label: 'Completed', val: jobs.filter(j => j.status === 'Completed').length.toString() },
        { label: 'Pending', val: jobs.filter(j => j.status === 'Pending').length.toString() },
        { label: "Today's Revenue", val: `NRP ${filteredJobs.reduce((sum, j) => sum + (j.amount || 0), 0)}` },
    ];

    const getStatusColor = (status) => {
        switch (status) {
            case 'Completed': return 'green';
            case 'In Progress': return 'orange';
            case 'Pending': return 'blue';
            case 'Cancelled': return 'gray';
            default: return 'yellow';
        }
    };

    const getStatusClass = (color) => {
        switch (color) {
            case 'green':
                return 'mechanic-schedule__status mechanic-schedule__status--green';
            case 'orange':
                return 'mechanic-schedule__status mechanic-schedule__status--orange';
            case 'blue':
                return 'mechanic-schedule__status mechanic-schedule__status--blue';
            case 'yellow':
                return 'mechanic-schedule__status mechanic-schedule__status--yellow';
            default:
                return 'mechanic-schedule__status mechanic-schedule__status--gray';
        }
    };

    const getAccentStyle = (color) => ({
        backgroundColor:
            color === 'green' ? '#16A34A' :
                color === 'orange' ? '#E85D04' :
                    color === 'blue' ? '#2563EB' :
                        color === 'yellow' ? '#D97706' : '#E2E2DE'
    });

    if (loading) {
        return (
            <div className="mechanic-schedule__loading-wrap">
                <div className="mechanic-schedule__spinner"></div>
            </div>
        );
    }

    return (
        <div className="mechanic-schedule">
            <div className="mechanic-schedule__container">
                <div className="mechanic-schedule__availability-card">
                    <div className="mechanic-schedule__availability-copy">
                        <div className="mechanic-schedule__availability-eyebrow">Availability Control</div>
                        <h2 className="mechanic-schedule__availability-title">
                            {mechanicProfile?.isActive === false ? 'You are currently unavailable' : 'You are currently active'}
                        </h2>
                        <p className="mechanic-schedule__availability-text">
                            When you mark yourself unavailable, new booking slot assignment will not choose you until you switch back to active.
                        </p>
                    </div>

                    <div className="mechanic-schedule__availability-actions">
                        <div className={`mechanic-schedule__availability-badge ${mechanicProfile?.isActive === false ? 'mechanic-schedule__availability-badge--off' : 'mechanic-schedule__availability-badge--on'}`}>
                            {mechanicProfile?.isActive === false ? <CirclePause size={16} /> : <CircleCheck size={16} />}
                            <span>{mechanicProfile?.isActive === false ? 'Unavailable' : 'Active'}</span>
                        </div>
                        <div className="mechanic-schedule__availability-buttons">
                            <button
                                className={`mechanic-schedule__availability-btn ${mechanicProfile?.isActive !== false ? 'mechanic-schedule__availability-btn--selected' : ''}`}
                                onClick={() => handleAvailabilityToggle(true)}
                                disabled={updatingAvailability || mechanicProfile?.isActive !== false}
                            >
                                <Power size={16} />
                                Go Active
                            </button>
                            <button
                                className={`mechanic-schedule__availability-btn mechanic-schedule__availability-btn--muted ${mechanicProfile?.isActive === false ? 'mechanic-schedule__availability-btn--selected-off' : ''}`}
                                onClick={() => handleAvailabilityToggle(false)}
                                disabled={updatingAvailability || mechanicProfile?.isActive === false}
                            >
                                <CirclePause size={16} />
                                Mark Unavailable
                            </button>
                        </div>
                    </div>
                </div>

                {/* Day Selector */}
                <div className="mechanic-schedule__days">
                    {days.map(day => (
                        <button
                            key={day}
                            className={`mechanic-schedule__day-btn ${selectedDay === day ? 'mechanic-schedule__day-btn--active' : ''}`}
                            onClick={() => setSelectedDay(day)}
                        >
                            {day === new Date().toDateString() ? 'Today' : day.split(' ').slice(0, 3).join(' ')}
                        </button>
                    ))}
                </div>

                {/* Stats Grid */}
                <div className="mechanic-schedule__stats-grid">
                    {stats.map(s => (
                        <div key={s.label} className="mechanic-schedule__stat-card">
                            <div className={`mechanic-schedule__stat-value ${s.hi ? 'mechanic-schedule__stat-value--hi' : ''}`}>
                                {s.val}
                            </div>
                            <div className="mechanic-schedule__stat-label">{s.label}</div>
                        </div>
                    ))}
                </div>

                {/* Schedule List */}
                <div className="mechanic-schedule__list-wrap">
                    <div className="mechanic-schedule__list">
                        {filteredJobs.length === 0 ? (
                            <div className="mechanic-schedule__empty">No jobs scheduled for this day.</div>
                        ) : (
                            filteredJobs.map((appt) => {
                                const color = getStatusColor(appt.status);
                                return (
                                    <div
                                        key={appt.id}
                                        className="mechanic-schedule__item"
                                        onClick={() => navigate('/mechanic')}
                                    >
                                        <div className="mechanic-schedule__time">
                                            {appt.time}
                                        </div>
                                        <div className="mechanic-schedule__accent" style={getAccentStyle(color)}></div>
                                        <div className="mechanic-schedule__meta">
                                            <div className="mechanic-schedule__vehicle">{appt.vehicle?.make} {appt.vehicle?.model}</div>
                                            <div className="mechanic-schedule__service">{appt.service}</div>
                                            <div className="mechanic-schedule__customer">Customer: {appt.user?.name} · {appt.status}</div>
                                        </div>
                                        <span className={getStatusClass(color)}>
                                            {appt.status}
                                        </span>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

            </div>
        </div>
    );
};

export default MechanicSchedule;


