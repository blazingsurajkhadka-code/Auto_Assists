import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail, Send } from 'lucide-react';
import api from '../../api/axios';
import './Login.css';

const ForgotPassword = () => {
    const [email, setEmail] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setLoading(true);
        setError('');
        setMessage('');

        try {
            const response = await api.post('/auth/forgot-password', { email });
            setMessage(response.data.message);
        } catch (requestError) {
            setError(requestError.response?.data?.error || 'Unable to send reset link right now.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-page">
            <div className="login-page__right login-page__right--solo">
                <div className="w-full login__form-wrap">
                    <div className="login-page__header">
                        <h2 className="login-page__heading">Forgot password</h2>
                        <p className="login-page__subtext">
                            Enter your account email and we&apos;ll send you a reset link.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="login-page__form">
                        {error && <div className="login-page__error">Error: {error}</div>}
                        {message && <div className="login-page__success">{message}</div>}

                        <div>
                            <label className="login-page__label">Email Address</label>
                            <div className="login-page__input-wrap">
                                <span className="login-page__input-icon">
                                    <Mail size={16} />
                                </span>
                                <input
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(event) => setEmail(event.target.value)}
                                    placeholder="john.doe@example.com"
                                    className="login-page__input"
                                />
                            </div>
                        </div>

                        <div className="login-page__submit-wrap">
                            <button type="submit" disabled={loading} className="login-page__submit-btn login__submit-btn-text">
                                {loading ? 'Sending...' : <>Send Reset Link <Send size={16} /></>}
                            </button>
                        </div>

                        <Link to="/login" className="login-page__back-link">
                            <ArrowLeft size={15} /> Back to sign in
                        </Link>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default ForgotPassword;
