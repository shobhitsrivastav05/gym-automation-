import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { MembershipPlan } from '../models/MembershipPlan.js';
import { Member } from '../models/Member.js';
import { startOfToday, syncExpiredMemberships } from '../utils/dateHelpers.js';

const router = express.Router();

// GET /api/plans
router.get('/', protect, async (_req, res) => {
  try {
    const plans = await MembershipPlan.find().sort({ isCustom: 1, durationValue: 1 });
    res.json(plans);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch membership plans', error: err.message });
  }
});

// GET /api/plans/expirations
router.get('/expirations', protect, async (req, res) => {
  try {
    await syncExpiredMemberships();
    const days = Math.max(1, Number(req.query.days) || 30);
    const today = startOfToday();
    const cutoff = new Date(today);
    cutoff.setDate(cutoff.getDate() + days);

    const [upcoming, expired] = await Promise.all([
      Member.find({
        status: 'Active',
        membershipExpiryDate: { $gte: today, $lte: cutoff },
      })
        .sort({ membershipExpiryDate: 1 })
        .populate('membershipPlan', 'name price durationValue durationUnit'),
      Member.find({ status: 'Expired' })
        .sort({ membershipExpiryDate: -1 })
        .populate('membershipPlan', 'name price durationValue durationUnit'),
    ]);

    res.json({ upcoming, expired });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load membership expirations', error: err.message });
  }
});

// POST /api/plans/sync-expired
router.post('/sync-expired', protect, async (_req, res) => {
  try {
    const modifiedCount = await syncExpiredMemberships();
    res.json({ message: `Synced expired memberships (${modifiedCount} updated).`, modifiedCount });
  } catch (err) {
    res.status(500).json({ message: 'Sync failed', error: err.message });
  }
});

// POST /api/plans
router.post('/', protect, authorize('super_admin', 'manager'), async (req, res) => {
  try {
    const { name, durationValue, durationUnit, price, description, features, isCustom } = req.body;
    if (!name || !durationValue || price === undefined) {
      return res.status(400).json({ message: 'Plan name, duration, and price are required.' });
    }
    const existing = await MembershipPlan.findOne({ name: name.trim() });
    if (existing) {
      return res.status(409).json({ message: 'A membership plan with this name already exists.' });
    }
    const plan = await MembershipPlan.create({
      name: name.trim(),
      durationValue: Number(durationValue),
      durationUnit: durationUnit || 'months',
      price: Number(price),
      description: description || '',
      features: Array.isArray(features) ? features : [],
      isCustom: Boolean(isCustom),
    });
    res.status(201).json(plan);
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to create plan' });
  }
});

// PUT /api/plans/:id
router.put('/:id', protect, authorize('super_admin', 'manager'), async (req, res) => {
  try {
    const plan = await MembershipPlan.findById(req.params.id);
    if (!plan) {
      return res.status(404).json({ message: 'Membership plan not found.' });
    }

    const { name, durationValue, durationUnit, price, description, features, isCustom, isActive } = req.body;
    if (name !== undefined) plan.name = name.trim();
    if (durationValue !== undefined) plan.durationValue = Number(durationValue);
    if (durationUnit !== undefined) plan.durationUnit = durationUnit;
    if (price !== undefined) plan.price = Number(price);
    if (description !== undefined) plan.description = description;
    if (features !== undefined) plan.features = features;
    if (isCustom !== undefined) plan.isCustom = isCustom;
    if (isActive !== undefined) plan.isActive = isActive;

    await plan.save();
    res.json(plan);
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to update plan' });
  }
});

// DELETE /api/plans/:id
router.delete('/:id', protect, authorize('super_admin'), async (req, res) => {
  try {
    const deleted = await MembershipPlan.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Membership plan not found.' });
    }
    res.json({ message: 'Membership plan deleted.' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete plan', error: err.message });
  }
});

export default router;
