import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  UserCheck,
  UserX,
  UserPlus,
  CalendarCheck,
  IndianRupee,
  Clock,
  AlertTriangle,
  RefreshCw,
  CreditCard,
  ArrowUpRight,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import MemberAvatar from '../components/MemberAvatar';
import RenewMembershipModal from '../components/RenewMembershipModal';
import { formatCurrency, formatDate, formatTime } from '../utils/exportHelpers';

function ChartTooltip({ active, payload, label, isCurrency }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-zinc-950/95 border border-white/15 rounded-xl px-3.5 py-2.5 shadow-2xl text-xs">
      <p className="font-semibold text-zinc-200 mb-1.5">{label}</p>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-1.5 text-zinc-400">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            {entry.name}
          </span>
          <span className="font-bold text-white">
            {isCurrency ? formatCurrency(entry.value) : entry.value}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const { showToast } = useToast();
  const [dashboard, setDashboard] = useState(null);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [renewMember, setRenewMember] = useState(null);

  const loadDashboard = useCallback(async () => {
    try {
      const [dashRes, plansRes] = await Promise.all([
        api.get('/dashboard'),
        api.get('/plans'),
      ]);
      setDashboard(dashRes.data);
      setPlans(Array.isArray(plansRes.data) ? plansRes.data : []);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load dashboard data', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleOpenRenew = (alert) => {
    const matchedPlan = plans.find((p) => p.name === alert.membershipPlanName);
    setRenewMember({
      ...alert,
      membershipPlan: matchedPlan?._id || undefined,
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-zinc-400">Loading gym analytics...</p>
        </div>
      </div>
    );
  }

  const stats = dashboard?.stats || {};
  const expirationAlerts = dashboard?.expirationAlerts || [];
  const monthlyRevenueChart = dashboard?.monthlyRevenueChart || [];
  const memberGrowthChart = dashboard?.memberGrowthChart || [];
  const recentPayments = dashboard?.recentPayments || [];
  const todayCheckIns = dashboard?.todayCheckIns || [];

  const kpiCards = [
    {
      title: 'Total Registered Members',
      value: stats.totalMembers ?? 0,
      subtitle: 'All-time gym roster',
      icon: Users,
      accent: 'text-zinc-200 bg-white/5 border-white/10',
    },
    {
      title: 'Active Members',
      value: stats.activeMembers ?? 0,
      subtitle: 'Valid memberships',
      icon: UserCheck,
      accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
    },
    {
      title: 'Expired Memberships',
      value: stats.expiredMembers ?? 0,
      subtitle: 'Needs renewal follow-up',
      icon: UserX,
      accent: 'text-red-400 bg-red-500/10 border-red-500/25',
    },
    {
      title: 'New Members This Month',
      value: stats.newMembersThisMonth ?? 0,
      subtitle: 'Joined current month',
      icon: UserPlus,
      accent: 'text-sky-400 bg-sky-500/10 border-sky-500/25',
    },
    {
      title: "Today's Attendance",
      value: stats.todayAttendance ?? 0,
      subtitle: 'Check-ins logged today',
      icon: CalendarCheck,
      accent: 'text-violet-400 bg-violet-500/10 border-violet-500/25',
    },
    {
      title: 'Total Monthly Revenue',
      value: formatCurrency(stats.totalMonthlyRevenue ?? 0),
      subtitle: 'Collected this month',
      icon: IndianRupee,
      accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
    },
    {
      title: 'Pending Payments',
      value: formatCurrency(stats.pendingPaymentsAmount ?? 0),
      subtitle: `${stats.pendingPaymentsCount ?? 0} members`,
      icon: Clock,
      accent: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Header & Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Operations Dashboard
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Real-time overview of memberships, attendance, revenue, and renewal alerts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/members?add=1" className="btn-primary">
            <UserPlus className="w-4 h-4" />
            Add Member
          </Link>
          <Link to="/attendance" className="btn-secondary">
            <CalendarCheck className="w-4 h-4 text-red-400" />
            Mark Attendance
          </Link>
          <Link to="/payments" className="btn-secondary">
            <CreditCard className="w-4 h-4 text-emerald-400" />
            Record Payment
          </Link>
        </div>
      </div>

      {/* 7 KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="gym-card rounded-2xl p-5 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  {card.title}
                </span>
                <div className={`p-2 rounded-xl border shrink-0 ${card.accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3">
                <p className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  {card.value}
                </p>
                <p className="text-xs text-zinc-500 mt-1">{card.subtitle}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Revenue AreaChart */}
        <div className="gym-card rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <IndianRupee className="w-4 h-4 text-red-500" />
                Monthly Revenue
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">Last 6 months collected fees</p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-red-500/10 text-red-400 border border-red-500/25">
              6M Trend
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyRevenueChart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="revenueCrimson" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="month"
                  stroke="#71717a"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#71717a"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => (v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`)}
                />
                <Tooltip content={<ChartTooltip isCurrency />} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="#ef4444"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#revenueCrimson)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Member Growth BarChart */}
        <div className="gym-card rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-red-500" />
                Member Growth
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">New sign-ups vs. cumulative total</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-zinc-400">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-red-500" />
                New
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-zinc-500" />
                Total
              </span>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={memberGrowthChart} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="month"
                  stroke="#71717a"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#71717a"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <Tooltip content={<ChartTooltip />} />
                <Bar
                  dataKey="newMembers"
                  name="New Members"
                  fill="#ef4444"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="totalMembers"
                  name="Total Members"
                  fill="#52525b"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Membership Expiration Alerts Panel */}
      <div className="gym-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <AlertTriangle className="w-4.5 h-4.5 text-amber-400" />
              Membership Expiration Alerts
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Members expiring within 14 days or recently expired (last 30 days)
            </p>
          </div>
          <Link
            to="/memberships"
            className="inline-flex items-center gap-1 text-xs font-semibold text-red-400 hover:text-red-300"
          >
            View All Expirations
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {expirationAlerts.length === 0 ? (
          <div className="py-10 text-center text-sm text-zinc-500 border border-dashed border-white/10 rounded-xl">
            No upcoming or recent membership expirations right now.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  <th className="py-3 pr-4">Member</th>
                  <th className="py-3 px-4">Plan</th>
                  <th className="py-3 px-4">Expiry Date</th>
                  <th className="py-3 px-4">Timeline</th>
                  <th className="py-3 pl-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                {expirationAlerts.map((alert) => {
                  const isOverdue = alert.daysRemaining < 0;
                  const isToday = alert.daysRemaining === 0;
                  const badgeStatus = isOverdue ? 'overdue' : 'expiring soon';
                  const badgeLabel = isOverdue
                    ? `${Math.abs(alert.daysRemaining)}d overdue`
                    : isToday
                    ? 'Expires today'
                    : `${alert.daysRemaining}d left`;

                  return (
                    <tr key={alert._id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-3">
                          <MemberAvatar name={alert.fullName} size="sm" />
                          <div>
                            <p className="font-semibold text-white">{alert.fullName}</p>
                            <p className="text-xs text-zinc-500">
                              {alert.memberId} • {alert.mobileNumber}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-zinc-300">
                        {alert.membershipPlanName || 'Standard'}
                      </td>
                      <td className="py-3 px-4 text-zinc-300 whitespace-nowrap">
                        {formatDate(alert.membershipExpiryDate)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={badgeStatus} label={badgeLabel} />
                      </td>
                      <td className="py-3 pl-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleOpenRenew(alert)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-600/15 hover:bg-red-600 text-red-400 hover:text-white border border-red-500/30 transition-all cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Renew
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bottom Summary Cards: Recent Payments & Today's Check-ins */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Payments */}
        <div className="gym-card rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-emerald-400" />
                Recent Payments
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">Latest recorded member transactions</p>
            </div>
            <Link
              to="/payments"
              className="inline-flex items-center gap-1 text-xs font-semibold text-red-400 hover:text-red-300"
            >
              All Payments
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentPayments.length === 0 ? (
            <div className="py-8 text-center text-sm text-zinc-500 border border-dashed border-white/10 rounded-xl">
              No payments recorded yet.
            </div>
          ) : (
            <div className="space-y-3">
              {recentPayments.map((payment) => (
                <div
                  key={payment._id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-zinc-900/60 border border-white/[0.06]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <MemberAvatar name={payment.memberName} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {payment.memberName}
                      </p>
                      <p className="text-xs text-zinc-500 truncate">
                        {payment.receiptNumber} • {payment.paymentMethod} •{' '}
                        {formatDate(payment.paymentDate)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-white">
                      {formatCurrency(payment.amount)}
                    </p>
                    <div className="mt-1">
                      <StatusBadge status={payment.paymentStatus} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Today's Check-ins */}
        <div className="gym-card rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-violet-400" />
                Today&apos;s Check-ins
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">Live floor attendance activity</p>
            </div>
            <Link
              to="/attendance"
              className="inline-flex items-center gap-1 text-xs font-semibold text-red-400 hover:text-red-300"
            >
              Attendance Log
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {todayCheckIns.length === 0 ? (
            <div className="py-8 text-center text-sm text-zinc-500 border border-dashed border-white/10 rounded-xl">
              No member check-ins logged today.
            </div>
          ) : (
            <div className="space-y-3">
              {todayCheckIns.map((entry) => (
                <div
                  key={entry._id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-zinc-900/60 border border-white/[0.06]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <MemberAvatar name={entry.memberName} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {entry.memberName}
                      </p>
                      <p className="text-xs text-zinc-500 truncate">
                        {entry.memberId} • In at {formatTime(entry.checkInTime)}
                        {entry.checkOutTime ? ` • Out at ${formatTime(entry.checkOutTime)}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0">
                    <StatusBadge status={entry.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Renew Membership Modal */}
      <RenewMembershipModal
        isOpen={Boolean(renewMember)}
        onClose={() => setRenewMember(null)}
        member={renewMember}
        plans={plans}
        onSuccess={loadDashboard}
      />
    </div>
  );
}
