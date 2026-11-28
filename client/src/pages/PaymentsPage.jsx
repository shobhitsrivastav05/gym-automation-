import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CreditCard,
  Download,
  IndianRupee,
  Plus,
  Search,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import MemberAvatar from '../components/MemberAvatar';
import {
  downloadPaymentReceiptPDF,
  formatCurrency,
  formatDate,
} from '../utils/exportHelpers';

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const initialForm = {
  memberId: '',
  amount: '',
  paymentDate: getTodayDateString(),
  paymentMethod: 'UPI',
  notes: '',
};

function RevenueTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-[#111115] border border-white/10 rounded-xl px-3.5 py-2.5 shadow-xl">
      <p className="text-xs font-bold text-white mb-1">{label} {new Date().getFullYear()}</p>
      <p className="text-sm font-bold text-red-400">{formatCurrency(item.revenue)}</p>
      <p className="text-[11px] text-zinc-400 mt-0.5">
        {item.transactions} transaction{item.transactions === 1 ? '' : 's'}
      </p>
    </div>
  );
}

export default function PaymentsPage() {
  const { showToast } = useToast();

  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState({
    monthlyRevenue: 0,
    yearlyRevenue: 0,
    totalPendingAmount: 0,
    pendingMembersCount: 0,
    monthlyBreakdown: [],
  });
  const [pendingMembers, setPendingMembers] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);

  const fetchPayments = useCallback(async () => {
    try {
      setLoading(true);
      const [payRes, memRes] = await Promise.all([
        api.get('/payments', {
          params: {
            search,
            status: statusFilter,
            method: methodFilter,
            month: monthFilter,
          },
        }),
        api.get('/members'),
      ]);

      setPayments(payRes.data.payments || []);
      setSummary(
        payRes.data.summary || {
          monthlyRevenue: 0,
          yearlyRevenue: 0,
          totalPendingAmount: 0,
          pendingMembersCount: 0,
          monthlyBreakdown: [],
        }
      );
      setPendingMembers(payRes.data.pendingMembers || []);
      setMembers(Array.isArray(memRes.data) ? memRes.data : []);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load payment records', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, methodFilter, monthFilter, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPayments();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchPayments]);

  const selectedMember = useMemo(
    () => members.find((m) => m._id === form.memberId) || null,
    [members, form.memberId]
  );

  const openRecordModal = () => {
    setForm({
      ...initialForm,
      paymentDate: getTodayDateString(),
    });
    setModalOpen(true);
  };

  const handleCollectBalance = (member) => {
    setForm({
      memberId: member._id,
      amount: String(member.remainingBalance || ''),
      paymentDate: getTodayDateString(),
      paymentMethod: 'UPI',
      notes: `Balance settlement for ${member.membershipPlanName || 'Membership'}`,
    });
    setModalOpen(true);
  };

  const handleMemberChange = (memberMongoId) => {
    const m = members.find((item) => item._id === memberMongoId);
    setForm((prev) => ({
      ...prev,
      memberId: memberMongoId,
      amount: m && m.remainingBalance > 0 ? String(m.remainingBalance) : prev.amount,
    }));
  };

  const handleSubmitPayment = async (e) => {
    e.preventDefault();
    if (!form.memberId) {
      showToast('Please select a member', 'error');
      return;
    }
    if (form.amount === '' || Number(form.amount) <= 0) {
      showToast('Please enter a valid payment amount greater than 0', 'error');
      return;
    }

    try {
      setSubmitting(true);
      await api.post('/payments', {
        memberId: form.memberId,
        amount: Number(form.amount),
        paymentDate: form.paymentDate,
        paymentMethod: form.paymentMethod,
        notes: form.notes,
      });
      showToast('Payment recorded and receipt generated!');
      setModalOpen(false);
      fetchPayments();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to record payment', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadReceipt = (payment) => {
    try {
      downloadPaymentReceiptPDF(payment);
      showToast(`Receipt ${payment.receiptNumber} downloaded`, 'info');
    } catch {
      showToast('Failed to generate PDF receipt', 'error');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
            <CreditCard className="w-6 h-6 text-red-500" />
            Payments & Billing
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Track revenue, settle pending balances, and issue official payment receipts.
          </p>
        </div>
        <button type="button" onClick={openRecordModal} className="btn-primary self-start sm:self-auto">
          <Plus className="w-4 h-4" />
          Record Payment
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="gym-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Monthly Revenue
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <IndianRupee className="w-4 h-4 text-emerald-400" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-white mt-3">
            {formatCurrency(summary.monthlyRevenue)}
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            Collected in {new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
          </p>
        </div>

        <div className="gym-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Yearly Revenue
            </span>
            <div className="w-9 h-9 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-red-400" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-white mt-3">
            {formatCurrency(summary.yearlyRevenue)}
          </p>
          <p className="text-xs text-zinc-500 mt-1">Total collection in {new Date().getFullYear()}</p>
        </div>

        <div className="gym-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Pending Balances Total
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
              <Wallet className="w-4 h-4 text-amber-400" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-amber-400 mt-3">
            {formatCurrency(summary.totalPendingAmount)}
          </p>
          <p className="text-xs text-zinc-400 mt-1">
            Across <span className="font-semibold text-white">{summary.pendingMembersCount}</span>{' '}
            {summary.pendingMembersCount === 1 ? 'member' : 'members'}
          </p>
        </div>
      </div>

      {/* Monthly Revenue Breakdown Chart */}
      <div className="gym-card rounded-2xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-white">
              Monthly Revenue Breakdown ({new Date().getFullYear()})
            </h2>
            <p className="text-xs text-zinc-400">
              Month-by-month collections across Cash, UPI, Card, and Online transfers
            </p>
          </div>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={summary.monthlyBreakdown}
              margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
            >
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
                tickFormatter={(val) => (val >= 1000 ? `₹${Math.round(val / 1000)}k` : `₹${val}`)}
              />
              <Tooltip content={<RevenueTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
              <Bar dataKey="revenue" fill="#ef4444" radius={[6, 6, 0, 0]} maxBarSize={42} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Members with Pending / Partial Balance Alert Strip */}
      {pendingMembers.length > 0 && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-500/20 flex items-center justify-center shrink-0">
                <AlertCircle className="w-4 h-4 text-amber-400" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-amber-200">
                  Members with Pending / Partial Balance ({pendingMembers.length})
                </h2>
                <p className="text-xs text-amber-300/75">
                  One-click balance collection pre-fills the remaining dues for instant settlement.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {pendingMembers.map((member) => (
              <div
                key={member._id}
                className="flex items-center justify-between gap-3 bg-zinc-950/80 border border-white/10 rounded-xl px-3.5 py-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-white truncate">{member.fullName}</p>
                    <span className="text-[11px] font-mono text-zinc-400">{member.memberId}</span>
                  </div>
                  <p className="text-xs text-zinc-400 truncate mt-0.5">
                    {member.membershipPlanName} • Due:{' '}
                    <span className="font-bold text-amber-400">
                      {formatCurrency(member.remainingBalance)}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCollectBalance(member)}
                  className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border border-amber-500/30 transition-colors cursor-pointer"
                >
                  Collect Balance
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="gym-card rounded-2xl p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search receipt #, member name or ID..."
              className="gym-input pl-10"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="gym-input"
          >
            <option value="all">All Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Partial">Partial</option>
            <option value="Pending">Pending</option>
          </select>

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="gym-input"
          >
            <option value="all">All Payment Methods</option>
            <option value="Cash">Cash</option>
            <option value="UPI">UPI</option>
            <option value="Card">Card</option>
            <option value="Online">Online</option>
          </select>

          <div className="relative flex items-center gap-2">
            <div className="relative flex-1">
              <Calendar className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="month"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="gym-input pl-10"
                aria-label="Filter by month"
              />
            </div>
            {monthFilter && (
              <button
                type="button"
                onClick={() => setMonthFilter('')}
                className="btn-secondary text-xs py-2.5 px-3"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Payment History Table */}
      <div className="gym-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <h2 className="text-base font-bold text-white">Payment History</h2>
          <span className="text-xs text-zinc-400">
            {payments.length} record{payments.length === 1 ? '' : 's'}
          </span>
        </div>

        {loading ? (
          <div className="p-12 flex items-center justify-center">
            <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : payments.length === 0 ? (
          <div className="p-12 text-center">
            <CreditCard className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
            <p className="text-sm font-semibold text-zinc-300">No payment records found</p>
            <p className="text-xs text-zinc-500 mt-1">
              Try adjusting your filters or record a new payment.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-zinc-950/50 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  <th className="py-3.5 px-4">Receipt #</th>
                  <th className="py-3.5 px-4">Member</th>
                  <th className="py-3.5 px-4">Plan</th>
                  <th className="py-3.5 px-4">Total Fee</th>
                  <th className="py-3.5 px-4">Amount Paid</th>
                  <th className="py-3.5 px-4">Balance</th>
                  <th className="py-3.5 px-4">Payment Date</th>
                  <th className="py-3.5 px-4">Method</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                {payments.map((payment) => (
                  <tr key={payment._id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold text-zinc-200 whitespace-nowrap">
                      {payment.receiptNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <MemberAvatar name={payment.memberName} size="sm" />
                        <div>
                          <p className="font-semibold text-white leading-tight">
                            {payment.memberName}
                          </p>
                          <p className="text-xs font-mono text-zinc-400">{payment.memberId}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-zinc-300 whitespace-nowrap">
                      {payment.planName || payment.member?.membershipPlanName || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-zinc-300 whitespace-nowrap">
                      {formatCurrency(payment.totalFee)}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-emerald-400 whitespace-nowrap">
                      {formatCurrency(payment.amount)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={
                          payment.remainingBalance > 0
                            ? 'font-semibold text-amber-400'
                            : 'text-zinc-500'
                        }
                      >
                        {formatCurrency(payment.remainingBalance)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-zinc-300 whitespace-nowrap">
                      {formatDate(payment.paymentDate)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-zinc-800/80 text-zinc-200 border border-white/10">
                        {payment.paymentMethod}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusBadge status={payment.paymentStatus} />
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleDownloadReceipt(payment)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-red-600/15 text-zinc-200 hover:text-red-400 border border-white/10 hover:border-red-500/30 transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Receipt
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Record Payment Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Payment"
        subtitle="Log a membership fee or balance settlement and generate an official receipt."
        size="md"
      >
        <form onSubmit={handleSubmitPayment} className="space-y-4">
          <div>
            <label className="gym-label">Select Member *</label>
            <select
              value={form.memberId}
              onChange={(e) => handleMemberChange(e.target.value)}
              className="gym-input"
              required
            >
              <option value="">-- Choose a member --</option>
              {members.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.fullName} ({m.memberId}) —{' '}
                  {m.remainingBalance > 0
                    ? `Due: ${formatCurrency(m.remainingBalance)}`
                    : 'No Pending Balance'}
                </option>
              ))}
            </select>
          </div>

          {selectedMember && (
            <div className="rounded-xl bg-zinc-950 border border-white/10 p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <p className="text-zinc-500">Plan</p>
                <p className="font-semibold text-white mt-0.5 truncate">
                  {selectedMember.membershipPlanName}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">Total Fee</p>
                <p className="font-semibold text-zinc-200 mt-0.5">
                  {formatCurrency(selectedMember.planTotalFee)}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">Paid So Far</p>
                <p className="font-semibold text-emerald-400 mt-0.5">
                  {formatCurrency(selectedMember.amountPaid)}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">Remaining Balance</p>
                <p
                  className={`font-bold mt-0.5 ${
                    selectedMember.remainingBalance > 0 ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                >
                  {formatCurrency(selectedMember.remainingBalance)}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="gym-label">Payment Amount (₹) *</label>
              <input
                type="number"
                min="1"
                step="any"
                value={form.amount}
                onChange={(e) => setForm((prev) => ({ ...prev, amount: e.target.value }))}
                placeholder="Enter amount"
                className="gym-input"
                required
              />
            </div>

            <div>
              <label className="gym-label">Payment Date *</label>
              <input
                type="date"
                value={form.paymentDate}
                onChange={(e) => setForm((prev) => ({ ...prev, paymentDate: e.target.value }))}
                className="gym-input"
                required
              />
            </div>
          </div>

          <div>
            <label className="gym-label">Payment Method *</label>
            <select
              value={form.paymentMethod}
              onChange={(e) => setForm((prev) => ({ ...prev, paymentMethod: e.target.value }))}
              className="gym-input"
              required
            >
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Card">Card</option>
              <option value="Online">Online</option>
            </select>
          </div>

          <div>
            <label className="gym-label">Notes (Optional)</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
              placeholder="Transaction reference, remarks, etc."
              className="gym-input resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/10">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Recording...' : 'Save Payment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
