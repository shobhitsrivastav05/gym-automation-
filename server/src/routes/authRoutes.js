import express from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

function signToken(user) {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET || 'ironpulse-dev-secret',
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Your account is disabled. Please contact Super Admin.' });
    }

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const token = signToken(user);
    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        lastLogin: user.lastLogin,
      },
    });
  } catch (err) {
    res.status(500).json({ message: 'Login failed', error: err.message });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Please provide your registered email address.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(404).json({ message: 'No admin or staff account found with that email.' });
    }

    const rawToken = crypto.randomBytes(3).toString('hex').toUpperCase(); // 6-char reset code
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
    await user.save({ validateBeforeSave: false });

    res.json({
      message: 'Password reset code generated. Valid for 30 minutes.',
      // Returned directly for local/offline administration without external SMTP setup
      resetCodePreview: rawToken,
    });
  } catch (err) {
    res.status(500).json({ message: 'Could not process forgot password request.', error: err.message });
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req, res) => {
  try {
    const { email, resetCode, newPassword } = req.body;
    if (!email || !resetCode || !newPassword) {
      return res.status(400).json({ message: 'Email, reset code, and new password are required.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters.' });
    }

    const hashedToken = crypto
      .createHash('sha256')
      .update(resetCode.trim().toUpperCase())
      .digest('hex');

    const user = await User.findOne({
      email: email.toLowerCase().trim(),
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+password');

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired reset code.' });
    }

    user.password = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.json({ message: 'Password updated successfully. You can now log in.' });
  } catch (err) {
    res.status(500).json({ message: 'Password reset failed.', error: err.message });
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  res.json({ user: req.user });
});

// GET /api/auth/staff
router.get('/staff', protect, authorize('super_admin', 'manager'), async (req, res) => {
  try {
    const staff = await User.find().sort({ createdAt: -1 });
    res.json(staff);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load staff accounts', error: err.message });
  }
});

// POST /api/auth/staff
router.post('/staff', protect, authorize('super_admin'), async (req, res) => {
  try {
    const { name, email, password, role, phone } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'A staff account with this email already exists.' });
    }
    const created = await User.create({
      name,
      email,
      password,
      role: role || 'staff',
      phone: phone || '',
    });
    res.status(201).json({
      _id: created._id,
      name: created.name,
      email: created.email,
      role: created.role,
      phone: created.phone,
      isActive: created.isActive,
      createdAt: created.createdAt,
    });
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to create staff account' });
  }
});

// PATCH /api/auth/staff/:id
router.patch('/staff/:id', protect, authorize('super_admin'), async (req, res) => {
  try {
    const { name, role, phone, isActive } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'Staff account not found.' });
    }
    if (String(user._id) === String(req.user._id) && isActive === false) {
      return res.status(400).json({ message: 'You cannot deactivate your own admin account.' });
    }
    if (name !== undefined) user.name = name;
    if (role !== undefined) user.role = role;
    if (phone !== undefined) user.phone = phone;
    if (isActive !== undefined) user.isActive = isActive;

    await user.save();
    res.json(user);
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to update staff account' });
  }
});

// DELETE /api/auth/staff/:id
router.delete('/staff/:id', protect, authorize('super_admin'), async (req, res) => {
  try {
    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({ message: 'You cannot delete your own logged-in account.' });
    }
    const deleted = await User.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Staff account not found.' });
    }
    res.json({ message: 'Staff account deleted.' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete staff account', error: err.message });
  }
});

export default router;
