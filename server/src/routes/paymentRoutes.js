import express from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { Payment } from '../models/Payment.js';
import { Member } from '../models/Member.js';
import { getNextSequence } from '../models/Counter.js';

const router = express.Router();

// GET /api/payments
router.get('/', protect, async (req, res) => {
  try {
    const { search = '', status = 'all', method = 'all', month = '', year = '' } = req.query;
    const query = {};

    if (status && status !== 'all') query.paymentStatus = status;
    if (method && method !== 'all') query.paymentMethod = method;

    if (search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [
        { memberName: regex },
        { memberId: regex },
        { receiptNumber: regex },
      ];
    }

    if (month) {
      const [y, m] = month.split('-').map(Number);
      if (y && m) {
        query.paymentDate = {
          $gte: new Date(y, m - 1, 1),
          $lt: new Date(y, m, 1),
        };
      }
    } else if (year) {
      const y = Number(year);
      if (y) {
        query.paymentDate = {
          $gte: new Date(y, 0, 1),
          $lt: new Date(y + 1, 0, 1),
        };
      }
    }

    const payments = await Payment.find(query)
      .populate('member', 'mobileNumber email membershipPlanName remainingBalance paymentStatus')
      .sort({ paymentDate: -1, createdAt: -1 });

    // Compute monthly & yearly summary
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const yearStart = new Date(now.getFullYear(), 0, 1);
    const nextYear = new Date(now.getFullYear() + 1, 0, 1);

    const [thisMonthPayments, thisYearPayments, pendingMembers] = await Promise.all([
      Payment.find({ paymentDate: { $gte: monthStart, $lt: nextMonth } }),
      Payment.find({ paymentDate: { $gte: yearStart, $lt: nextYear } }),
      Member.find({ remainingBalance: { $gt: 0 } }).select('memberId fullName mobileNumber membershipPlanName planTotalFee amountPaid remainingBalance paymentStatus'),
    ]);

    const monthlyRevenue = thisMonthPayments.reduce((s, p) => s + (p.amount || 0), 0);
    const yearlyRevenue = thisYearPayments.reduce((s, p) => s + (p.amount || 0), 0);
    const totalPendingAmount = pendingMembers.reduce((s, m) => s + (m.remainingBalance || 0), 0);

    // Monthly breakdown for current year
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyBreakdown = monthNames.map((label, idx) => {
      const items = thisYearPayments.filter((p) => new Date(p.paymentDate).getMonth() === idx);
      return {
        month: label,
        revenue: items.reduce((s, p) => s + (p.amount || 0), 0),
        transactions: items.length,
      };
    });

    res.json({
      payments,
      summary: {
        monthlyRevenue,
        yearlyRevenue,
        totalPendingAmount,
        pendingMembersCount: pendingMembers.length,
        monthlyBreakdown,
      },
      pendingMembers,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load payments', error: err.message });
  }
});

// POST /api/payments
router.post('/', protect, async (req, res) => {
  try {
    const { memberId: memberMongoId, amount, paymentMethod, paymentDate, notes } = req.body;
    if (!memberMongoId || amount === undefined || !paymentMethod) {
      return res.status(400).json({ message: 'Member, payment amount, and payment method are required.' });
    }

    const paidAmount = Number(amount);
    if (Number.isNaN(paidAmount) || paidAmount < 0) {
      return res.status(400).json({ message: 'Payment amount must be a valid non-negative number.' });
    }

    const member = await Member.findById(memberMongoId);
    if (!member) {
      return res.status(404).json({ message: 'Member not found.' });
    }

    const totalFee = member.planTotalFee || member.monthlyMembershipFee || paidAmount;
    const newTotalPaid = (member.amountPaid || 0) + paidAmount;
    const remainingBalance = Math.max(0, totalFee - newTotalPaid);

    let paymentStatus = 'Pending';
    if (remainingBalance === 0 && newTotalPaid > 0) {
      paymentStatus = 'Paid';
    } else if (newTotalPaid > 0) {
      paymentStatus = 'Partial';
    }

    member.amountPaid = newTotalPaid;
    member.remainingBalance = remainingBalance;
    member.paymentStatus = paymentStatus;
    await member.save();

    const seq = await getNextSequence('receiptNumber', 1020);
    const payment = await Payment.create({
      receiptNumber: `RCP-${new Date().getFullYear()}-${seq}`,
      member: member._id,
      memberId: member.memberId,
      memberName: member.fullName,
      planName: member.membershipPlanName,
      totalFee,
      amount: paidAmount,
      remainingBalance,
      paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
      paymentMethod,
      paymentStatus,
      notes: notes || '',
      recordedBy: req.user._id,
    });

    res.status(201).json(payment);
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to record payment' });
  }
});

// DELETE /api/payments/:id
router.delete('/:id', protect, authorize('super_admin', 'manager'), async (req, res) => {
  try {
    const payment = await Payment.findByIdAndDelete(req.params.id);
    if (!payment) {
      return res.status(404).json({ message: 'Payment record not found.' });
    }
    res.json({ message: 'Payment record deleted.' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete payment', error: err.message });
  }
});

export default router;
