import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
    ArrowRight,
    CalendarRange,
    CheckCircle2,
    CircleDollarSign,
    ClipboardCheck,
    ShieldCheck,
    UsersRound,
    Wrench
} from 'lucide-react';
import Header from '../../../components/Header';
import Footer from '../../../components/Footer';
import './LandingPage.css';

const LandingPage = () => {
    const navigate = useNavigate();

    const heroHighlights = [
        {
            icon: <CalendarRange size={18} />,
            title: 'Smart booking',
            text: 'Live slot validation with working-day and conflict checks.'
        },
        {
            icon: <ClipboardCheck size={18} />,
            title: 'Estimate approval',
            text: 'Mechanics can revise quotes before final billing.'
        },
        {
            icon: <CircleDollarSign size={18} />,
            title: 'Payment and invoice',
            text: 'PDF invoices, payment confirmation, and email delivery.'
        }
    ];

    const capabilityCards = [
        {
            icon: <CalendarRange size={20} />,
            title: 'Bookings that respect real availability',
            text: 'Customers choose service, date, and time while the backend checks working-day rules, conflicts, and live slot availability.'
        },
        {
            icon: <ClipboardCheck size={20} />,
            title: 'Estimate approval before final billing',
            text: 'Mechanics can prepare, revise, and resend estimates, and customers approve them before the job moves toward final invoicing.'
        },
        {
            icon: <CircleDollarSign size={20} />,
            title: 'Connected payment and invoice flow',
            text: 'Invoices, payment records, PDF delivery, and customer notifications stay tied to the exact service or parts order.'
        }
    ];

    const roleCards = [
        {
            icon: <ShieldCheck size={18} />,
            title: 'Admin control',
            points: ['Appointments and customers', 'Mechanic oversight and revenue', 'Inventory, settings, and reporting']
        },
        {
            icon: <Wrench size={18} />,
            title: 'Mechanic workspace',
            points: ['Assigned jobs and repair stages', 'Estimate edits and parts usage', 'Customer updates from the job flow']
        },
        {
            icon: <UsersRound size={18} />,
            title: 'Customer experience',
            points: ['Self-service booking and cancellation', 'Estimate approval and payment access', 'Live tracking, invoices, and chat']
        }
    ];

    const workflowSteps = [
        { label: 'Book service', detail: 'Customer selects vehicle, date, and valid slot.' },
        { label: 'Assign and inspect', detail: 'Garage assigns work and starts diagnosis.' },
        { label: 'Approve estimate', detail: 'Customer reviews the estimate before final work.' },
        { label: 'Finalize and pay', detail: 'Invoice, payment, PDF, and notifications complete the job.' }
    ];

    return (
        <div className="landing-page">
            <Header />

            <main className="landing-page__main">
                <section className="landing-top">
                    <div className="landing-container">
                        <div className="landing-top__copy landing-fade landing-fade--one">
                            <div className="landing-top__layout">
                                <div className="landing-top__main">
                                    <div className="landing-eyebrow">Auto Assist Platform</div>
                                    <h1 className="landing-top__title">Professional garage operations in one clean system.</h1>
                                    <p className="landing-top__text">
                                        Auto Assist connects booking, workshop progress, estimates, parts, invoices, payments, and customer communication
                                        in one structured workflow for your service business.
                                    </p>

                                    <div className="landing-top__actions">
                                        <button onClick={() => navigate('/register')} className="landing-button landing-button--primary">
                                            Create Account
                                        </button>
                                        <button onClick={() => navigate('/login')} className="landing-button landing-button--secondary">
                                            Sign In <ArrowRight size={18} />
                                        </button>
                                    </div>
                                </div>

                                <div className="landing-top__side">
                                    <div className="landing-top__side-head">
                                        <span className="landing-top__side-label">Platform Summary</span>
                                        <span className="landing-top__side-badge">Live</span>
                                    </div>

                                    <div className="landing-top__mini-stats">
                                        <div className="landing-top__mini-stat">
                                            <strong>3</strong>
                                            <span>Role panels</span>
                                        </div>
                                        <div className="landing-top__mini-stat">
                                            <strong>PDF</strong>
                                            <span>Invoices ready</span>
                                        </div>
                                    </div>

                                    <div className="landing-top__highlights">
                                        {heroHighlights.map((item) => (
                                            <article key={item.title} className="landing-top__highlight">
                                                <span className="landing-top__highlight-icon">{item.icon}</span>
                                                <div>
                                                    <h3>{item.title}</h3>
                                                    <p>{item.text}</p>
                                                </div>
                                            </article>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                <section className="landing-section">
                    <div className="landing-container">
                        <div className="landing-section__header landing-fade landing-fade--three">
                            <div className="landing-eyebrow">Core Capabilities</div>
                            <h2 className="landing-section__title">The pieces your garage actually needs, structured clearly.</h2>
                        </div>

                        <div className="landing-capabilities">
                            {capabilityCards.map((card) => (
                                <article key={card.title} className="landing-panel landing-panel--card landing-lift">
                                    <div className="landing-panel__icon">{card.icon}</div>
                                    <h3>{card.title}</h3>
                                    <p>{card.text}</p>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>

                <section className="landing-section landing-section--soft">
                    <div className="landing-container">
                        <div className="landing-workflow">
                            <div className="landing-workflow__copy landing-fade landing-fade--two">
                                <div className="landing-eyebrow">Service Flow</div>
                                <h2 className="landing-section__title">A cleaner path from intake to handover.</h2>
                                <p className="landing-section__text">
                                    The system follows the same sequence your team already works through, so the interface feels organized
                                    instead of overloaded.
                                </p>
                            </div>

                            <div className="landing-panel landing-workflow__panel">
                                {workflowSteps.map((step, index) => (
                                    <div key={step.label} className="landing-flow-item">
                                        <div className="landing-flow-item__count">0{index + 1}</div>
                                        <div className="landing-flow-item__body">
                                            <h3>{step.label}</h3>
                                            <p>{step.detail}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </section>

                <section className="landing-section">
                    <div className="landing-container">
                        <div className="landing-section__header landing-fade landing-fade--three">
                            <div className="landing-eyebrow">Role-Based Experience</div>
                            <h2 className="landing-section__title">Every panel focuses on the person doing the work.</h2>
                        </div>

                        <div className="landing-roles">
                            {roleCards.map((role) => (
                                <article key={role.title} className="landing-panel landing-panel--role landing-lift">
                                    <div className="landing-role__head">
                                        <span className="landing-panel__icon">{role.icon}</span>
                                        <h3>{role.title}</h3>
                                    </div>
                                    <div className="landing-role__list">
                                        {role.points.map((point) => (
                                            <div key={point} className="landing-role__item">
                                                <CheckCircle2 size={15} />
                                                <span>{point}</span>
                                            </div>
                                        ))}
                                    </div>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>

                <section className="landing-cta">
                    <div className="landing-container">
                        <div className="landing-cta__panel">
                            <div className="landing-cta__copy">
                                <div className="landing-eyebrow landing-eyebrow--dark">Ready To Use</div>
                                <h2 className="landing-cta__title">Give your garage a sharper digital front door.</h2>
                                <p className="landing-cta__text">
                                    Replace scattered booking, billing, and workshop follow-up with one system that looks professional and works cleanly every day.
                                </p>
                            </div>

                            <div className="landing-cta__actions">
                                <button onClick={() => navigate('/register')} className="landing-button landing-button--primary">
                                    Start Now
                                </button>
                                <button onClick={() => navigate('/features')} className="landing-button landing-button--secondary landing-button--secondary-dark">
                                    View Features
                                </button>
                            </div>
                        </div>
                    </div>
                </section>
            </main>

            <Footer />
        </div>
    );
};

export default LandingPage;
