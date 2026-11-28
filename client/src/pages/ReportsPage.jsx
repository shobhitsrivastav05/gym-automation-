import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CalendarCheck,
  FileBarChart2,
  FileSpreadsheet,
  FileText,
  IndianRupee,
  RefreshCw,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import {
  exportTableToPDF,
  exportToExcel,
  formatCurrency,
  formatDate,
  formatTime,
} from '../utils/exportHelpers';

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

const REPORT_TABS = [
  { key: 'totalMembers', label: 'Total Members', icon: Users },
  { key: 'activeAndExpired', label: 'Active & Expired Members', icon: UserCheck },
  { key: 'monthlyRegistrations', label: 'Monthly New Registrations', icon: UserPlus },
  { key: 'dailyAttendance', label: 'Daily Attendance', icon: CalendarCheck },
  { key: 'monthlyRevenue', label: 'Monthly Revenue', icon: IndianRupee },
  { key: 'pendingPayments', label: 'Pending Payments', icon: AlertCircle },
  { key: 'membershipRenewals', label: 'Membership Renewals', icon: RefreshCw },
];

export default function ReportsPage() {
  const { showToast } = useToast();

  const [monthFilter, setMonthFilter] = useState(getCurrentMonthString);
  const [dateFilter, setDateFilter] = useState(getTodayDateString);
  const [activeTab, setActiveTab] = useState('totalMembers');
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState({
    filters: { month: getCurrentMonthString(), date: getTodayDateString() },
    summary: {
      totalMembers: 0,
      activeMembers: 0,
      expiredMembers: 0,
      inactiveMembers: 0,
      monthlyRegistrations: 0,
      dailyAttendance: 0,
      totalMonthlyRevenue: 0,
      pendingPaymentsCount: 0,
      totalPendingBalance: 0,
      renewalsCount: 0,
    },
    datasets: {
      totalMembers: [],
      activeAndExpired: [],
      monthlyRegistrations: [],
      dailyAttendance: [],
      monthlyRevenue: [],
      pendingPayments: [],
      membershipRenewals: [],
    },
  });

  const fetchReports = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/reports', {
        params: { month: monthFilter, date: dateFilter },
      });
      setReport(res.data);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load reports', 'error');
    } finally {
      setLoading(false);
    }
  }, [monthFilter, dateFilter, showToast]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const activeReportConfig = useMemo(() => {
    const ds = report.datasets || {};
    const monthLabel = report.filters?.month || monthFilter;
    const dateLabel = report.filters?.date || dateFilter;

    switch (activeTab) {
      case 'totalMembers': {
        const list = ds.totalMembers || [];
        return {
          title: 'Total Members Report',
          subtitle: `All registered gym members (${list.length} total)`,
          filename: `ironpulse-total-members-${dateLabel}`,
          sheetName: 'Total Members',
          columns: ['Member ID', 'Full Name', 'Mobile', 'Plan', 'Joining Date', 'Expiry Date', 'Status'],
          rows: list.map((m) => [
            m.memberId,
            m.fullName,
            m.mobileNumber,
            m.membershipPlanName,
            formatDate(m.joiningDate),
            formatDate(m.membershipExpiryDate),
            m.status,
          ]),
          excelRows: list.map((m) => ({
            'Member ID': m.memberId,
            'Full Name': m.fullName,
            Mobile: m.mobileNumber,
            Email: m.email || '',
            Plan: m.membershipPlanName,
            'Joining Date': formatDate(m.joiningDate),
            'Expiry Date': formatDate(m.membershipExpiryDate),
            Status: m.status,
            'Payment Status': m.paymentStatus,
          })),
          items: list,
        };
      }
      case 'activeAndExpired': {
        const list = ds.activeAndExpired || [];
        return {
          title: 'Active & Expired Members Report',
          subtitle: `Active (${report.summary.activeMembers}) & Expired (${report.summary.expiredMembers}) memberships`,
          filename: `ironpulse-active-expired-${dateLabel}`,
          sheetName: 'Active & Expired',
          columns: ['Member ID', 'Full Name', 'Mobile', 'Plan', 'Start Date', 'Expiry Date', 'Status'],
          rows: list.map((m) => [
            m.memberId,
            m.fullName,
            m.mobileNumber,
            m.membershipPlanName,
            formatDate(m.membershipStartDate),
            formatDate(m.membershipExpiryDate),
            m.status,
          ]),
          excelRows: list.map((m) => ({
            'Member ID': m.memberId,
            'Full Name': m.fullName,
            Mobile: m.mobileNumber,
            Plan: m.membershipPlanName,
            'Start Date': formatDate(m.membershipStartDate),
            'Expiry Date': formatDate(m.membershipExpiryDate),
            Status: m.status,
          })),
          items: list,
        };
      }
      case 'monthlyRegistrations': {
        const list = ds.monthlyRegistrations || [];
        return {
          title: 'Monthly New Registrations Report',
          subtitle: `New member sign-ups for ${monthLabel} (${list.length} members)`,
          filename: `ironpulse-registrations-${monthLabel}`,
          sheetName: 'Monthly Registrations',
          columns: ['Member ID', 'Full Name', 'Mobile', 'Plan', 'Joining Date', 'Fee Paid', 'Status'],
          rows: list.map((m) => [
            m.memberId,
            m.fullName,
            m.mobileNumber,
            m.membershipPlanName,
            formatDate(m.joiningDate),
            `INR ${Number(m.amountPaid || 0).toLocaleString('en-IN')}`,
            m.status,
          ]),
          excelRows: list.map((m) => ({
            'Member ID': m.memberId,
            'Full Name': m.fullName,
            Mobile: m.mobileNumber,
            Plan: m.membershipPlanName,
            'Joining Date': formatDate(m.joiningDate),
            'Total Fee': m.planTotalFee || 0,
            'Amount Paid': m.amountPaid || 0,
            Status: m.status,
          })),
          items: list,
        };
      }
      case 'dailyAttendance': {
        const list = ds.dailyAttendance || [];
        return {
          title: 'Daily Attendance Report',
          subtitle: `Check-in & check-out logs for ${formatDate(dateLabel)} (${list.length} visits)`,
          filename: `ironpulse-attendance-${dateLabel}`,
          sheetName: 'Daily Attendance',
          columns: ['Member ID', 'Member Name', 'Date', 'Check-In', 'Check-Out', 'Duration', 'Status'],
          rows: list.map((a) => [
            a.memberId,
            a.memberName,
            a.date,
            formatTime(a.checkInTime),
            a.checkOutTime ? formatTime(a.checkOutTime) : '—',
            a.durationMinutes ? `${a.durationMinutes} min` : '—',
            a.status,
          ]),
          excelRows: list.map((a) => ({
            'Member ID': a.memberId,
            'Member Name': a.memberName,
            Date: a.date,
            'Check-In Time': formatTime(a.checkInTime),
            'Check-Out Time': a.checkOutTime ? formatTime(a.checkOutTime) : '—',
            'Duration (mins)': a.durationMinutes || 0,
            Status: a.status,
          })),
          items: list,
        };
      }
      case 'monthlyRevenue': {
        const list = ds.monthlyRevenue || [];
        return {
          title: 'Monthly Revenue Report',
          subtitle: `Payments collected in ${monthLabel} • Total: INR ${Number(
            report.summary.totalMonthlyRevenue || 0
          ).toLocaleString('en-IN')}`,
          filename: `ironpulse-revenue-${monthLabel}`,
          sheetName: 'Monthly Revenue',
          columns: ['Receipt #', 'Member ID', 'Member Name', 'Plan', 'Amount Paid', 'Date', 'Method', 'Status'],
          rows: list.map((p) => [
            p.receiptNumber,
            p.memberId,
            p.memberName,
            p.planName || '—',
            `INR ${Number(p.amount || 0).toLocaleString('en-IN')}`,
            formatDate(p.paymentDate),
            p.paymentMethod,
            p.paymentStatus,
          ]),
          excelRows: list.map((p) => ({
            'Receipt #': p.receiptNumber,
            'Member ID': p.memberId,
            'Member Name': p.memberName,
            Plan: p.planName || '',
            'Total Fee': p.totalFee || 0,
            'Amount Paid': p.amount || 0,
            'Remaining Balance': p.remainingBalance || 0,
            'Payment Date': formatDate(p.paymentDate),
            Method: p.paymentMethod,
            Status: p.paymentStatus,
          })),
          items: list,
        };
      }
      case 'pendingPayments': {
        const list = ds.pendingPayments || [];
        return {
          title: 'Pending Payments Report',
          subtitle: `${list.length} members with outstanding dues totaling INR ${Number(
            report.summary.totalPendingBalance || 0
          ).toLocaleString('en-IN')}`,
          filename: `ironpulse-pending-payments-${dateLabel}`,
          sheetName: 'Pending Payments',
          columns: ['Member ID', 'Full Name', 'Mobile', 'Plan', 'Total Fee', 'Paid', 'Remaining Due', 'Status'],
          rows: list.map((m) => [
            m.memberId,
            m.fullName,
            m.mobileNumber,
            m.membershipPlanName,
            `INR ${Number(m.planTotalFee || 0).toLocaleString('en-IN')}`,
            `INR ${Number(m.amountPaid || 0).toLocaleString('en-IN')}`,
            `INR ${Number(m.remainingBalance || 0).toLocaleString('en-IN')}`,
            m.paymentStatus,
          ]),
          excelRows: list.map((m) => ({
            'Member ID': m.memberId,
            'Full Name': m.fullName,
            Mobile: m.mobileNumber,
            Plan: m.membershipPlanName,
            'Total Fee': m.planTotalFee || 0,
            'Amount Paid': m.amountPaid || 0,
            'Remaining Balance': m.remainingBalance || 0,
            'Payment Status': m.paymentStatus,
          })),
          items: list,
        };
      }
      case 'membershipRenewals': {
        const list = ds.membershipRenewals || [];
        return {
          title: 'Membership Renewals Report',
          subtitle: `Recent membership renewals & plan changes (${list.length} records)`,
          filename: `ironpulse-renewals-${dateLabel}`,
          sheetName: 'Membership Renewals',
          columns: ['Member ID', 'Member Name', 'Plan', 'Type', 'Previous Expiry', 'New Start', 'New Expiry', 'Fee'],
          rows: list.map((r) => [
            r.memberId,
            r.memberName,
            r.planName,
            r.renewalType,
            formatDate(r.previousExpiryDate),
            formatDate(r.newStartDate),
            formatDate(r.newExpiryDate),
            `INR ${Number(r.fee || 0).toLocaleString('en-IN')}`,
          ]),
          excelRows: list.map((r) => ({
            'Member ID': r.memberId,
            'Member Name': r.memberName,
            Plan: r.planName,
            Type: r.renewalType,
            'Previous Expiry': formatDate(r.previousExpiryDate),
            'New Start Date': formatDate(r.newStartDate),
            'New Expiry Date': formatDate(r.newExpiryDate),
            Fee: r.fee || 0,
          })),
          items: list,
        };
      }
      default:
        return {
          title: 'Report',
          subtitle: '',
          filename: 'ironpulse-report',
          sheetName: 'Report',
          columns: [],
          rows: [],
          excelRows: [],
          items: [],
        };
    }
  }, [activeTab, report, monthFilter, dateFilter]);

  const handleExportPDF = () => {
    if (activeReportConfig.rows.length === 0) {
      showToast('No records in this report to export', 'info');
      return;
    }
    exportTableToPDF({
      title: activeReportConfig.title,
      subtitle: activeReportConfig.subtitle,
      columns: activeReportConfig.columns,
      rows: activeReportConfig.rows,
      filename: activeReportConfig.filename,
    });
    showToast('PDF report downloaded');
  };

  const handleExportExcel = () => {
    if (activeReportConfig.excelRows.length === 0) {
      showToast('No records in this report to export', 'info');
      return;
    }
    exportToExcel(
      activeReportConfig.filename,
      activeReportConfig.sheetName,
      activeReportConfig.excelRows
    );
    showToast('Excel spreadsheet downloaded');
  };

  const kpiCards = [
    {
      label: 'Total Members',
      value: report.summary.totalMembers,
      sub: `${report.summary.inactiveMembers} inactive`,
      tab: 'totalMembers',
      icon: Users,
      accent: 'text-white',
    },
    {
      label: 'Active / Expired',
      value: `${report.summary.activeMembers} / ${report.summary.expiredMembers}`,
      sub: 'Active vs Expired',
      tab: 'activeAndExpired',
      icon: UserCheck,
      accent: 'text-emerald-400',
    },
    {
      label: 'Monthly Sign-ups',
      value: report.summary.monthlyRegistrations,
      sub: monthFilter,
      tab: 'monthlyRegistrations',
      icon: UserPlus,
      accent: 'text-white',
    },
    {
      label: 'Daily Attendance',
      value: report.summary.dailyAttendance,
      sub: formatDate(dateFilter),
      tab: 'dailyAttendance',
      icon: CalendarCheck,
      accent: 'text-white',
    },
    {
      label: 'Monthly Revenue',
      value: formatCurrency(report.summary.totalMonthlyRevenue),
      sub: monthFilter,
      tab: 'monthlyRevenue',
      icon: IndianRupee,
      accent: 'text-emerald-400',
    },
    {
      label: 'Pending Payments',
      value: formatCurrency(report.summary.totalPendingBalance),
      sub: `${report.summary.pendingPaymentsCount} members`,
      tab: 'pendingPayments',
      icon: AlertCircle,
      accent: 'text-amber-400',
    },
    {
      label: 'Renewals',
      value: report.summary.renewalsCount,
      sub: 'Renewals & Upgrades',
      tab: 'membershipRenewals',
      icon: RefreshCw,
      accent: 'text-red-400',
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header + Export Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
            <FileBarChart2 className="w-6 h-6 text-red-500" />
            Reports & Exports
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Interactive gym analytics across all 7 operational reports with one-click PDF & Excel export.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={handleExportPDF} className="btn-secondary">
            <FileText className="w-4 h-4 text-red-400" />
            Export PDF
          </button>
          <button type="button" onClick={handleExportExcel} className="btn-primary">
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel
          </button>
        </div>
      </div>

      {/* Month & Date Filter Controls */}
      <div className="gym-card rounded-2xl p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label className="gym-label">Report Month</label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="month"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="gym-input pl-10"
              />
            </div>
          </div>

          <div>
            <label className="gym-label">Attendance Date</label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="gym-input pl-10"
              />
            </div>
          </div>

          <div className="lg:col-span-2 flex items-center justify-start lg:justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setMonthFilter(getCurrentMonthString());
                setDateFilter(getTodayDateString());
              }}
              className="btn-secondary text-xs"
            >
              Reset to Current
            </button>
          </div>
        </div>
      </div>

      {/* Summary KPI Strip (7 Metrics) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          const isSelected = activeTab === kpi.tab;
          return (
            <button
              type="button"
              key={kpi.tab}
              onClick={() => setActiveTab(kpi.tab)}
              className={`gym-card rounded-2xl p-4 text-left transition-all cursor-pointer ${
                isSelected ? 'border-red-500/50 bg-red-600/[0.08]' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 truncate">
                  {kpi.label}
                </span>
                <Icon className="w-3.5 h-3.5 text-red-400 shrink-0" />
              </div>
              <p className={`text-lg font-extrabold mt-2 truncate ${kpi.accent}`}>{kpi.value}</p>
              <p className="text-[11px] text-zinc-500 mt-0.5 truncate">{kpi.sub}</p>
            </button>
          );
        })}
      </div>

      {/* 7 Report Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {REPORT_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              type="button"
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition-all cursor-pointer ${
                active
                  ? 'bg-red-600 text-white border-red-500 shadow-lg shadow-red-600/20'
                  : 'bg-zinc-900/80 text-zinc-400 border-white/10 hover:text-white hover:border-white/20'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Active Report Dataset Table */}
      <div className="gym-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">{activeReportConfig.title}</h2>
            <p className="text-xs text-zinc-400 mt-0.5">{activeReportConfig.subtitle}</p>
          </div>
          <span className="text-xs font-semibold text-zinc-400">
            {activeReportConfig.items.length} record
            {activeReportConfig.items.length === 1 ? '' : 's'}
          </span>
        </div>

        {loading ? (
          <div className="p-12 flex items-center justify-center">
            <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : activeReportConfig.items.length === 0 ? (
          <div className="p-12 text-center">
            <FileBarChart2 className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
            <p className="text-sm font-semibold text-zinc-300">No records in this report</p>
            <p className="text-xs text-zinc-500 mt-1">
              Try changing the month or date filters above.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            {activeTab === 'totalMembers' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-zinc-950/50 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    <th className="py-3.5 px-4">Member ID</th>
                    <th className="py-3.5 px-4">Full Name</th>
                    <th className="py-3.5 px-4">Mobile</th>
                    <th className="py-3.5 px-4">Plan</th>
                    <th className="py-3.5 px-4">Joining Date</th>
                    <th className="py-3.5 px-4">Expiry Date</th>
                    <th className="py-3.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {activeReportConfig.items.map((m) => (
                    <tr key={m._id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-4 font-mono text-xs text-zinc-300">{m.memberId}</td>
                      <td className="py-3.5 px-4 font-semibold text-white">{m.fullName}</td>
                      <td className="py-3.5 px-4 text-zinc-300">{m.mobileNumber}</td>
                      <td className="py-3.5 px-4 text-zinc-300">{m.membershipPlanName}</td>
                      <td className="py-3.5 px-4 text-zinc-400">{formatDate(m.joiningDate)}</td>
                      <td className="py-3.5 px-4 text-zinc-400">
                        {formatDate(m.membershipExpiryDate)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={m.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {activeTab === 'activeAndExpired' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-zinc-950/50 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    <th className="py-3.5 px-4">Member ID</th>
                    <th className="py-3.5 px-4">Full Name</th>
                    <th className="py-3.5 px-4">Mobile</th>
                    <th className="py-3.5 px-4">Plan</th>
                    <th className="py-3.5 px-4">Start Date</th>
                    <th className="py-3.5 px-4">Expiry Date</th>
                    <th className="py-3.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {activeReportConfig.items.map((m) => (
                    <tr key={m._id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-4 font-mono text-xs text-zinc-300">{m.memberId}</td>
                      <td className="py-3.5 px-4 font-semibold text-white">{m.fullName}</td>
                      <td className="py-3.5 px-4 text-zinc-300">{m.mobileNumber}</td>
                      <td className="py-3.5 px-4 text-zinc-300">{m.membershipPlanName}</td>
                      <td className="py-3.5 px-4 text-zinc-400">
                        {formatDate(m.membershipStartDate)}
                      </td>
                      <td className="py-3.5 px-4 text-zinc-400">
                        {formatDate(m.membershipExpiryDate)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={m.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {activeTab === 'monthlyRegistrations' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-zinc-950/50 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    <th className="py-3.5 px-4">Member ID</th>
                    <th className="py-3.5 px-4">Full Name</th>
                    <th className="py-3.5 px-4">Mobile</th>
                    <th className="py-3.5 px-4">Plan</th>
                    <th className="py-3.5 px-4">Joining Date</th>
                    <th className="py-3.5 px-4">Fee Paid</th>
                    <th className="py-3.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {activeReportConfig.items.map((m) => (
                    <tr key={m._id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-4 font-mono text-xs text-zinc-300">{m.memberId}</td>
                      <td className="py-3.5 px-4 font-semibold text-white">{m.fullName}</td>
                      <td className="py-3.5 px-4 text-zinc-300">{m.mobileNumber}</td>
                      <td className="py-3.5 px-4 text-zinc-300">{m.membershipPlanName}</td>
                      <td className="py-3.5 px-4 text-zinc-400">{formatDate(m.joiningDate)}</td>
                      <td className="py-3.5 px-4 font-semibold text-emerald-400">
                        {formatCurrency(m.amountPaid)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={m.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {activeTab === 'dailyAttendance' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-zinc-950/50 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    <th className="py-3.5 px-4">Member ID</th>
                    <th className="py-3.5 px-4">Member Name</th>
                    <th className="py-3.5 px-4">Date</th>
                    <th className="py-3.5 px-4">Check-In</th>
                    <th className="py-3.5 px-4">Check-Out</th>
                    <th className="py-3.5 px-4">Duration</th>
                    <th className="py-3.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {activeReportConfig.items.map((a) => (
                    <tr key={a._id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-4 font-mono text-xs text-zinc-300">{a.memberId}</td>
                      <td className="py-3.5 px-4 font-semibold text-white">{a.memberName}</td>
                      <td className="py-3.5 px-4 text-zinc-400">{formatDate(a.date)}</td>
                      <td className="py-3.5 px-4 text-zinc-200">{formatTime(a.checkInTime)}</td>
                      <td className="py-3.5 px-4 text-zinc-400">
                        {a.checkOutTime ? formatTime(a.checkOutTime) : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-zinc-300">
                        {a.durationMinutes ? `${a.durationMinutes} min` : '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={a.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {activeTab === 'monthlyRevenue' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-zinc-950/50 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    <th className="py-3.5 px-4">Receipt #</th>
                    <th className="py-3.5 px-4">Member ID</th>
                    <th className="py-3.5 px-4">Member Name</th>
                    <th className="py-3.5 px-4">Plan</th>
                    <th className="py-3.5 px-4">Amount Paid</th>
                    <th className="py-3.5 px-4">Payment Date</th>
                    <th className="py-3.5 px-4">Method</th>
                    <th className="py-3.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {activeReportConfig.items.map((p) => (
                    <tr key={p._id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-4 font-mono text-xs text-zinc-200">
                        {p.receiptNumber}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-zinc-400">{p.memberId}</td>
                      <td className="py-3.5 px-4 font-semibold text-white">{p.memberName}</td>
                      <td className="py-3.5 px-4 text-zinc-300">{p.planName || '—'}</td>
                      <td className="py-3.5 px-4 font-bold text-emerald-400">
                        {formatCurrency(p.amount)}
                      </td>
                      <td className="py-3.5 px-4 text-zinc-400">{formatDate(p.paymentDate)}</td>
                      <td className="py-3.5 px-4 text-zinc-300">{p.paymentMethod}</td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={p.paymentStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {activeTab === 'pendingPayments' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-zinc-950/50 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    <th className="py-3.5 px-4">Member ID</th>
                    <th className="py-3.5 px-4">Full Name</th>
                    <th className="py-3.5 px-4">Mobile</th>
                    <th className="py-3.5 px-4">Plan</th>
                    <th className="py-3.5 px-4">Total Fee</th>
                    <th className="py-3.5 px-4">Paid</th>
                    <th className="py-3.5 px-4">Remaining Due</th>
                    <th className="py-3.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {activeReportConfig.items.map((m) => (
                    <tr key={m._id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-4 font-mono text-xs text-zinc-300">{m.memberId}</td>
                      <td className="py-3.5 px-4 font-semibold text-white">{m.fullName}</td>
                      <td className="py-3.5 px-4 text-zinc-300">{m.mobileNumber}</td>
                      <td className="py-3.5 px-4 text-zinc-300">{m.membershipPlanName}</td>
                      <td className="py-3.5 px-4 text-zinc-300">
                        {formatCurrency(m.planTotalFee)}
                      </td>
                      <td className="py-3.5 px-4 text-emerald-400">
                        {formatCurrency(m.amountPaid)}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-amber-400">
                        {formatCurrency(m.remainingBalance)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={m.paymentStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {activeTab === 'membershipRenewals' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-zinc-950/50 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    <th className="py-3.5 px-4">Member ID</th>
                    <th className="py-3.5 px-4">Member Name</th>
                    <th className="py-3.5 px-4">Plan</th>
                    <th className="py-3.5 px-4">Type</th>
                    <th className="py-3.5 px-4">Previous Expiry</th>
                    <th className="py-3.5 px-4">New Start</th>
                    <th className="py-3.5 px-4">New Expiry</th>
                    <th className="py-3.5 px-4">Fee</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {activeReportConfig.items.map((r) => (
                    <tr key={r._id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 px-4 font-mono text-xs text-zinc-300">{r.memberId}</td>
                      <td className="py-3.5 px-4 font-semibold text-white">{r.memberName}</td>
                      <td className="py-3.5 px-4 text-zinc-300">{r.planName}</td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-zinc-800 text-zinc-200 border border-white/10">
                          {r.renewalType}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-zinc-400">
                        {formatDate(r.previousExpiryDate)}
                      </td>
                      <td className="py-3.5 px-4 text-zinc-300">{formatDate(r.newStartDate)}</td>
                      <td className="py-3.5 px-4 text-emerald-400 font-medium">
                        {formatDate(r.newExpiryDate)}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-white">
                        {formatCurrency(r.fee)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
