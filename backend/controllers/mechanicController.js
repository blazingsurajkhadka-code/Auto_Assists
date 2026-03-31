const prisma = require('../config/db');
const bcrypt = require('bcryptjs');
const { sendCredentialsEmail } = require('../utils/emailUtil');
const crypto = require('crypto');

const readAvailabilityState = (notificationPrefs) => {
    if (!notificationPrefs || typeof notificationPrefs !== 'object' || Array.isArray(notificationPrefs)) {
        return true;
    }

    if (typeof notificationPrefs.mechanicAvailability?.isActive === 'boolean') {
        return notificationPrefs.mechanicAvailability.isActive;
    }

    return true;
};

const buildAvailabilityPrefs = (notificationPrefs, isActive) => {
    const prefs =
        notificationPrefs && typeof notificationPrefs === 'object' && !Array.isArray(notificationPrefs)
            ? notificationPrefs
            : {};

    return {
        ...prefs,
        mechanicAvailability: {
            ...(prefs.mechanicAvailability || {}),
            isActive: Boolean(isActive),
            updatedAt: new Date().toISOString()
        }
    };
};

const getMechanics = async (req, res) => {
    try {
        const mechanics = await prisma.user.findMany({
            where: { role: 'MECHANIC' },
            select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                speciality: true,
                notificationPrefs: true,
                createdAt: true
            }
        });

        res.json(mechanics.map((mechanic) => ({
            ...mechanic,
            isActive: readAvailabilityState(mechanic.notificationPrefs)
        })));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const createMechanic = async (req, res) => {
    try {
        const { name, email, phone, speciality } = req.body;

        if (!email || !name) {
            return res.status(400).json({ error: 'Name and email are required' });
        }

        const existingUser = await prisma.user.findUnique({ where: { email } });
        if (existingUser) {
            return res.status(400).json({ error: 'User with this email already exists' });
        }

        const tempPassword = crypto.randomBytes(4).toString('hex');
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(tempPassword, salt);

        const mechanic = await prisma.user.create({
            data: {
                name,
                email,
                phone,
                speciality,
                shiftStart: '08:00',
                shiftEnd: '17:00',
                workDays: 'Monday - Friday',
                notificationPrefs: buildAvailabilityPrefs({}, true),
                password: hashedPassword,
                role: 'MECHANIC'
            }
        });

        try {
            await sendCredentialsEmail(email, tempPassword, name);
        } catch (emailError) {
            console.error('Mechanic created but email failed:', emailError);
        }

        res.status(201).json({
            message: 'Mechanic created successfully and credentials emailed',
            mechanic: {
                id: mechanic.id,
                name: mechanic.name,
                email: mechanic.email,
                role: mechanic.role
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const updateMechanic = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, email, phone, speciality } = req.body;

        const mechanic = await prisma.user.update({
            where: { id: parseInt(id, 10) },
            data: { name, email, phone, speciality }
        });

        res.json({ message: 'Mechanic updated successfully', mechanic });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const deleteMechanic = async (req, res) => {
    try {
        const { id } = req.params;

        await prisma.user.delete({
            where: { id: parseInt(id, 10) }
        });

        res.json({ message: 'Mechanic deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const getMechanicProfile = async (req, res) => {
    try {
        const mechanic = await prisma.user.findUnique({
            where: { id: req.user.id },
            select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                speciality: true,
                shiftStart: true,
                shiftEnd: true,
                workDays: true,
                notificationPrefs: true,
                createdAt: true
            }
        });

        res.json({
            ...mechanic,
            isActive: readAvailabilityState(mechanic?.notificationPrefs)
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const updateMechanicProfile = async (req, res) => {
    try {
        const { name, email, phone, speciality, shiftStart, shiftEnd, workDays, notificationPrefs } = req.body;
        const existingMechanic = await prisma.user.findUnique({
            where: { id: req.user.id },
            select: { notificationPrefs: true }
        });

        const mechanic = await prisma.user.update({
            where: { id: req.user.id },
            data: {
                name,
                email,
                phone,
                speciality,
                shiftStart,
                shiftEnd,
                workDays,
                notificationPrefs: {
                    ...(existingMechanic?.notificationPrefs && typeof existingMechanic.notificationPrefs === 'object' && !Array.isArray(existingMechanic.notificationPrefs)
                        ? existingMechanic.notificationPrefs
                        : {}),
                    ...(notificationPrefs && typeof notificationPrefs === 'object' && !Array.isArray(notificationPrefs)
                        ? notificationPrefs
                        : {})
                }
            }
        });

        res.json({ message: 'Profile updated successfully', mechanic });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const updateMechanicAvailability = async (req, res) => {
    try {
        const { isActive } = req.body;

        if (typeof isActive !== 'boolean') {
            return res.status(400).json({ error: 'isActive must be true or false' });
        }

        const currentMechanic = await prisma.user.findUnique({
            where: { id: req.user.id },
            select: {
                id: true,
                notificationPrefs: true
            }
        });

        if (!currentMechanic || req.user.role !== 'MECHANIC') {
            return res.status(403).json({ error: 'Only mechanics can update availability' });
        }

        const mechanic = await prisma.user.update({
            where: { id: req.user.id },
            data: {
                notificationPrefs: buildAvailabilityPrefs(currentMechanic.notificationPrefs, isActive)
            },
            select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                speciality: true,
                shiftStart: true,
                shiftEnd: true,
                workDays: true,
                notificationPrefs: true
            }
        });

        res.json({
            message: `Availability marked as ${isActive ? 'active' : 'unavailable'}`,
            mechanic: {
                ...mechanic,
                isActive: readAvailabilityState(mechanic.notificationPrefs)
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

module.exports = {
    getMechanics,
    createMechanic,
    updateMechanic,
    deleteMechanic,
    getMechanicProfile,
    updateMechanicProfile,
    updateMechanicAvailability
};
