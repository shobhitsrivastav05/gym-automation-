import express from 'express';
import { protect } from '../middleware/auth.js';
import { Member } from '../models/Member.js';
import { Payment } from '../models/Payment.js';
import { Attendance } from '../models/Attendance.js';
import { Trainer } from '../models/Trainer.js';
import { formatDateKey, startOfToday, syncExpiredMemberships } from '../utils/dateHelpers.js';

const router = express.Router();

router.get('/', protect, async (req, res) => {
  try {
    await syncExpiredMemberships();

    const now = new Date();
    const todayStart = startOfToday();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const todayKey = formatDateKey(now);

    const in14Days = new Date(todayStart);
    in14Days.setDate(in14Days.getDate() + 14);
    const past30Days = new Date(todayStart);
    past30Days.setDate(past30Days.getDate() - 30);

    const [
      totalMembers,
      activeMembers,
      expiredMembers,
      inactiveMembers,
      newMembersThisMonth,
      todayAttendance,
      totalTrainers,
      monthlyPayments,
      pendingMembers,
      expiringMembers,
      recentPayments,
      todayCheckIns,
      allMembersForGrowth,
      allPaymentsForChart,
    ] = await Promise.all([
      Member.countDocuments(),
      Member.countDocuments({ status: 'Active' }),
      Member.countDocuments({ status: 'Expired' }),
      Member.countDocuments({ status: 'Inactive' }),
      Member.countDocuments({ joiningDate: { $gte: monthStart, $lt: nextMonthStart } }),
      Attendance.countDocuments({ date: todayKey }),
      Trainer.countDocuments(),
      Payment.find({ paymentDate: { $gte: monthStart, $lt: nextMonthStart } }),
      Member.find({ remainingBalance: { $gt: 0 } }).select('memberId fullName remainingBalance paymentStatus'),
      Member.find({
        $or: [
          { status: 'Active', membershipExpiryDate: { $lte: in14Days } },
          { status: 'Expired', membershipExpiryDate: { $gte: past30Days } },
        ],
      })
        .sort({ membershipExpiryDate: 1 })
        .limit(12),
      Payment.find().sort({ paymentDate: -1, createdAt: -1 }).limit(6),
      Attendance.find({ date: todayKey }).sort({ checkInTime: -1 }).limit(6),
      Member.find().select('joiningDate'),
      Payment.find().select('paymentDate amount'),
    ]);

    const totalMonthlyRevenue = monthlyPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
    const pendingPaymentsAmount = pendingMembers.reduce((sum, m) => sum + (m.remainingBalance || 0), 0);
    const pendingPaymentsCount = pendingMembers.length;

    const expirationAlerts = expiringMembers.map((m) => {
      const diffMs = new Date(m.membershipExpiryDate).setHours(0, 0, 0, 0) - todayStart.getTime();
      const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
      return {
        _id: m._id,
        memberId: m.memberId,
        fullName: m.fullName,
        mobileNumber: m.mobileNumber,
        membershipPlanName: m.membershipPlanName,
        membershipExpiryDate: m.membershipExpiryDate,
        status: m.status,
        daysRemaining,
      };
    });

    // Build last 6 months charts
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyRevenueChart = [];
    const memberGrowthChart = [];

    for (let i = 5; i >= 0; i--) {
      const target = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const start = new Date(target.getFullYear(), target.getMonth(), 1);
      const end = new Date(target.getFullYear(), target.getMonth() + 1, 1);
      const label = `${monthNames[target.getMonth()]} ${String(target.getFullYear()).slice(-2)}`;

      const monthRev = allPaymentsForChart
        .filter((p) => p.paymentDate >= start && p.paymentDate < end)
        .reduce((acc, p) => acc + (p.amount || 0), 0);

      const newJoined = allMembersForGrowth.filter(
        (m) => m.joiningDate >= start && m.joiningDate < end
      ).length;

      const cumulativeMembers = allMembersForGrowth.filter((m) => m.joiningDate < end).length;

      monthlyRevenueChart.push({
        month: label,
        revenue: monthRev,
      });

      memberGrowthChart.push({
        month: label,
        newMembers: newJoined,
        totalMembers: cumulativeMembers,
      });
    }

    res.json({
      stats: {
        totalMembers,
        activeMembers,
        expiredMembers,
        inactiveMembers,
        newMembersThisMonth,
        todayAttendance,
        totalMonthlyRevenue,
        pendingPaymentsAmount,
        pendingPaymentsCount,
        totalTrainers,
        expiringSoonCount: expirationAlerts.filter((a) => a.daysRemaining >= 0).length,
      },
      expirationAlerts,
      monthlyRevenueChart,
      memberGrowthChart,
      recentPayments,
      todayCheckIns,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load dashboard data', error: err.message });
  }
});

export default router;
