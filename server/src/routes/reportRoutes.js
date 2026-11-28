import express from 'express';
import { protect } from '../middleware/auth.js';
import { Member } from '../models/Member.js';
import { Payment } from '../models/Payment.js';
import { Attendance } from '../models/Attendance.js';
import { MembershipRenewal } from '../models/MembershipRenewal.js';
import { formatDateKey, syncExpiredMemberships } from '../utils/dateHelpers.js';

const router = express.Router();

// GET /api/reports?month=YYYY-MM&date=YYYY-MM-DD
router.get('/', protect, async (req, res) => {
  try {
    await syncExpiredMemberships();

    const now = new Date();
    const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthParam = req.query.month || defaultMonth;
    const dateParam = req.query.date || formatDateKey(now);

    const [yearNum, monthNum] = monthParam.split('-').map(Number);
    const monthStart = new Date(yearNum, monthNum - 1, 1);
    const monthEnd = new Date(yearNum, monthNum, 1);

    const [
      allMembers,
      monthlyRegistrations,
      dailyAttendance,
      monthlyPayments,
      pendingMembers,
      renewals,
    ] = await Promise.all([
      Member.find().sort({ createdAt: -1 }),
      Member.find({ joiningDate: { $gte: monthStart, $lt: monthEnd } }).sort({ joiningDate: -1 }),
      Attendance.find({ date: dateParam }).sort({ checkInTime: -1 }),
      Payment.find({ paymentDate: { $gte: monthStart, $lt: monthEnd } }).sort({ paymentDate: -1 }),
      Member.find({
        $or: [{ remainingBalance: { $gt: 0 } }, { paymentStatus: { $in: ['Pending', 'Partial'] } }],
      }).sort({ remainingBalance: -1 }),
      MembershipRenewal.find({ renewalType: { $in: ['Renewal', 'Plan Change'] } })
        .sort({ createdAt: -1 })
        .limit(100),
    ]);

    const activeMembers = allMembers.filter((m) => m.status === 'Active');
    const expiredMembers = allMembers.filter((m) => m.status === 'Expired');
    const inactiveMembers = allMembers.filter((m) => m.status === 'Inactive');

    const totalMonthlyRevenue = monthlyPayments.reduce((s, p) => s + (p.amount || 0), 0);
    const totalPendingBalance = pendingMembers.reduce((s, m) => s + (m.remainingBalance || 0), 0);

    res.json({
      filters: { month: monthParam, date: dateParam },
      summary: {
        totalMembers: allMembers.length,
        activeMembers: activeMembers.length,
        expiredMembers: expiredMembers.length,
        inactiveMembers: inactiveMembers.length,
        monthlyRegistrations: monthlyRegistrations.length,
        dailyAttendance: dailyAttendance.length,
        totalMonthlyRevenue,
        pendingPaymentsCount: pendingMembers.length,
        totalPendingBalance,
        renewalsCount: renewals.length,
      },
      datasets: {
        totalMembers: allMembers,
        activeAndExpired: [...activeMembers, ...expiredMembers],
        monthlyRegistrations,
        dailyAttendance,
        monthlyRevenue: monthlyPayments,
        pendingPayments: pendingMembers,
        membershipRenewals: renewals,
      },
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to generate reports', error: err.message });
  }
});

export default router;
