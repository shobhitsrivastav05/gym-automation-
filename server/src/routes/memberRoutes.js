import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { protect, authorize } from '../middleware/auth.js';
import { Member } from '../models/Member.js';
import { MembershipPlan } from '../models/MembershipPlan.js';
import { MembershipRenewal } from '../models/MembershipRenewal.js';
import { Payment } from '../models/Payment.js';
import { Attendance } from '../models/Attendance.js';
import { Trainer } from '../models/Trainer.js';
import { getNextSequence } from '../models/Counter.js';
import { calculateExpiryDate, startOfToday, syncExpiredMemberships } from '../utils/dateHelpers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadDir = path.resolve(__dirname, '../../uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || '.png';
    cb(null, `member-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
});

const router = express.Router();

function computePaymentState(totalFee, amountPaid) {
  const fee = Math.max(0, Number(totalFee) || 0);
  const paid = Math.max(0, Number(amountPaid) || 0);
  const remainingBalance = Math.max(0, fee - paid);
  let paymentStatus = 'Pending';
  if (fee === 0 || (paid >= fee && fee > 0)) {
    paymentStatus = 'Paid';
  } else if (paid > 0) {
    paymentStatus = 'Partial';
  }
  return { fee, paid, remainingBalance, paymentStatus };
}

function parseEmergencyContact(body) {
  if (body.emergencyContact && typeof body.emergencyContact === 'object') {
    return body.emergencyContact;
  }
  if (typeof body.emergencyContact === 'string') {
    try {
      return JSON.parse(body.emergencyContact);
    } catch {
      return { name: '', phone: body.emergencyContact, relation: '' };
    }
  }
  return {
    name: body.emergencyContactName || '',
    phone: body.emergencyContactPhone || '',
    relation: body.emergencyContactRelation || '',
  };
}

// GET /api/members
router.get('/', protect, async (req, res) => {
  try {
    await syncExpiredMemberships();

    const { search = '', status = 'all', paymentStatus = 'all' } = req.query;
    const query = {};

    if (status && status !== 'all') {
      query.status = status;
    }

    if (paymentStatus && paymentStatus !== 'all') {
      query.paymentStatus = paymentStatus;
    }

    if (search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [
        { fullName: regex },
        { mobileNumber: regex },
        { memberId: regex },
        { email: regex },
      ];
    }

    const members = await Member.find(query)
      .populate('membershipPlan', 'name durationValue durationUnit price isCustom')
      .populate('assignedTrainer', 'fullName trainerId specialization')
      .sort({ createdAt: -1 });

    res.json(members);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch members', error: err.message });
  }
});

// GET /api/members/:id
router.get('/:id', protect, async (req, res) => {
  try {
    await syncExpiredMemberships();
    const member = await Member.findById(req.params.id)
      .populate('membershipPlan')
      .populate('assignedTrainer', 'fullName trainerId specialization phone');

    if (!member) {
      return res.status(404).json({ message: 'Member not found.' });
    }

    const [payments, attendanceLogs, renewals] = await Promise.all([
      Payment.find({ member: member._id }).sort({ paymentDate: -1, createdAt: -1 }),
      Attendance.find({ member: member._id }).sort({ checkInTime: -1 }).limit(30),
      MembershipRenewal.find({ member: member._id }).sort({ createdAt: -1 }),
    ]);

    const totalAttendance = await Attendance.countDocuments({ member: member._id });

    res.json({
      member,
      payments,
      attendanceLogs,
      renewals,
      totalAttendance,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load member details', error: err.message });
  }
});

// POST /api/members
router.post('/', protect, upload.single('profilePhotoFile'), async (req, res) => {
  try {
    const body = req.body;
    if (!body.fullName || !body.mobileNumber || !body.gender) {
      return res.status(400).json({ message: 'Full name, mobile number, and gender are required.' });
    }

    let planDoc = null;
    if (body.membershipPlan) {
      planDoc = await MembershipPlan.findById(body.membershipPlan);
    } else if (body.membershipPlanName) {
      planDoc = await MembershipPlan.findOne({ name: body.membershipPlanName });
    }

    const startDate = body.membershipStartDate ? new Date(body.membershipStartDate) : new Date();
    let expiryDate = body.membershipExpiryDate ? new Date(body.membershipExpiryDate) : null;

    if (!expiryDate || Number.isNaN(expiryDate.getTime())) {
      if (planDoc) {
        expiryDate = calculateExpiryDate(startDate, planDoc.durationValue, planDoc.durationUnit);
      } else {
        expiryDate = calculateExpiryDate(startDate, body.customDurationDays || 30, 'days');
      }
    }

    const monthlyFee =
      body.monthlyMembershipFee !== undefined && body.monthlyMembershipFee !== ''
        ? Number(body.monthlyMembershipFee)
        : planDoc?.monthlyEquivalent || 1500;

    const totalFee =
      body.planTotalFee !== undefined && body.planTotalFee !== ''
        ? Number(body.planTotalFee)
        : planDoc?.price || monthlyFee;

    const initialPaid = Number(body.amountPaid || 0);
    const { fee, paid, remainingBalance, paymentStatus } = computePaymentState(totalFee, initialPaid);

    const seq = await getNextSequence('memberId', 1011);
    const memberId = `GYM-${seq}`;

    let profilePhoto = body.profilePhoto || '';
    if (req.file) {
      profilePhoto = `/uploads/${req.file.filename}`;
    }

    let initialStatus = body.status || 'Active';
    if (initialStatus === 'Active' && expiryDate < startOfToday()) {
      initialStatus = 'Expired';
    }

    const member = await Member.create({
      memberId,
      fullName: body.fullName.trim(),
      profilePhoto,
      mobileNumber: body.mobileNumber.trim(),
      email: (body.email || '').trim().toLowerCase(),
      gender: body.gender,
      dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : undefined,
      address: body.address || '',
      joiningDate: body.joiningDate ? new Date(body.joiningDate) : new Date(),
      membershipPlan: planDoc?._id || undefined,
      membershipPlanName: planDoc?.name || body.membershipPlanName || 'Custom Membership Plan',
      membershipStartDate: startDate,
      membershipExpiryDate: expiryDate,
      monthlyMembershipFee: monthlyFee,
      planTotalFee: fee,
      amountPaid: paid,
      remainingBalance,
      paymentStatus: body.paymentStatus || paymentStatus,
      status: initialStatus,
      emergencyContact: parseEmergencyContact(body),
      assignedTrainer: body.assignedTrainer || null,
      notes: body.notes || '',
    });

    if (member.assignedTrainer) {
      await Trainer.findByIdAndUpdate(member.assignedTrainer, {
        $addToSet: { assignedMembers: member._id },
      });
    }

    await MembershipRenewal.create({
      member: member._id,
      memberId: member.memberId,
      memberName: member.fullName,
      plan: planDoc?._id,
      planName: member.membershipPlanName,
      newStartDate: member.membershipStartDate,
      newExpiryDate: member.membershipExpiryDate,
      fee,
      renewalType: 'New',
      performedBy: req.user._id,
    });

    if (paid > 0 || fee > 0) {
      const rcpSeq = await getNextSequence('receiptNumber', 1020);
      await Payment.create({
        receiptNumber: `RCP-${new Date().getFullYear()}-${rcpSeq}`,
        member: member._id,
        memberId: member.memberId,
        memberName: member.fullName,
        planName: member.membershipPlanName,
        totalFee: fee,
        amount: paid,
        remainingBalance,
        paymentDate: new Date(),
        paymentMethod: body.paymentMethod || 'Cash',
        paymentStatus: member.paymentStatus,
        notes: paid > 0 ? 'Initial membership registration payment' : 'Pending registration invoice',
        recordedBy: req.user._id,
      });
    }

    const populated = await Member.findById(member._id)
      .populate('membershipPlan', 'name durationValue durationUnit price isCustom')
      .populate('assignedTrainer', 'fullName trainerId specialization');

    res.status(201).json(populated);
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to create member' });
  }
});

// PUT /api/members/:id
router.put('/:id', protect, upload.single('profilePhotoFile'), async (req, res) => {
  try {
    const existing = await Member.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Member not found.' });
    }

    const body = req.body;
    const prevTrainer = existing.assignedTrainer ? String(existing.assignedTrainer) : null;

    if (body.fullName !== undefined) existing.fullName = body.fullName.trim();
    if (body.mobileNumber !== undefined) existing.mobileNumber = body.mobileNumber.trim();
    if (body.email !== undefined) existing.email = body.email.trim().toLowerCase();
    if (body.gender !== undefined) existing.gender = body.gender;
    if (body.dateOfBirth !== undefined) existing.dateOfBirth = body.dateOfBirth ? new Date(body.dateOfBirth) : undefined;
    if (body.address !== undefined) existing.address = body.address;
    if (body.joiningDate !== undefined && body.joiningDate) existing.joiningDate = new Date(body.joiningDate);
    if (body.notes !== undefined) existing.notes = body.notes;

    if (req.file) {
      existing.profilePhoto = `/uploads/${req.file.filename}`;
    } else if (body.profilePhoto !== undefined) {
      existing.profilePhoto = body.profilePhoto;
    }

    if (body.membershipPlan !== undefined) {
      const planDoc = body.membershipPlan ? await MembershipPlan.findById(body.membershipPlan) : null;
      if (planDoc) {
        existing.membershipPlan = planDoc._id;
        existing.membershipPlanName = planDoc.name;
      }
    } else if (body.membershipPlanName !== undefined) {
      existing.membershipPlanName = body.membershipPlanName;
    }

    if (body.membershipStartDate) existing.membershipStartDate = new Date(body.membershipStartDate);
    if (body.membershipExpiryDate) existing.membershipExpiryDate = new Date(body.membershipExpiryDate);
    if (body.monthlyMembershipFee !== undefined) existing.monthlyMembershipFee = Number(body.monthlyMembershipFee);

    if (body.planTotalFee !== undefined || body.amountPaid !== undefined) {
      const total = body.planTotalFee !== undefined ? Number(body.planTotalFee) : existing.planTotalFee;
      const paid = body.amountPaid !== undefined ? Number(body.amountPaid) : existing.amountPaid;
      const paymentInfo = computePaymentState(total, paid);
      existing.planTotalFee = paymentInfo.fee;
      existing.amountPaid = paymentInfo.paid;
      existing.remainingBalance = paymentInfo.remainingBalance;
      existing.paymentStatus = body.paymentStatus || paymentInfo.paymentStatus;
    } else if (body.paymentStatus !== undefined) {
      existing.paymentStatus = body.paymentStatus;
    }

    if (body.emergencyContact !== undefined || body.emergencyContactName !== undefined || body.emergencyContactPhone !== undefined) {
      existing.emergencyContact = parseEmergencyContact(body);
    }

    if (body.status !== undefined) {
      existing.status = body.status;
    }
    if (existing.status === 'Active' && existing.membershipExpiryDate < startOfToday()) {
      existing.status = 'Expired';
    }

    if (body.assignedTrainer !== undefined) {
      existing.assignedTrainer = body.assignedTrainer || null;
    }

    await existing.save();

    const nextTrainer = existing.assignedTrainer ? String(existing.assignedTrainer) : null;
    if (prevTrainer !== nextTrainer) {
      if (prevTrainer) {
        await Trainer.findByIdAndUpdate(prevTrainer, { $pull: { assignedMembers: existing._id } });
      }
      if (nextTrainer) {
        await Trainer.findByIdAndUpdate(nextTrainer, { $addToSet: { assignedMembers: existing._id } });
      }
    }

    const updated = await Member.findById(existing._id)
      .populate('membershipPlan', 'name durationValue durationUnit price isCustom')
      .populate('assignedTrainer', 'fullName trainerId specialization');

    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to update member' });
  }
});

// POST /api/members/:id/renew
router.post('/:id/renew', protect, async (req, res) => {
  try {
    const member = await Member.findById(req.params.id);
    if (!member) {
      return res.status(404).json({ message: 'Member not found.' });
    }

    const {
      membershipPlan,
      planName,
      startDate,
      expiryDate,
      customDurationDays,
      fee,
      amountPaid = 0,
      paymentMethod = 'UPI',
      notes = '',
    } = req.body;

    const planDoc = membershipPlan ? await MembershipPlan.findById(membershipPlan) : null;
    const prevExpiry = member.membershipExpiryDate;

    const effectiveStart = startDate
      ? new Date(startDate)
      : prevExpiry && prevExpiry > new Date()
      ? new Date(prevExpiry)
      : new Date();

    let effectiveExpiry = expiryDate ? new Date(expiryDate) : null;
    if (!effectiveExpiry || Number.isNaN(effectiveExpiry.getTime())) {
      if (planDoc && !planDoc.isCustom) {
        effectiveExpiry = calculateExpiryDate(effectiveStart, planDoc.durationValue, planDoc.durationUnit);
      } else {
        effectiveExpiry = calculateExpiryDate(
          effectiveStart,
          Number(customDurationDays) || planDoc?.durationValue || 30,
          planDoc?.durationUnit === 'months' && !customDurationDays ? 'months' : 'days'
        );
      }
    }

    const totalFee = fee !== undefined && fee !== '' ? Number(fee) : planDoc?.price || member.planTotalFee || 1500;
    const paidNow = Math.max(0, Number(amountPaid) || 0);
    const { remainingBalance, paymentStatus } = computePaymentState(totalFee, paidNow);

    member.membershipPlan = planDoc?._id || member.membershipPlan;
    member.membershipPlanName = planDoc?.name || planName || member.membershipPlanName;
    member.membershipStartDate = effectiveStart;
    member.membershipExpiryDate = effectiveExpiry;
    member.monthlyMembershipFee =
      planDoc?.monthlyEquivalent ||
      Math.round(totalFee / Math.max(1, Math.round((effectiveExpiry - effectiveStart) / (1000 * 60 * 60 * 24 * 30))));
    member.planTotalFee = totalFee;
    member.amountPaid = paidNow;
    member.remainingBalance = remainingBalance;
    member.paymentStatus = paymentStatus;
    member.status = effectiveExpiry >= startOfToday() ? 'Active' : 'Expired';

    await member.save();

    await MembershipRenewal.create({
      member: member._id,
      memberId: member.memberId,
      memberName: member.fullName,
      plan: planDoc?._id,
      planName: member.membershipPlanName,
      previousExpiryDate: prevExpiry,
      newStartDate: effectiveStart,
      newExpiryDate: effectiveExpiry,
      fee: totalFee,
      renewalType: 'Renewal',
      performedBy: req.user._id,
    });

    const rcpSeq = await getNextSequence('receiptNumber', 1020);
    const payment = await Payment.create({
      receiptNumber: `RCP-${new Date().getFullYear()}-${rcpSeq}`,
      member: member._id,
      memberId: member.memberId,
      memberName: member.fullName,
      planName: member.membershipPlanName,
      totalFee,
      amount: paidNow,
      remainingBalance,
      paymentDate: new Date(),
      paymentMethod,
      paymentStatus,
      notes: notes || `Membership renewed (${member.membershipPlanName})`,
      recordedBy: req.user._id,
    });

    res.json({
      message: 'Membership renewed successfully.',
      member,
      payment,
    });
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to renew membership' });
  }
});

// DELETE /api/members/:id
router.delete('/:id', protect, authorize('super_admin', 'manager'), async (req, res) => {
  try {
    const member = await Member.findById(req.params.id);
    if (!member) {
      return res.status(404).json({ message: 'Member not found.' });
    }

    if (member.assignedTrainer) {
      await Trainer.findByIdAndUpdate(member.assignedTrainer, {
        $pull: { assignedMembers: member._id },
      });
    }

    await Promise.all([
      Attendance.deleteMany({ member: member._id }),
      MembershipRenewal.deleteMany({ member: member._id }),
      Payment.deleteMany({ member: member._id }),
      Member.findByIdAndDelete(member._id),
    ]);

    res.json({ message: `Member ${member.memberId} deleted successfully.` });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete member', error: err.message });
  }
});

export default router;
