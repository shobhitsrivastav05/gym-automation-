import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { Trainer } from '../models/Trainer.js';
import { Member } from '../models/Member.js';
import { getNextSequence } from '../models/Counter.js';

const router = express.Router();

// GET /api/trainers
router.get('/', protect, async (req, res) => {
  try {
    const { search = '', availability = 'all' } = req.query;
    const query = {};

    if (availability && availability !== 'all') {
      query.availability = availability;
    }

    if (search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [
        { fullName: regex },
        { specialization: regex },
        { phone: regex },
        { trainerId: regex },
      ];
    }

    const trainers = await Trainer.find(query)
      .populate('assignedMembers', 'memberId fullName mobileNumber status membershipPlanName')
      .sort({ createdAt: -1 });

    res.json(trainers);
  } catch (err) {
    res.status(500).json({ message: 'Failed to load trainers', error: err.message });
  }
});

// POST /api/trainers
router.post('/', protect, authorize('super_admin', 'manager'), async (req, res) => {
  try {
    const {
      fullName,
      email,
      phone,
      specialization,
      salary,
      availability,
      shiftSchedule,
      experienceYears,
      bio,
      assignedMembers = [],
    } = req.body;

    if (!fullName || !email || !phone || !specialization || salary === undefined) {
      return res.status(400).json({
        message: 'Trainer name, email, phone, specialization, and salary are required.',
      });
    }

    const seq = await getNextSequence('trainerId', 105);
    const trainer = await Trainer.create({
      trainerId: `TRN-${seq}`,
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      specialization: specialization.trim(),
      salary: Number(salary),
      availability: availability || 'Available',
      shiftSchedule: shiftSchedule || 'Mon - Sat, 6:00 AM - 2:00 PM',
      experienceYears: Number(experienceYears) || 1,
      bio: bio || '',
      assignedMembers,
    });

    if (assignedMembers.length > 0) {
      await Member.updateMany(
        { _id: { $in: assignedMembers } },
        { $set: { assignedTrainer: trainer._id } }
      );
    }

    const populated = await Trainer.findById(trainer._id).populate(
      'assignedMembers',
      'memberId fullName mobileNumber status membershipPlanName'
    );

    res.status(201).json(populated);
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to add trainer' });
  }
});

// PUT /api/trainers/:id
router.put('/:id', protect, authorize('super_admin', 'manager'), async (req, res) => {
  try {
    const trainer = await Trainer.findById(req.params.id);
    if (!trainer) {
      return res.status(404).json({ message: 'Trainer not found.' });
    }

    const {
      fullName,
      email,
      phone,
      specialization,
      salary,
      availability,
      shiftSchedule,
      experienceYears,
      bio,
      assignedMembers,
    } = req.body;

    if (fullName !== undefined) trainer.fullName = fullName.trim();
    if (email !== undefined) trainer.email = email.trim().toLowerCase();
    if (phone !== undefined) trainer.phone = phone.trim();
    if (specialization !== undefined) trainer.specialization = specialization.trim();
    if (salary !== undefined) trainer.salary = Number(salary);
    if (availability !== undefined) trainer.availability = availability;
    if (shiftSchedule !== undefined) trainer.shiftSchedule = shiftSchedule;
    if (experienceYears !== undefined) trainer.experienceYears = Number(experienceYears);
    if (bio !== undefined) trainer.bio = bio;

    if (Array.isArray(assignedMembers)) {
      const oldIds = trainer.assignedMembers.map((id) => String(id));
      const newIds = assignedMembers.map((id) => String(id));

      const removed = oldIds.filter((id) => !newIds.includes(id));
      const added = newIds.filter((id) => !oldIds.includes(id));

      if (removed.length > 0) {
        await Member.updateMany(
          { _id: { $in: removed }, assignedTrainer: trainer._id },
          { $set: { assignedTrainer: null } }
        );
      }
      if (added.length > 0) {
        // Remove added members from any previous trainer first
        await Trainer.updateMany(
          { _id: { $ne: trainer._id } },
          { $pull: { assignedMembers: { $in: added } } }
        );
        await Member.updateMany(
          { _id: { $in: added } },
          { $set: { assignedTrainer: trainer._id } }
        );
      }

      trainer.assignedMembers = assignedMembers;
    }

    await trainer.save();
    const populated = await Trainer.findById(trainer._id).populate(
      'assignedMembers',
      'memberId fullName mobileNumber status membershipPlanName'
    );

    res.json(populated);
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to update trainer' });
  }
});

// DELETE /api/trainers/:id
router.delete('/:id', protect, authorize('super_admin', 'manager'), async (req, res) => {
  try {
    const trainer = await Trainer.findByIdAndDelete(req.params.id);
    if (!trainer) {
      return res.status(404).json({ message: 'Trainer not found.' });
    }
    await Member.updateMany(
      { assignedTrainer: trainer._id },
      { $set: { assignedTrainer: null } }
    );
    res.json({ message: `Trainer ${trainer.fullName} removed.` });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete trainer', error: err.message });
  }
});

export default router;
