const prisma = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { sendPasswordResetEmail } = require('../utils/emailUtil');

const getFrontendBaseUrl = (req) => {
    const requestOrigin = req.get('origin');
    const requestReferer = req.get('referer');

    if (requestOrigin) {
        return requestOrigin.replace(/\/$/, '');
    }

    if (requestReferer) {
        try {
            const refererUrl = new URL(requestReferer);
            return refererUrl.origin;
        } catch {
            // ignore invalid referer and use fallback below
        }
    }

    return (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
};

const register = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: "Email and password are required" });
        }

        // Check if user exists
        const existingUser = await prisma.user.findUnique({ where: { email } });
        if (existingUser) {
            return res.status(400).json({ error: "User already exists" });
        }

        // Hashing password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Check user count to determine role
        const userCount = await prisma.user.count();
        const role = userCount === 0 ? 'ADMIN' : 'USER';

        const user = await prisma.user.create({
            data: {
                name,
                email,
                password: hashedPassword,
                role,
                speciality: null,
                shiftStart: null,
                shiftEnd: null,
                workDays: null,
                notificationPrefs: null
            }
        });

        res.status(201).json({
            message: "User registered successfully",
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: "Email and password are required" });
        }

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
            return res.status(400).json({ error: "Invalid credentials" });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ error: "Invalid credentials" });
        }

        const token = jwt.sign(
            { id: user.id, role: user.role },
            process.env.JWT_SECRET || 'secret',
            { expiresIn: '1d' }
        );

        res.json({
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const forgotPassword = async (req, res) => {
    try {
        const { email } = req.body || {};

        if (!email) {
            return res.status(400).json({ error: 'Email is required' });
        }

        const user = await prisma.user.findUnique({ where: { email } });

        if (user) {
            const resetSecret = `${process.env.JWT_SECRET || 'secret'}:${user.password}`;
            const token = jwt.sign(
                { id: user.id, email: user.email, purpose: 'password-reset' },
                resetSecret,
                { expiresIn: '15m' }
            );
            const frontendBaseUrl = getFrontendBaseUrl(req);
            const resetUrl = `${frontendBaseUrl}/reset-password?token=${encodeURIComponent(token)}&email=${encodeURIComponent(user.email)}`;

            await sendPasswordResetEmail(user.email, user.name, resetUrl);
        }

        res.json({
            message: 'If an account exists for that email, a password reset link has been sent.'
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const resetPassword = async (req, res) => {
    try {
        const { email, token, password } = req.body || {};

        if (!email || !token || !password) {
            return res.status(400).json({ error: 'Email, token, and new password are required' });
        }

        if (String(password).length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters long' });
        }

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) {
            return res.status(400).json({ error: 'Invalid or expired reset link' });
        }

        const resetSecret = `${process.env.JWT_SECRET || 'secret'}:${user.password}`;
        const payload = jwt.verify(token, resetSecret);

        if (payload.purpose !== 'password-reset' || payload.email !== user.email || payload.id !== user.id) {
            return res.status(400).json({ error: 'Invalid or expired reset link' });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        await prisma.user.update({
            where: { id: user.id },
            data: { password: hashedPassword }
        });

        res.json({ message: 'Password reset successful. You can now sign in.' });
    } catch (error) {
        if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
            return res.status(400).json({ error: 'Invalid or expired reset link' });
        }
        res.status(500).json({ error: error.message });
    }
};

const changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body || {};

        if (!currentPassword || !newPassword) {
            return res.status(400).json({ error: 'Current password and new password are required' });
        }

        if (String(newPassword).length < 8) {
            return res.status(400).json({ error: 'New password must be at least 8 characters long' });
        }

        const user = await prisma.user.findUnique({ where: { id: req.user.id } });
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
            return res.status(400).json({ error: 'Current password is incorrect' });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(newPassword, salt);

        await prisma.user.update({
            where: { id: user.id },
            data: { password: hashedPassword }
        });

        res.json({ message: 'Password updated successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const getUserById = async (req, res) => {
    try {
        const user = await prisma.user.findUnique({
            where: { id: parseInt(req.params.id) },
            select: { id: true, name: true, role: true }
        });
        if (!user) return res.status(404).json({ error: "User not found" });
        res.json(user);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const getAllUsers = async (req, res) => {
    try {
        const users = await prisma.user.findMany({
            orderBy: { createdAt: 'desc' },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                createdAt: true
            }
        });

        res.json(users);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const updateUserRole = async (req, res) => {
    try {
        const userId = parseInt(req.params.id);
        const { role } = req.body || {};
        const allowedRoles = ['MECHANIC', 'USER'];

        if (!Number.isFinite(userId)) {
            return res.status(400).json({ error: 'Invalid user id' });
        }

        if (!allowedRoles.includes(role)) {
            return res.status(400).json({ error: 'Only MECHANIC or USER roles can be assigned' });
        }

        if (req.user?.id === userId && role !== 'ADMIN') {
            return res.status(400).json({ error: 'You cannot remove your own admin role' });
        }

        const roleData = role === 'MECHANIC'
            ? {
                role,
                shiftStart: '08:00',
                shiftEnd: '17:00',
                workDays: 'Monday – Friday'
            }
            : {
                role,
                speciality: null,
                shiftStart: null,
                shiftEnd: null,
                workDays: null,
                notificationPrefs: null
            };

        const updated = await prisma.user.update({
            where: { id: userId },
            data: roleData,
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                createdAt: true
            }
        });

        res.json(updated);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

module.exports = { register, login, forgotPassword, resetPassword, changePassword, getUserById, getAllUsers, updateUserRole };
