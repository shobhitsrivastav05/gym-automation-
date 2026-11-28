import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Calendar,
  CalendarCheck,
  Clock,
  LogIn,
  LogOut,
  Search,
  Users,
} from 'lucide-react';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import MemberAvatar from '../components/MemberAvatar';
import { formatDate, formatTime } from '../utils/exportHelpers';

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getCurrentMonthString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function formatDuration(minutes, status) {
  if (minutes && minutes > 0) {
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
  }
  return status === 'Present' ? 'In Session' : '—';
}

export default function AttendancePage() {
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('daily');

  // Daily tab state
  const [dateFilter, setDateFilter] = useState(getTodayDateString);
  const [dailySearch, setDailySearch] = useState('');
  const [dailyData, setDailyData] = useState({
    date: getTodayDateString(),
    count: 0,
    currentlyInside: 0,
    records: [],
  });
  const [dailyLoading, setDailyLoading] = useState(true);

  // Quick Check-In state
  const [members, setMembers] = useState([]);
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [checkInNotes, setCheckInNotes] = useState('');
  const [checkingIn, setCheckingIn] = useState(false);
  const [checkingOutId, setCheckingOutId] = useState(null);

  // Monthly tab state
  const [monthFilter, setMonthFilter] = useState(getCurrentMonthString);
  const [monthlySearch, setMonthlySearch] = useState('');
  const [monthlyData, setMonthlyData] = useState({
    month: getCurrentMonthString(),
    totalVisits: 0,
    uniqueMembers: 0,
    memberSummary: [],
    logs: [],
  });
  const [monthlyLoading, setMonthlyLoading] = useState(false);

  const fetchMembers = useCallback(async () => {
    try {
      const res = await api.get('/members');
      setMembers(Array.isArray(res.data) ? res.data : []);
    } catch {
      // Handled silently if daily load succeeds
    }
  }, []);

  const fetchDailyAttendance = useCallback(async () => {
    try {
      setDailyLoading(true);
      const res = await api.get('/attendance', {
        params: { date: dateFilter, search: dailySearch },
      });
      setDailyData(res.data);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load daily attendance', 'error');
    } finally {
      setDailyLoading(false);
    }
  }, [dateFilter, dailySearch, showToast]);

  const fetchMonthlyAttendance = useCallback(async () => {
    try {
      setMonthlyLoading(true);
      const res = await api.get('/attendance/monthly', {
        params: { month: monthFilter, search: monthlySearch },
      });
      setMonthlyData(res.data);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load monthly attendance', 'error');
    } finally {
      setMonthlyLoading(false);
    }
  }, [monthFilter, monthlySearch, showToast]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (activeTab === 'daily') {
        fetchDailyAttendance();
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [activeTab, fetchDailyAttendance]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (activeTab === 'monthly') {
        fetchMonthlyAttendance();
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [activeTab, fetchMonthlyAttendance]);

  const handleCheckIn = async (e) => {
    e.preventDefault();
    if (!selectedMemberId) {
      showToast('Please select a member to check in', 'error');
      return;
    }

    try {
      setCheckingIn(true);
      const res = await api.post('/attendance/check-in', {
        memberId: selectedMemberId,
        notes: checkInNotes,
      });
      showToast(`${res.data.memberName} checked in!`);
      setSelectedMemberId('');
      setCheckInNotes('');
      setDateFilter(getTodayDateString());
      fetchDailyAttendance();
    } catch (err) {
      showToast(err.response?.data?.message || 'Check-in failed', 'error');
    } finally {
      setCheckingIn(false);
    }
  };

  const handleCheckOut = async (record) => {
    try {
      setCheckingOutId(record._id);
      await api.patch(`/attendance/${record._id}/check-out`);
      showToast(`${record.memberName} checked out`);
      fetchDailyAttendance();
    } catch (err) {
      showToast(err.response?.data?.message || 'Check-out failed', 'error');
    } finally {
      setCheckingOutId(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header + Tabs */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
            <CalendarCheck className="w-6 h-6 text-red-500" />
            Attendance Management
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Monitor live gym floor check-ins, check-outs, and monthly member attendance logs.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-zinc-900 border border-white/10 self-start">
          <button
            type="button"
            onClick={() => setActiveTab('daily')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'daily'
                ? 'bg-red-600 text-white shadow-lg shadow-red-600/25'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Daily Attendance
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('monthly')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'monthly'
                ? 'bg-red-600 text-white shadow-lg shadow-red-600/25'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Monthly Attendance Reports
          </button>
        </div>
      </div>

      {activeTab === 'daily' ? (
        <div className="space-y-6">
          {/* Daily Stats & Quick Check-In */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-3 gym-card rounded-2xl p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Total Check-Ins
                </span>
                <div className="w-9 h-9 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center">
                  <Users className="w-4 h-4 text-red-400" />
                </div>
              </div>
              <p className="text-3xl font-extrabold text-white mt-3">{dailyData.count}</p>
              <p className="text-xs text-zinc-500 mt-1">For {formatDate(dateFilter)}</p>
            </div>

            <div className="lg:col-span-3 gym-card rounded-2xl p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Currently Inside
                </span>
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
                  <Activity className="w-4 h-4 text-amber-400" />
                </div>
              </div>
              <p className="text-3xl font-extrabold text-amber-400 mt-3">
                {dailyData.currentlyInside}
              </p>
              <p className="text-xs text-zinc-500 mt-1">Active floor sessions</p>
            </div>

            {/* Quick Check-In Bar */}
            <form
              onSubmit={handleCheckIn}
              className="lg:col-span-6 gym-card rounded-2xl p-5 flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                  <LogIn className="w-4 h-4 text-emerald-400" />
                  Quick Check-In
                </span>
                <span className="text-[11px] text-zinc-500">Logs arrival for today</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <select
                  value={selectedMemberId}
                  onChange={(e) => setSelectedMemberId(e.target.value)}
                  className="gym-input sm:col-span-6"
                  required
                >
                  <option value="">Select member...</option>
                  {members.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.fullName} ({m.memberId}) — {m.status}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={checkInNotes}
                  onChange={(e) => setCheckInNotes(e.target.value)}
                  placeholder="Optional note..."
                  className="gym-input sm:col-span-3"
                />
                <button
                  type="submit"
                  disabled={checkingIn}
                  className="btn-primary sm:col-span-3 w-full"
                >
                  <LogIn className="w-4 h-4" />
                  {checkingIn ? 'Saving...' : 'Check In'}
                </button>
              </div>
            </form>
          </div>

          {/* Daily Filters */}
          <div className="gym-card rounded-2xl p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={dailySearch}
                  onChange={(e) => setDailySearch(e.target.value)}
                  placeholder="Search by member name or ID..."
                  className="gym-input pl-10"
                />
              </div>
              <div className="relative">
                <Calendar className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="gym-input pl-10"
                />
              </div>
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => setDateFilter(getTodayDateString())}
                  className="btn-secondary text-xs"
                >
                  Jump to Today
                </button>
              </div>
            </div>
          </div>

          {/* Daily Attendance Table */}
          <div className="gym-card rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <h2 className="text-base font-bold text-white">
                Daily Log — {formatDate(dateFilter)}
              </h2>
              <span className="text-xs text-zinc-400">
                {dailyData.records.length} entry{dailyData.records.length === 1 ? '' : 's'}
              </span>
            </div>

            {dailyLoading ? (
              <div className="p-12 flex items-center justify-center">
                <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : dailyData.records.length === 0 ? (
              <div className="p-12 text-center">
                <CalendarCheck className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
                <p className="text-sm font-semibold text-zinc-300">
                  No attendance records for this date
                </p>
                <p className="text-xs text-zinc-500 mt-1">
                  Use Quick Check-In above to record a member arrival.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 bg-zinc-950/50 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      <th className="py-3.5 px-4">Member</th>
                      <th className="py-3.5 px-4">Check-In Time</th>
                      <th className="py-3.5 px-4">Check-Out Time</th>
                      <th className="py-3.5 px-4">Duration</th>
                      <th className="py-3.5 px-4">Total Attendance</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-sm">
                    {dailyData.records.map((rec) => (
                      <tr key={rec._id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <MemberAvatar
                              name={rec.memberName}
                              photo={rec.member?.profilePhoto}
                              size="sm"
                            />
                            <div>
                              <p className="font-semibold text-white leading-tight">
                                {rec.memberName}
                              </p>
                              <p className="text-xs font-mono text-zinc-400">{rec.memberId}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-zinc-200 whitespace-nowrap">
                          {formatTime(rec.checkInTime)}
                        </td>
                        <td className="py-3.5 px-4 text-zinc-400 whitespace-nowrap">
                          {rec.checkOutTime ? formatTime(rec.checkOutTime) : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-zinc-300 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-zinc-500" />
                            {formatDuration(rec.durationMinutes, rec.status)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-zinc-800 text-zinc-200 border border-white/10">
                            {rec.totalAttendance || 1} visits
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <StatusBadge status={rec.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {rec.status === 'Present' ? (
                            <button
                              type="button"
                              disabled={checkingOutId === rec._id}
                              onClick={() => handleCheckOut(rec)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <LogOut className="w-3.5 h-3.5" />
                              {checkingOutId === rec._id ? 'Updating...' : 'Check Out'}
                            </button>
                          ) : (
                            <span className="text-xs text-zinc-500">Completed</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Monthly Filters & Summary */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="gym-card rounded-2xl p-4 md:col-span-2 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={monthlySearch}
                  onChange={(e) => setMonthlySearch(e.target.value)}
                  placeholder="Search member name or ID..."
                  className="gym-input pl-10"
                />
              </div>
              <div className="relative sm:w-48">
                <Calendar className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="month"
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="gym-input pl-10"
                />
              </div>
            </div>

            <div className="gym-card rounded-2xl p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Monthly Visits
                </p>
                <p className="text-2xl font-extrabold text-white mt-1">
                  {monthlyData.totalVisits}
                </p>
              </div>
              <CalendarCheck className="w-7 h-7 text-red-500/80" />
            </div>

            <div className="gym-card rounded-2xl p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Active Attendees
                </p>
                <p className="text-2xl font-extrabold text-emerald-400 mt-1">
                  {monthlyData.uniqueMembers}
                </p>
              </div>
              <Users className="w-7 h-7 text-emerald-500/80" />
            </div>
          </div>

          {monthlyLoading ? (
            <div className="gym-card rounded-2xl p-12 flex items-center justify-center">
              <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <>
              {/* Per-Member Monthly Summary */}
              <div className="gym-card rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
                  <h2 className="text-base font-bold text-white">Per-Member Monthly Summary</h2>
                  <span className="text-xs text-zinc-400">{monthlyData.month}</span>
                </div>
                {monthlyData.memberSummary.length === 0 ? (
                  <div className="p-10 text-center text-sm text-zinc-400">
                    No monthly attendance summary found for {monthlyData.month}.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 bg-zinc-950/50 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                          <th className="py-3.5 px-4">Member ID</th>
                          <th className="py-3.5 px-4">Name</th>
                          <th className="py-3.5 px-4">Visits This Month</th>
                          <th className="py-3.5 px-4">Total Time</th>
                          <th className="py-3.5 px-4">All-Time Attendance</th>
                          <th className="py-3.5 px-4">Last Visit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06] text-sm">
                        {monthlyData.memberSummary.map((item) => (
                          <tr key={item._id} className="hover:bg-white/[0.02] transition-colors">
                            <td className="py-3.5 px-4 font-mono text-xs font-semibold text-zinc-300">
                              {item.memberId}
                            </td>
                            <td className="py-3.5 px-4 font-semibold text-white">
                              {item.memberName}
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-500/15 text-red-400 border border-red-500/30">
                                {item.monthlyCount} visits
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-zinc-300">
                              {formatDuration(item.totalMinutes, 'Checked Out')}
                            </td>
                            <td className="py-3.5 px-4 text-zinc-200 font-semibold">
                              {item.totalAttendance} total
                            </td>
                            <td className="py-3.5 px-4 text-zinc-400 whitespace-nowrap">
                              {formatDate(item.lastVisit)} • {formatTime(item.lastVisit)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Daily Log Breakdown */}
              <div className="gym-card rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
                  <h2 className="text-base font-bold text-white">Daily Log Breakdown</h2>
                  <span className="text-xs text-zinc-400">{monthlyData.logs.length} logs</span>
                </div>
                {monthlyData.logs.length === 0 ? (
                  <div className="p-10 text-center text-sm text-zinc-400">
                    No individual logs recorded for this month.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 bg-zinc-950/50 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                          <th className="py-3.5 px-4">Date</th>
                          <th className="py-3.5 px-4">Member ID</th>
                          <th className="py-3.5 px-4">Name</th>
                          <th className="py-3.5 px-4">Check-In</th>
                          <th className="py-3.5 px-4">Check-Out</th>
                          <th className="py-3.5 px-4">Duration</th>
                          <th className="py-3.5 px-4">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06] text-sm">
                        {monthlyData.logs.map((log) => (
                          <tr key={log._id} className="hover:bg-white/[0.02] transition-colors">
                            <td className="py-3.5 px-4 text-zinc-200 whitespace-nowrap">
                              {formatDate(log.date)}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs text-zinc-400">
                              {log.memberId}
                            </td>
                            <td className="py-3.5 px-4 font-semibold text-white">
                              {log.memberName}
                            </td>
                            <td className="py-3.5 px-4 text-zinc-300 whitespace-nowrap">
                              {formatTime(log.checkInTime)}
                            </td>
                            <td className="py-3.5 px-4 text-zinc-400 whitespace-nowrap">
                              {log.checkOutTime ? formatTime(log.checkOutTime) : '—'}
                            </td>
                            <td className="py-3.5 px-4 text-zinc-300 whitespace-nowrap">
                              {formatDuration(log.durationMinutes, log.status)}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <StatusBadge status={log.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
