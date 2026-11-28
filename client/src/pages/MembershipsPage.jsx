import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  Check,
  Clock,
  AlertTriangle,
  Sparkles,
  UserCheck,
  Search,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import MemberAvatar from '../components/MemberAvatar';
import RenewMembershipModal from '../components/RenewMembershipModal';
import { formatCurrency, formatDate } from '../utils/exportHelpers';

const EMPTY_PLAN_FORM = {
  name: '',
  durationValue: 1,
  durationUnit: 'months',
  price: 1500,
  description: '',
  featuresText: '',
  isCustom: false,
};

function parseFeatures(text) {
  return String(text || '')
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function getDaysDifference(expiryDate) {
  if (!expiryDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(expiryDate);
  exp.setHours(0, 0, 0, 0);
  return Math.round((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export default function MembershipsPage() {
  const { hasRole } = useAuth();
  const { showToast } = useToast();

  const [plans, setPlans] = useState([]);
  const [expirations, setExpirations] = useState({ upcoming: [], expired: [] });
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  // Plan Create / Edit Modal
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [planForm, setPlanForm] = useState(EMPTY_PLAN_FORM);
  const [savingPlan, setSavingPlan] = useState(false);

  // Delete Plan Dialog
  const [deletePlanTarget, setDeletePlanTarget] = useState(null);
  const [deletingPlan, setDeletingPlan] = useState(false);

  // Quick Assign / Renew Member Selector Modal
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [selectorSearch, setSelectorSearch] = useState('');
  const [renewMember, setRenewMember] = useState(null);

  // Expirations tab
  const [expiryTab, setExpiryTab] = useState('upcoming');

  const canManagePlans = hasRole('super_admin', 'manager');

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [plansRes, expRes, membersRes] = await Promise.all([
        api.get('/plans'),
        api.get('/plans/expirations?days=30'),
        api.get('/members'),
      ]);
      setPlans(Array.isArray(plansRes.data) ? plansRes.data : []);
      setExpirations({
        upcoming: Array.isArray(expRes.data?.upcoming) ? expRes.data.upcoming : [],
        expired: Array.isArray(expRes.data?.expired) ? expRes.data.expired : [],
      });
      setMembers(Array.isArray(membersRes.data) ? membersRes.data : []);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load membership data', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSyncExpired = async () => {
    setSyncing(true);
    try {
      const res = await api.post('/plans/sync-expired');
      showToast(res.data?.message || 'Synced expired memberships.');
      await fetchData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to sync expired statuses', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const openCreatePlan = () => {
    setEditingPlan(null);
    setPlanForm(EMPTY_PLAN_FORM);
    setPlanModalOpen(true);
  };

  const openEditPlan = (plan) => {
    setEditingPlan(plan);
    setPlanForm({
      name: plan.name || '',
      durationValue: plan.durationValue || 1,
      durationUnit: plan.durationUnit || 'months',
      price: plan.price ?? 0,
      description: plan.description || '',
      featuresText: Array.isArray(plan.features) ? plan.features.join('\n') : '',
      isCustom: Boolean(plan.isCustom),
    });
    setPlanModalOpen(true);
  };

  const handleSavePlan = async (e) => {
    e.preventDefault();
    if (!planForm.name.trim()) {
      showToast('Plan name is required.', 'error');
      return;
    }

    setSavingPlan(true);
    try {
      const payload = {
        name: planForm.name.trim(),
        durationValue: Math.max(1, Number(planForm.durationValue) || 1),
        durationUnit: planForm.durationUnit,
        price: Math.max(0, Number(planForm.price) || 0),
        description: planForm.description.trim(),
        features: parseFeatures(planForm.featuresText),
        isCustom: Boolean(planForm.isCustom),
      };

      if (editingPlan) {
        await api.put(`/plans/${editingPlan._id}`, payload);
        showToast(`Updated "${payload.name}" plan.`);
      } else {
        await api.post('/plans', payload);
        showToast(`Created "${payload.name}" plan.`);
      }

      setPlanModalOpen(false);
      await fetchData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save membership plan', 'error');
    } finally {
      setSavingPlan(false);
    }
  };

  const handleDeletePlan = async () => {
    if (!deletePlanTarget) return;
    setDeletingPlan(true);
    try {
      await api.delete(`/plans/${deletePlanTarget._id}`);
      showToast(`Deleted "${deletePlanTarget.name}" plan.`);
      setDeletePlanTarget(null);
      await fetchData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete plan', 'error');
    } finally {
      setDeletingPlan(false);
    }
  };

  const planSubscriberCounts = useMemo(() => {
    const map = {};
    for (const m of members) {
      const planId = m.membershipPlan?._id || m.membershipPlan;
      if (planId && m.status === 'Active') {
        map[planId] = (map[planId] || 0) + 1;
      }
    }
    return map;
  }, [members]);

  const previewMonthlyEquivalent = useMemo(() => {
    const price = Math.max(0, Number(planForm.price) || 0);
    const dur = Math.max(1, Number(planForm.durationValue) || 1);
    return planForm.durationUnit === 'days'
      ? Math.round((price / dur) * 30)
      : Math.round(price / dur);
  }, [planForm.price, planForm.durationValue, planForm.durationUnit]);

  const filteredSelectorMembers = useMemo(() => {
    const q = selectorSearch.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.fullName?.toLowerCase().includes(q) ||
        m.memberId?.toLowerCase().includes(q) ||
        m.mobileNumber?.toLowerCase().includes(q)
    );
  }, [members, selectorSearch]);

  const activeExpiryList =
    expiryTab === 'upcoming' ? expirations.upcoming : expirations.expired;

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Membership Plans & Renewals
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Configure gym plans, assign memberships, and track upcoming or expired plans.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleSyncExpired}
            disabled={syncing}
            className="btn-secondary"
          >
            <RefreshCw className={`w-4 h-4 text-red-400 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Sync Expired Statuses'}
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectorSearch('');
              setSelectorOpen(true);
            }}
            className="btn-secondary !border-red-500/30 hover:!bg-red-600/15"
          >
            <UserCheck className="w-4 h-4 text-red-400" />
            Assign Plan / Renew Member
          </button>

          {canManagePlans && (
            <button type="button" onClick={openCreatePlan} className="btn-primary">
              <Plus className="w-4 h-4" />
              Create Plan
            </button>
          )}
        </div>
      </div>

      {/* Plans Section */}
      {loading ? (
        <div className="gym-card rounded-2xl p-12 flex flex-col items-center justify-center gap-3">
          <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-zinc-400">Loading membership plans...</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {plans.map((plan) => {
              const activeCount = planSubscriberCounts[plan._id] || 0;
              const monthlyEq =
                plan.monthlyEquivalent ??
                (plan.durationUnit === 'days'
                  ? Math.round((plan.price / Math.max(1, plan.durationValue)) * 30)
                  : Math.round(plan.price / Math.max(1, plan.durationValue)));

              return (
                <div
                  key={plan._id}
                  className={`gym-card rounded-2xl p-6 flex flex-col justify-between relative overflow-hidden ${
                    plan.isCustom
                      ? 'border-red-500/35 bg-gradient-to-b from-red-950/25 via-zinc-900/90 to-zinc-950'
                      : ''
                  }`}
                >
                  {/* Top Red Accent Bar */}
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-red-600 via-red-500 to-rose-700" />

                  <div>
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-red-600/15 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0">
                          {plan.isCustom ? (
                            <Sparkles className="w-5 h-5" />
                          ) : (
                            <Award className="w-5 h-5" />
                          )}
                        </div>
                        <div>
                          <h3 className="text-lg font-bold text-white leading-tight">{plan.name}</h3>
                          <p className="text-xs text-zinc-400 mt-0.5">
                            {plan.durationValue} {plan.durationUnit} • {activeCount} active{' '}
                            {activeCount === 1 ? 'member' : 'members'}
                          </p>
                        </div>
                      </div>

                      {plan.isCustom && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-red-500/15 text-red-300 border border-red-500/30">
                          Custom
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-2 mb-3">
                      <span className="text-3xl font-extrabold text-white tracking-tight">
                        {formatCurrency(plan.price)}
                      </span>
                      <span className="text-xs font-medium text-zinc-400">
                        ({formatCurrency(monthlyEq)}/mo eq.)
                      </span>
                    </div>

                    {plan.description && (
                      <p className="text-sm text-zinc-400 leading-relaxed mb-4">
                        {plan.description}
                      </p>
                    )}

                    {Array.isArray(plan.features) && plan.features.length > 0 && (
                      <ul className="space-y-2 mb-6">
                        {plan.features.map((feat, idx) => (
                          <li
                            key={`${plan._id}-feat-${idx}`}
                            className="flex items-start gap-2.5 text-xs text-zinc-300"
                          >
                            <span className="w-4 h-4 rounded-full bg-red-500/15 border border-red-500/30 flex items-center justify-center shrink-0 mt-0.5">
                              <Check className="w-2.5 h-2.5 text-red-400" />
                            </span>
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectorSearch('');
                        setSelectorOpen(true);
                      }}
                      className="text-xs font-semibold text-red-400 hover:text-red-300 transition-colors cursor-pointer"
                    >
                      Assign to Member →
                    </button>

                    {canManagePlans && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditPlan(plan)}
                          title="Edit Plan"
                          className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletePlanTarget(plan)}
                          title="Delete Plan"
                          className="p-2 rounded-lg text-red-400 hover:text-red-300 hover:bg-red-500/15 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Upcoming Expirations & Expired Memberships Section */}
          <div className="gym-card rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-white">Expirations & Renewals Queue</h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Follow up with members expiring in the next 30 days or renew expired accounts.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setExpiryTab('upcoming')}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    expiryTab === 'upcoming'
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                      : 'bg-zinc-900/70 text-zinc-400 border-white/10 hover:text-white'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  Upcoming (30 Days)
                  <span className="px-1.5 py-0.5 rounded-full bg-black/30 text-[11px]">
                    {expirations.upcoming.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setExpiryTab('expired')}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    expiryTab === 'expired'
                      ? 'bg-red-500/15 text-red-300 border-red-500/40'
                      : 'bg-zinc-900/70 text-zinc-400 border-white/10 hover:text-white'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Expired
                  <span className="px-1.5 py-0.5 rounded-full bg-black/30 text-[11px]">
                    {expirations.expired.length}
                  </span>
                </button>
              </div>
            </div>

            {activeExpiryList.length === 0 ? (
              <div className="py-10 text-center rounded-xl bg-zinc-950/60 border border-white/5">
                <p className="text-sm font-medium text-zinc-300">
                  {expiryTab === 'upcoming'
                    ? 'No memberships expiring in the next 30 days.'
                    : 'No expired memberships found.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {activeExpiryList.map((member) => {
                  const daysDiff = getDaysDifference(member.membershipExpiryDate);
                  return (
                    <div
                      key={member._id}
                      className="p-4 rounded-xl bg-zinc-950/75 border border-white/10 hover:border-red-500/30 transition-colors flex flex-col justify-between gap-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <MemberAvatar
                            name={member.fullName}
                            photo={member.profilePhoto}
                            size="md"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-white truncate">
                              {member.fullName}
                            </p>
                            <p className="text-xs text-zinc-400">
                              <span className="font-mono text-red-400">{member.memberId}</span> •{' '}
                              {member.mobileNumber}
                            </p>
                          </div>
                        </div>
                        <StatusBadge
                          status={expiryTab === 'upcoming' ? 'Expiring Soon' : 'Expired'}
                          label={
                            daysDiff === null
                              ? member.status
                              : daysDiff >= 0
                              ? `${daysDiff}d left`
                              : `${Math.abs(daysDiff)}d ago`
                          }
                        />
                      </div>

                      <div className="flex items-center justify-between text-xs pt-3 border-t border-white/10">
                        <div>
                          <p className="text-zinc-300 font-medium">
                            {member.membershipPlanName || member.membershipPlan?.name}
                          </p>
                          <p className="text-zinc-500">
                            Expiry: {formatDate(member.membershipExpiryDate)}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => setRenewMember(member)}
                          className="btn-primary !py-1.5 !px-3 text-xs"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Renew
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* Create / Edit Plan Modal */}
      <Modal
        isOpen={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        title={editingPlan ? `Edit Plan • ${editingPlan.name}` : 'Create Membership Plan'}
        subtitle="Configure duration, pricing, and included gym benefits."
        size="md"
      >
        <form onSubmit={handleSavePlan} className="space-y-4">
          <div>
            <label className="gym-label">Plan Name *</label>
            <input
              type="text"
              className="gym-input"
              placeholder="e.g. 6 Months Transformation Plan"
              value={planForm.name}
              onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="gym-label">Duration Value *</label>
              <input
                type="number"
                min="1"
                className="gym-input"
                value={planForm.durationValue}
                onChange={(e) => setPlanForm({ ...planForm, durationValue: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="gym-label">Duration Unit</label>
              <select
                className="gym-input"
                value={planForm.durationUnit}
                onChange={(e) => setPlanForm({ ...planForm, durationUnit: e.target.value })}
              >
                <option value="months">Months</option>
                <option value="days">Days</option>
              </select>
            </div>

            <div>
              <label className="gym-label">Price (₹) *</label>
              <input
                type="number"
                min="0"
                className="gym-input"
                value={planForm.price}
                onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-zinc-900/80 border border-white/10 text-xs">
            <span className="text-zinc-400">Calculated Monthly Equivalent</span>
            <span className="font-bold text-red-400">
              {formatCurrency(previewMonthlyEquivalent)} / month
            </span>
          </div>

          <div>
            <label className="gym-label">Description</label>
            <input
              type="text"
              className="gym-input"
              placeholder="Short summary of who this plan is ideal for"
              value={planForm.description}
              onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
            />
          </div>

          <div>
            <label className="gym-label">Features (comma or newline separated)</label>
            <textarea
              rows={3}
              className="gym-input resize-none"
              placeholder="Full Gym Floor Access&#10;Cardio Zone&#10;Locker Room"
              value={planForm.featuresText}
              onChange={(e) => setPlanForm({ ...planForm, featuresText: e.target.value })}
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-zinc-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={planForm.isCustom}
              onChange={(e) => setPlanForm({ ...planForm, isCustom: e.target.checked })}
              className="w-4 h-4 accent-red-600 rounded"
            />
            <span>Mark as Custom Duration Plan (allows custom days on assignment/renewal)</span>
          </label>

          <div className="flex justify-end gap-3 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => setPlanModalOpen(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={savingPlan} className="btn-primary">
              {savingPlan ? 'Saving...' : editingPlan ? 'Update Plan' : 'Create Plan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Quick Member Selector for Assign Plan / Renew */}
      <Modal
        isOpen={selectorOpen}
        onClose={() => setSelectorOpen(false)}
        title="Select Member to Assign or Renew Plan"
        subtitle="Choose any member below to open the membership renewal & fee dialog."
        size="md"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              className="gym-input pl-10"
              placeholder="Search member by name, phone, or GYM-XXXX..."
              value={selectorSearch}
              onChange={(e) => setSelectorSearch(e.target.value)}
            />
          </div>

          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {filteredSelectorMembers.length === 0 ? (
              <p className="text-sm text-zinc-500 text-center py-8">No matching members found.</p>
            ) : (
              filteredSelectorMembers.map((m) => (
                <button
                  key={m._id}
                  type="button"
                  onClick={() => {
                    setSelectorOpen(false);
                    setRenewMember(m);
                  }}
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-zinc-900/70 hover:bg-red-600/10 border border-white/10 hover:border-red-500/35 transition-all text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <MemberAvatar name={m.fullName} photo={m.profilePhoto} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {m.fullName}{' '}
                        <span className="font-mono text-xs text-red-400">({m.memberId})</span>
                      </p>
                      <p className="text-xs text-zinc-400 truncate">
                        {m.membershipPlanName} • Exp: {formatDate(m.membershipExpiryDate)}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={m.status} />
                </button>
              ))
            )}
          </div>
        </div>
      </Modal>

      {/* Renew Membership Modal */}
      <RenewMembershipModal
        isOpen={Boolean(renewMember)}
        onClose={() => setRenewMember(null)}
        member={renewMember}
        plans={plans}
        onSuccess={fetchData}
      />

      {/* Delete Plan Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deletePlanTarget)}
        onClose={() => setDeletePlanTarget(null)}
        onConfirm={handleDeletePlan}
        loading={deletingPlan}
        title="Delete Membership Plan"
        message={
          deletePlanTarget
            ? `Are you sure you want to delete "${deletePlanTarget.name}"? Existing members on this plan will keep their recorded plan name.`
            : ''
        }
        confirmLabel="Delete Plan"
      />
    </div>
  );
}
