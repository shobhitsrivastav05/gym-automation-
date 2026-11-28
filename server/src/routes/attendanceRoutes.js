import express from 'express';
import { protect } from '../middleware/auth.js';
import { Attendance } from '../models/Attendance.js';
import { Member } from '../models/Member.js';
import { formatDateKey } from '../utils/dateHelpers.js';

const router = express.Router();

// GET /api/attendance?date=YYYY-MM-DD&search=
router.get('/', protect, async (req, res) => {
  try {
    const dateKey = req.query.date || formatDateKey(new Date());
    const search = (req.query.search || '').trim();

    const query = { date: dateKey };
    if (search) {
      const regex = new RegExp(search, 'i');
      query.$or = [{ memberName: regex }, { memberId: regex }];
    }

    const [records, totalsAgg] = await Promise.all([
      Attendance.find(query)
        .populate('member', 'profilePhoto mobileNumber membershipPlanName status')
        .sort({ checkInTime: -1 }),
      Attendance.aggregate([
        { $group: { _id: '$member', totalAttendance: { $sum: 1 } } },
      ]),
    ]);

    const totalMap = Object.fromEntries(totalsAgg.map((t) => [String(t._id), t.totalAttendance]));

    const enriched = records.map((r) => ({
      ...r.toObject(),
      totalAttendance: totalMap[String(r.member?._id || r.member)] || 1,
    }));

    res.json({
      date: dateKey,
      count: enriched.length,
      currentlyInside: enriched.filter((r) => r.status === 'Present').length,
      records: enriched,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load daily attendance', error: err.message });
  }
});

// GET /api/attendance/monthly?month=YYYY-MM&search=
router.get('/monthly', protect, async (req, res) => {
  try {
    const now = new Date();
    const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const month = req.query.month || defaultMonth;
    const search = (req.query.search || '').trim();

    const query = { date: { $regex: `^${month}` } };
    if (search) {
      const regex = new RegExp(search, 'i');
      query.$or = [{ memberName: regex }, { memberId: regex }];
    }

    const [monthlyLogs, monthlyByMember, allTimeByMember] = await Promise.all([
      Attendance.find(query).sort({ date: -1, checkInTime: -1 }),
      Attendance.aggregate([
        { $match: query },
        {
          $group: {
            _id: '$member',
            memberId: { $first: '$memberId' },
            memberName: { $first: '$memberName' },
            monthlyCount: { $sum: 1 },
            totalMinutes: { $sum: '$durationMinutes' },
            lastVisit: { $max: '$checkInTime' },
          },
        },
        { $sort: { monthlyCount: -1 } },
      ]),
      Attendance.aggregate([
        { $group: { _id: '$member', totalAttendance: { $sum: 1 } } },
      ]),
    ]);

    const allTimeMap = Object.fromEntries(allTimeByMember.map((x) => [String(x._id), x.totalAttendance]));

    const memberSummary = monthlyByMember.map((m) => ({
      ...m,
      totalAttendance: allTimeMap[String(m._id)] || m.monthlyCount,
    }));

    res.json({
      month,
      totalVisits: monthlyLogs.length,
      uniqueMembers: memberSummary.length,
      memberSummary,
      logs: monthlyLogs,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load monthly attendance report', error: err.message });
  }
});

// POST /api/attendance/check-in
router.post('/check-in', protect, async (req, res) => {
  try {
    const { memberId: memberMongoId, notes = '' } = req.body;
    if (!memberMongoId) {
      return res.status(400).json({ message: 'Please select a member to check in.' });
    }

    const member = await Member.findById(memberMongoId);
    if (!member) {
      return res.status(404).json({ message: 'Member not found.' });
    }

    const dateKey = formatDateKey(new Date());
    const activeSession = await Attendance.findOne({
      member: member._id,
      date: dateKey,
      status: 'Present',
    });

    if (activeSession) {
      return res.status(409).json({
        message: `${member.fullName} is already checked in today (since ${new Date(
          activeSession.checkInTime
        ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}).`,
      });
    }

    const record = await Attendance.create({
      member: member._id,
      memberId: member.memberId,
      memberName: member.fullName,
      date: dateKey,
      checkInTime: new Date(),
      status: 'Present',
      notes,
    });

    const totalAttendance = await Attendance.countDocuments({ member: member._id });

    res.status(201).json({
      ...record.toObject(),
      totalAttendance,
    });
  } catch (err) {
    res.status(400).json({ message: err.message || 'Check-in failed' });
  }
});

// PATCH /api/attendance/:id/check-out
router.patch('/:id/check-out', protect, async (req, res) => {
  try {
    const record = await Attendance.findById(req.params.id);
    if (!record) {
      return res.status(404).json({ message: 'Attendance record not found.' });
    }

    if (record.status === 'Checked Out') {
      return res.status(400).json({ message: 'Member is already checked out.' });
    }

    const now = new Date();
    const diffMins = Math.max(1, Math.round((now - new Date(record.checkInTime)) / (1000 * 60)));

    record.checkOutTime = now;
    record.durationMinutes = diffMins;
    record.status = 'Checked Out';
    await record.save();

    res.json(record);
  } catch (err) {
    res.status(500).json({ message: 'Check-out failed', error: err.message });
  }
});

export default router;
