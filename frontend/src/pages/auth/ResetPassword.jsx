import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, KeyRound, Lock } from 'lucide-react';
import api from '../../api/axios';
import './Login.css';

const ResetPassword = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const token = searchParams.get('token') || '';
    const email = searchParams.get('email') || '';

    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const isLinkValid = useMemo(() => Boolean(token && email), [token, email]);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError('');
        setMessage('');

        if (password.length < 6) {
            setError('Password must be at least 6 characters long.');
            return;
        }

        if (password !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }

        try {
            setLoading(true);
            const response = await api.post('/auth/reset-password', { email, token, password });
            setMessage(response.data.message);
            setTimeout(() => navigate('/login'), 1200);
        } catch (requestError) {
            setError(requestError.response?.data?.error || 'Unable to reset password.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-page">
            <div className="login-page__right login-page__right--solo">
                <div className="w-full login__form-wrap">
                    <div className="login-page__header">
                        <h2 className="login-page__heading">Reset password</h2>
                        <p className="login-page__subtext">
                            Choose a new password for <strong>{email || 'your account'}</strong>.
                        </p>
                    </div>

                    {!isLinkValid ? (
                        <div className="login-page__form">
                            <div className="login-page__error">Invalid reset link. Please request a new one.</div>
                            <Link to="/forgot-password" className="login-page__back-link">
                                <ArrowLeft size={15} /> Request another reset link
                            </Link>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="login-page__form">
                            {error && <div className="login-page__error">Error: {error}</div>}
                            {message && <div className="login-page__success">{message}</div>}

                            <div>
                                <label className="login-page__label">New Password</label>
                                <div className="login-page__input-wrap">
                                    <span className="login-page__input-icon">
                                        <Lock size={16} />
                                    </span>
                                    <input
                                        type="password"
                                        required
                                        value={password}
                                        onChange={(event) => setPassword(event.target.value)}
                                        placeholder="Enter new password"
                                        className="login-page__input"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="login-page__label">Confirm Password</label>
                                <div className="login-page__input-wrap">
                                    <span className="login-page__input-icon">
                                        <KeyRound size={16} />
                                    </span>
                                    <input
                                        type="password"
                                        required
                                        value={confirmPassword}
                                        onChange={(event) => setConfirmPassword(event.target.value)}
                                        placeholder="Repeat new password"
                                        className="login-page__input"
                                    />
                                </div>
                            </div>

                            <div className="login-page__submit-wrap">
                                <button type="submit" disabled={loading} className="login-page__submit-btn login__submit-btn-text">
                                    {loading ? 'Saving...' : 'Save New Password'}
                                </button>
                            </div>

                            <Link to="/login" className="login-page__back-link">
                                <ArrowLeft size={15} /> Back to sign in
                            </Link>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ResetPassword;
