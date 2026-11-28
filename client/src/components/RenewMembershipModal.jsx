import { useEffect, useState } from 'react';
import Modal from './Modal';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate } from '../utils/exportHelpers';

function computeLocalExpiry(startDateStr, durationValue, durationUnit) {
  if (!startDateStr || !durationValue) return '';
  const d = new Date(startDateStr);
  if (Number.isNaN(d.getTime())) return '';
  if (durationUnit === 'days') {
    d.setDate(d.getDate() + Number(durationValue));
  } else {
    d.setMonth(d.getMonth() + Number(durationValue));
  }
  return d.toISOString().split('T')[0];
}

export default function RenewMembershipModal({ isOpen, onClose, member, plans = [], onSuccess }) {
  const { showToast } = useToast();
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [customDays, setCustomDays] = useState(45);
  const [fee, setFee] = useState(0);
  const [amountPaid, setAmountPaid] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen || !member) return;
    const todayStr = new Date().toISOString().split('T')[0];
    const currentExpiry = member.membershipExpiryDate
      ? new Date(member.membershipExpiryDate)
      : null;
    const defaultStart =
      currentExpiry && currentExpiry > new Date()
        ? currentExpiry.toISOString().split('T')[0]
        : todayStr;

    const matchedPlan =
      plans.find((p) => p._id === (member.membershipPlan?._id || member.membershipPlan)) ||
      plans[0];

    setStartDate(defaultStart);
    if (matchedPlan) {
      setSelectedPlanId(matchedPlan._id);
      setFee(matchedPlan.price);
      setAmountPaid(matchedPlan.price);
      setExpiryDate(
        computeLocalExpiry(defaultStart, matchedPlan.durationValue, matchedPlan.durationUnit)
      );
      if (matchedPlan.isCustom) setCustomDays(matchedPlan.durationValue || 45);
    }
    setNotes('');
  }, [isOpen, member, plans]);

  const selectedPlan = plans.find((p) => p._id === selectedPlanId);

  const handlePlanChange = (planId) => {
    setSelectedPlanId(planId);
    const plan = plans.find((p) => p._id === planId);
    if (!plan) return;
    setFee(plan.price);
    setAmountPaid(plan.price);
    if (plan.isCustom) {
      setCustomDays(plan.durationValue || 45);
      setExpiryDate(computeLocalExpiry(startDate, plan.durationValue || 45, 'days'));
    } else {
      setExpiryDate(computeLocalExpiry(startDate, plan.durationValue, plan.durationUnit));
    }
  };

  const handleStartDateChange = (val) => {
    setStartDate(val);
    if (!selectedPlan) return;
    if (selectedPlan.isCustom) {
      setExpiryDate(computeLocalExpiry(val, customDays, 'days'));
    } else {
      setExpiryDate(computeLocalExpiry(val, selectedPlan.durationValue, selectedPlan.durationUnit));
    }
  };

  const handleCustomDaysChange = (days) => {
    setCustomDays(days);
    setExpiryDate(computeLocalExpiry(startDate, days, 'days'));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!member) return;
    setSubmitting(true);
    try {
      await api.post(`/members/${member._id}/renew`, {
        membershipPlan: selectedPlanId,
        planName: selectedPlan?.name,
        startDate,
        expiryDate,
        customDurationDays: customDays,
        fee: Number(fee),
        amountPaid: Number(amountPaid),
        paymentMethod,
        notes,
      });
      showToast(`Membership renewed for ${member.fullName}!`);
      onSuccess?.();
      onClose();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to renew membership', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!member) return null;

  const remaining = Math.max(0, Number(fee || 0) - Number(amountPaid || 0));

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Renew Membership"
      subtitle={`${member.fullName} (${member.memberId}) • Current Expiry: ${formatDate(
        member.membershipExpiryDate
      )}`}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="gym-label">Select Membership Plan</label>
          <select
            className="gym-input"
            value={selectedPlanId}
            onChange={(e) => handlePlanChange(e.target.value)}
            required
          >
            {plans.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name} — {formatCurrency(p.price)} ({p.durationValue} {p.durationUnit})
              </option>
            ))}
          </select>
        </div>

        {selectedPlan?.isCustom && (
          <div>
            <label className="gym-label">Custom Duration (Days)</label>
            <input
              type="number"
              min="1"
              className="gym-input"
              value={customDays}
              onChange={(e) => handleCustomDaysChange(e.target.value)}
              required
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="gym-label">New Start Date</label>
            <input
              type="date"
              className="gym-input"
              value={startDate}
              onChange={(e) => handleStartDateChange(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="gym-label">Auto-Calculated Expiry Date</label>
            <input
              type="date"
              className="gym-input"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="gym-label">Plan Fee (₹)</label>
            <input
              type="number"
              min="0"
              className="gym-input"
              value={fee}
              onChange={(e) => setFee(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="gym-label">Amount Paying Now (₹)</label>
            <input
              type="number"
              min="0"
              className="gym-input"
              value={amountPaid}
              onChange={(e) => setAmountPaid(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="gym-label">Payment Method</label>
            <select
              className="gym-input"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
            >
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Card">Card</option>
              <option value="Online">Online</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-zinc-900/80 border border-white/10 text-sm">
          <span className="text-zinc-400">Remaining Balance after Renewal</span>
          <span className={`font-bold ${remaining > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
            {formatCurrency(remaining)}
          </span>
        </div>

        <div>
          <label className="gym-label">Notes (Optional)</label>
          <input
            type="text"
            className="gym-input"
            placeholder="e.g. Paid via GPay, renewal discount applied"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? 'Renewing...' : 'Confirm Renewal'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
