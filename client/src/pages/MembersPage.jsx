import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  UserPlus,
  Eye,
  Pencil,
  RefreshCw,
  Trash2,
  Phone,
  Mail,
  Calendar,
  MapPin,
  ShieldAlert,
  Dumbbell,
  CreditCard,
  Clock,
  Upload,
  X,
  Users,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import MemberAvatar from '../components/MemberAvatar';
import RenewMembershipModal from '../components/RenewMembershipModal';
import { formatCurrency, formatDate, formatTime } from '../utils/exportHelpers';

const STATUS_TABS = [
  { key: 'all', label: 'All Members' },
  { key: 'Active', label: 'Active' },
  { key: 'Inactive', label: 'Inactive' },
  { key: 'Expired', label: 'Expired' },
];

function toDateInput(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
}

function computeExpiry(startDateStr, durationValue, durationUnit) {
  if (!startDateStr || !durationValue) return '';
  const d = new Date(startDateStr);
  if (Number.isNaN(d.getTime())) return '';
  const val = Math.max(1, Number(durationValue) || 1);
  if (durationUnit === 'days') {
    d.setDate(d.getDate() + val);
  } else {
    d.setMonth(d.getMonth() + val);
  }
  return d.toISOString().split('T')[0];
}

function getMonthlyEquivalent(plan) {
  if (!plan) return 0;
  if (plan.monthlyEquivalent !== undefined && plan.monthlyEquivalent !== null) {
    return Number(plan.monthlyEquivalent) || 0;
  }
  const price = Number(plan.price) || 0;
  const dur = Math.max(1, Number(plan.durationValue) || 1);
  if (plan.durationUnit === 'days') {
    return Math.round((price / dur) * 30);
  }
  return Math.round(price / dur);
}

function computePaymentSummary(totalFee, amountPaid) {
  const fee = Math.max(0, Number(totalFee) || 0);
  const paid = Math.max(0, Number(amountPaid) || 0);
  const remainingBalance = Math.max(0, fee - paid);
  let paymentStatus = 'Pending';
  if (fee === 0 || (paid >= fee && fee > 0)) {
    paymentStatus = 'Paid';
  } else if (paid > 0) {
    paymentStatus = 'Partial';
  }
  return { fee, paid, remainingBalance, paymentStatus };
}

function createInitialForm(plans = []) {
  const today = toDateInput(new Date());
  const defaultPlan = plans[0] || null;
  const startDate = today;
  const customDays = defaultPlan?.isCustom ? defaultPlan.durationValue || 45 : 45;
  const expiryDate = defaultPlan
    ? computeExpiry(
        startDate,
        defaultPlan.isCustom ? customDays : defaultPlan.durationValue,
        defaultPlan.isCustom ? 'days' : defaultPlan.durationUnit
      )
    : computeExpiry(startDate, 1, 'months');
  const totalFee = defaultPlan ? Number(defaultPlan.price) || 0 : 1500;
  const monthlyFee = defaultPlan ? getMonthlyEquivalent(defaultPlan) : 1500;

  return {
    fullName: '',
    mobileNumber: '',
    email: '',
    gender: 'Male',
    dateOfBirth: '',
    address: '',
    joiningDate: today,
    membershipPlan: defaultPlan?._id || '',
    membershipPlanName: defaultPlan?.name || '',
    customDurationDays: customDays,
    membershipStartDate: startDate,
    membershipExpiryDate: expiryDate,
    monthlyMembershipFee: monthlyFee,
    planTotalFee: totalFee,
    amountPaid: totalFee,
    paymentMethod: 'Cash',
    status: 'Active',
    emergencyContactName: '',
    emergencyContactPhone: '',
    emergencyContactRelation: '',
    assignedTrainer: '',
    notes: '',
  };
}

export default function MembersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { hasRole } = useAuth();
  const { showToast } = useToast();

  const [members, setMembers] = useState([]);
  const [plans, setPlans] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Add / Edit Modal state
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [form, setForm] = useState(() => createInitialForm([]));
  const [formErrors, setFormErrors] = useState({});
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // View Details Modal state
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewData, setViewData] = useState(null);

  // Renew & Delete state
  const [renewMember, setRenewMember] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const canDelete = hasRole('super_admin', 'manager');

  const fetchAllData = useCallback(async () => {
    try {
      setLoading(true);
      const [membersRes, plansRes, trainersRes] = await Promise.all([
        api.get('/members'),
        api.get('/plans'),
        api.get('/trainers'),
      ]);
      setMembers(Array.isArray(membersRes.data) ? membersRes.data : []);
      setPlans(Array.isArray(plansRes.data) ? plansRes.data : []);
      setTrainers(Array.isArray(trainersRes.data) ? trainersRes.data : []);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load members data', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  // Clean up local object URL preview
  useEffect(() => {
    return () => {
      if (photoPreview && photoPreview.startsWith('blob:')) {
        URL.revokeObjectURL(photoPreview);
      }
    };
  }, [photoPreview]);

  const resetPhotoState = (existingUrl = '') => {
    if (photoPreview && photoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(photoPreview);
    }
    setPhotoFile(null);
    setPhotoPreview(existingUrl);
  };

  const openAddModal = useCallback(
    (availablePlans = plans) => {
      setEditingMember(null);
      setForm(createInitialForm(availablePlans));
      setFormErrors({});
      resetPhotoState('');
      setFormModalOpen(true);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [plans]
  );

  // Support ?add=1 query param to auto-open Add Member modal
  useEffect(() => {
    if (!loading && searchParams.get('add') === '1') {
      openAddModal(plans);
      const next = new URLSearchParams(searchParams);
      next.delete('add');
      setSearchParams(next, { replace: true });
    }
  }, [loading, searchParams, setSearchParams, openAddModal, plans]);

  const openEditModal = (member) => {
    const planId = member.membershipPlan?._id || member.membershipPlan || '';
    const matchedPlan = plans.find((p) => p._id === planId);
    const startStr = toDateInput(member.membershipStartDate) || toDateInput(new Date());
    const expiryStr = toDateInput(member.membershipExpiryDate);
    let derivedCustomDays = 45;
    if (startStr && expiryStr) {
      const diff = Math.round(
        (new Date(expiryStr).getTime() - new Date(startStr).getTime()) / (1000 * 60 * 60 * 24)
      );
      if (diff > 0) derivedCustomDays = diff;
    }

    setEditingMember(member);
    setForm({
      fullName: member.fullName || '',
      mobileNumber: member.mobileNumber || '',
      email: member.email || '',
      gender: member.gender || 'Male',
      dateOfBirth: toDateInput(member.dateOfBirth),
      address: member.address || '',
      joiningDate: toDateInput(member.joiningDate) || toDateInput(new Date()),
      membershipPlan: planId,
      membershipPlanName: member.membershipPlanName || matchedPlan?.name || '',
      customDurationDays: matchedPlan?.isCustom ? derivedCustomDays : matchedPlan?.durationValue || 45,
      membershipStartDate: startStr,
      membershipExpiryDate: expiryStr,
      monthlyMembershipFee: member.monthlyMembershipFee ?? 0,
      planTotalFee: member.planTotalFee ?? 0,
      amountPaid: member.amountPaid ?? 0,
      paymentMethod: 'Cash',
      status: member.status || 'Active',
      emergencyContactName: member.emergencyContact?.name || '',
      emergencyContactPhone: member.emergencyContact?.phone || '',
      emergencyContactRelation: member.emergencyContact?.relation || '',
      assignedTrainer: member.assignedTrainer?._id || member.assignedTrainer || '',
      notes: member.notes || '',
    });
    setFormErrors({});
    resetPhotoState(member.profilePhoto || '');
    setFormModalOpen(true);
  };

  const openViewModal = async (member) => {
    setViewModalOpen(true);
    setViewLoading(true);
    setViewData({ member, payments: [], attendanceLogs: [], renewals: [], totalAttendance: 0 });
    try {
      const res = await api.get(`/members/${member._id}`);
      setViewData(res.data);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load member details', 'error');
    } finally {
      setViewLoading(false);
    }
  };

  const selectedPlan = useMemo(
    () => plans.find((p) => p._id === form.membershipPlan) || null,
    [plans, form.membershipPlan]
  );

  const isCustomPlan = useMemo(() => {
    if (!selectedPlan) return !form.membershipPlan;
    return Boolean(selectedPlan.isCustom) || selectedPlan.name?.toLowerCase().includes('custom');
  }, [selectedPlan, form.membershipPlan]);

  const handlePlanChange = (planId) => {
    const plan = plans.find((p) => p._id === planId);
    if (!plan) {
      setForm((prev) => ({
        ...prev,
        membershipPlan: '',
        membershipPlanName: 'Custom Membership Plan',
        membershipExpiryDate: computeExpiry(prev.membershipStartDate, prev.customDurationDays, 'days'),
      }));
      return;
    }

    const custom = Boolean(plan.isCustom) || plan.name?.toLowerCase().includes('custom');
    const customDays = custom ? plan.durationValue || 45 : form.customDurationDays;
    const nextExpiry = custom
      ? computeExpiry(form.membershipStartDate, customDays, 'days')
      : computeExpiry(form.membershipStartDate, plan.durationValue, plan.durationUnit);
    const nextTotal = Number(plan.price) || 0;
    const nextMonthly = getMonthlyEquivalent(plan);

    setForm((prev) => ({
      ...prev,
      membershipPlan: plan._id,
      membershipPlanName: plan.name,
      customDurationDays: customDays,
      membershipExpiryDate: nextExpiry,
      monthlyMembershipFee: nextMonthly,
      planTotalFee: nextTotal,
      amountPaid: editingMember ? prev.amountPaid : nextTotal,
    }));
  };

  const handleStartDateChange = (newStart) => {
    setForm((prev) => {
      let nextExpiry = prev.membershipExpiryDate;
      if (isCustomPlan) {
        nextExpiry = computeExpiry(newStart, prev.customDurationDays, 'days');
      } else if (selectedPlan) {
        nextExpiry = computeExpiry(newStart, selectedPlan.durationValue, selectedPlan.durationUnit);
      }
      return {
        ...prev,
        membershipStartDate: newStart,
        membershipExpiryDate: nextExpiry,
      };
    });
  };

  const handleCustomDaysChange = (daysVal) => {
    setForm((prev) => ({
      ...prev,
      customDurationDays: daysVal,
      membershipExpiryDate: computeExpiry(prev.membershipStartDate, daysVal, 'days'),
    }));
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (photoPreview && photoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(photoPreview);
    }
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const validateForm = () => {
    const errors = {};
    if (!form.fullName.trim()) {
      errors.fullName = 'Full name is required.';
    }
    const digitsOnly = form.mobileNumber.replace(/\D/g, '');
    if (!form.mobileNumber.trim()) {
      errors.mobileNumber = 'Mobile number is required.';
    } else if (digitsOnly.length < 10) {
      errors.mobileNumber = 'Mobile number must contain at least 10 digits.';
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!form.membershipStartDate) {
      errors.membershipStartDate = 'Start date is required.';
    }
    if (!form.membershipExpiryDate) {
      errors.membershipExpiryDate = 'Expiry date is required.';
    }
    if (Number(form.monthlyMembershipFee) < 0 || Number(form.planTotalFee) < 0 || Number(form.amountPaid) < 0) {
      errors.planTotalFee = 'Fees and payment amounts cannot be negative.';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveMember = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const paymentInfo = computePaymentSummary(form.planTotalFee, form.amountPaid);
      const payload = new FormData();
      payload.append('fullName', form.fullName.trim());
      payload.append('mobileNumber', form.mobileNumber.trim());
      payload.append('email', form.email.trim());
      payload.append('gender', form.gender);
      if (form.dateOfBirth) payload.append('dateOfBirth', form.dateOfBirth);
      payload.append('address', form.address.trim());
      if (form.joiningDate) payload.append('joiningDate', form.joiningDate);
      if (form.membershipPlan) payload.append('membershipPlan', form.membershipPlan);
      payload.append('membershipPlanName', form.membershipPlanName || selectedPlan?.name || 'Custom Membership Plan');
      if (isCustomPlan) {
        payload.append('customDurationDays', String(form.customDurationDays || 30));
      }
      payload.append('membershipStartDate', form.membershipStartDate);
      payload.append('membershipExpiryDate', form.membershipExpiryDate);
      payload.append('monthlyMembershipFee', String(Number(form.monthlyMembershipFee) || 0));
      payload.append('planTotalFee', String(paymentInfo.fee));
      payload.append('amountPaid', String(paymentInfo.paid));
      payload.append('paymentStatus', paymentInfo.paymentStatus);
      payload.append('paymentMethod', form.paymentMethod || 'Cash');
      payload.append('status', form.status);
      payload.append('emergencyContactName', form.emergencyContactName.trim());
      payload.append('emergencyContactPhone', form.emergencyContactPhone.trim());
      payload.append('emergencyContactRelation', form.emergencyContactRelation.trim());
      payload.append('assignedTrainer', form.assignedTrainer || '');
      payload.append('notes', form.notes.trim());

      if (photoFile) {
        payload.append('profilePhotoFile', photoFile);
      } else if (editingMember && !photoPreview) {
        payload.append('profilePhoto', '');
      }

      if (editingMember) {
        await api.put(`/members/${editingMember._id}`, payload);
        showToast(`Updated member ${editingMember.memberId} successfully.`);
      } else {
        const res = await api.post('/members', payload);
        showToast(`Registered ${res.data.fullName} (${res.data.memberId})!`);
      }

      setFormModalOpen(false);
      await fetchAllData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save member', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteMember = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/members/${deleteTarget._id}`);
      showToast(`Member ${deleteTarget.memberId} deleted.`);
      setDeleteTarget(null);
      await fetchAllData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete member', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const statusCounts = useMemo(() => {
    const counts = { all: members.length, Active: 0, Inactive: 0, Expired: 0 };
    for (const m of members) {
      if (counts[m.status] !== undefined) counts[m.status] += 1;
    }
    return counts;
  }, [members]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (!q) return true;
      return (
        m.fullName?.toLowerCase().includes(q) ||
        m.mobileNumber?.toLowerCase().includes(q) ||
        m.memberId?.toLowerCase().includes(q) ||
        m.email?.toLowerCase().includes(q)
      );
    });
  }, [members, search, statusFilter]);

  const paymentPreview = useMemo(
    () => computePaymentSummary(form.planTotalFee, form.amountPaid),
    [form.planTotalFee, form.amountPaid]
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Members Directory
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Manage gym registrations, profiles, trainer assignments, and renewals.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openAddModal(plans)}
          className="btn-primary self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          Add New Member
        </button>
      </div>

      {/* Search & Status Filter Bar */}
      <div className="gym-card rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            className="gym-input pl-10"
            placeholder="Search by name, phone, or GYM-XXXX..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                  active
                    ? 'bg-red-600/20 text-white border-red-500/45 shadow-[0_0_16px_rgba(239,68,68,0.18)]'
                    : 'bg-zinc-900/70 text-zinc-400 border-white/10 hover:text-white hover:bg-white/5'
                }`}
              >
                {tab.label}{' '}
                <span className={`ml-1 ${active ? 'text-red-300' : 'text-zinc-500'}`}>
                  ({statusCounts[tab.key] ?? 0})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="gym-card rounded-2xl p-12 flex flex-col items-center justify-center gap-3">
          <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-zinc-400">Loading gym members...</p>
        </div>
      ) : filteredMembers.length === 0 ? (
        <div className="gym-card rounded-2xl p-12 text-center">
          <Users className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-white">No members found</h3>
          <p className="text-sm text-zinc-400 mt-1">
            {search || statusFilter !== 'all'
              ? 'Try clearing your search or status filter.'
              : 'Get started by registering your first gym member.'}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden lg:block gym-card rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-zinc-950/60 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    <th className="py-3.5 px-4">Member ID</th>
                    <th className="py-3.5 px-4">Member</th>
                    <th className="py-3.5 px-4">Phone</th>
                    <th className="py-3.5 px-4">Plan & Expiry</th>
                    <th className="py-3.5 px-4">Fee / Balance</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {filteredMembers.map((member) => (
                    <tr
                      key={member._id}
                      className="hover:bg-white/[0.025] transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono text-xs font-bold text-red-400 whitespace-nowrap">
                        {member.memberId}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <MemberAvatar
                            name={member.fullName}
                            photo={member.profilePhoto}
                            size="md"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-white truncate">{member.fullName}</p>
                            <p className="text-xs text-zinc-400 truncate">
                              {member.email || 'No email'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-zinc-300 whitespace-nowrap">
                        {member.mobileNumber}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-white">
                          {member.membershipPlanName || member.membershipPlan?.name || 'Custom'}
                        </p>
                        <p className="text-xs text-zinc-400">
                          Exp: {formatDate(member.membershipExpiryDate)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-semibold text-white">
                              {formatCurrency(member.planTotalFee)}
                            </span>
                            {Number(member.remainingBalance) > 0 && (
                              <span className="text-amber-400 font-medium">
                                (Bal: {formatCurrency(member.remainingBalance)})
                              </span>
                            )}
                          </div>
                          <div>
                            <StatusBadge status={member.paymentStatus} />
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={member.status} />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openViewModal(member)}
                            title="View Member"
                            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(member)}
                            title="Edit Member"
                            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenewMember(member)}
                            title="Renew Membership"
                            className="p-2 rounded-lg text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/15 transition-colors cursor-pointer"
                          >
                            <RefreshCw className="w-4 h-4" />
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(member)}
                              title="Delete Member"
                              className="p-2 rounded-lg text-red-400 hover:text-red-300 hover:bg-red-500/15 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile / Tablet Card Layout */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:hidden">
            {filteredMembers.map((member) => (
              <div key={member._id} className="gym-card rounded-2xl p-4 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <MemberAvatar name={member.fullName} photo={member.profilePhoto} size="md" />
                    <div className="min-w-0">
                      <span className="font-mono text-[11px] font-bold text-red-400">
                        {member.memberId}
                      </span>
                      <h3 className="font-bold text-white truncate">{member.fullName}</h3>
                      <p className="text-xs text-zinc-400 truncate">
                        {member.email || 'No email'}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={member.status} />
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs bg-zinc-950/60 p-3 rounded-xl border border-white/5">
                  <div>
                    <p className="text-zinc-500">Phone</p>
                    <p className="font-medium text-zinc-200 mt-0.5">{member.mobileNumber}</p>
                  </div>
                  <div>
                    <p className="text-zinc-500">Plan</p>
                    <p className="font-medium text-zinc-200 mt-0.5 truncate">
                      {member.membershipPlanName || member.membershipPlan?.name}
                    </p>
                  </div>
                  <div>
                    <p className="text-zinc-500">Expiry</p>
                    <p className="font-medium text-zinc-200 mt-0.5">
                      {formatDate(member.membershipExpiryDate)}
                    </p>
                  </div>
                  <div>
                    <p className="text-zinc-500">Fee / Payment</p>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      <span className="font-semibold text-white">
                        {formatCurrency(member.planTotalFee)}
                      </span>
                      <StatusBadge status={member.paymentStatus} />
                    </div>
                  </div>
                </div>

                {Number(member.remainingBalance) > 0 && (
                  <p className="text-xs text-amber-400 font-medium">
                    Remaining Balance: {formatCurrency(member.remainingBalance)}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-1 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => openViewModal(member)}
                    className="btn-secondary !py-1.5 !px-3 text-xs"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(member)}
                    className="btn-secondary !py-1.5 !px-3 text-xs"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setRenewMember(member)}
                    className="btn-secondary !py-1.5 !px-3 text-xs !text-emerald-400 !border-emerald-500/30 hover:!bg-emerald-500/15"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Renew
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(member)}
                      className="p-2 rounded-lg text-red-400 hover:bg-red-500/15 border border-red-500/20 cursor-pointer"
                      title="Delete Member"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Add / Edit Member Modal */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingMember ? `Edit Member • ${editingMember.memberId}` : 'Register New Member'}
        subtitle={
          editingMember
            ? 'Update personal details, membership plan, fees, or trainer assignment.'
            : 'Fill in member registration details, plan selection, and initial fee payment.'
        }
        size="xl"
      >
        <form onSubmit={handleSaveMember} className="space-y-6">
          {/* Profile Photo & ID Section */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 p-4 rounded-xl bg-zinc-950/70 border border-white/10">
            <div className="relative shrink-0">
              {photoPreview ? (
                <img
                  src={photoPreview}
                  alt="Profile preview"
                  className="w-20 h-20 rounded-2xl object-cover border border-red-500/40 bg-zinc-900"
                />
              ) : (
                <MemberAvatar name={form.fullName || 'New Member'} size="lg" />
              )}
              {photoPreview && (
                <button
                  type="button"
                  onClick={() => resetPhotoState('')}
                  title="Remove photo"
                  className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-zinc-900 border border-white/20 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="gym-label">Member ID</label>
                <input
                  type="text"
                  className="gym-input font-mono text-red-400 bg-zinc-900/70 cursor-not-allowed"
                  value={editingMember ? editingMember.memberId : 'Auto-generated'}
                  readOnly
                  disabled
                />
              </div>
              <div>
                <label className="gym-label">Profile Photo</label>
                <label className="btn-secondary w-full justify-center text-xs cursor-pointer">
                  <Upload className="w-4 h-4 text-red-400" />
                  <span>{photoFile ? photoFile.name : 'Upload Photo (JPG / PNG)'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePhotoChange}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Personal Info */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-red-400 mb-3">
              Personal Information
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="gym-label">Full Name *</label>
                <input
                  type="text"
                  className="gym-input"
                  placeholder="e.g. Aarav Malhotra"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  required
                />
                {formErrors.fullName && (
                  <p className="text-xs text-red-400 mt-1">{formErrors.fullName}</p>
                )}
              </div>

              <div>
                <label className="gym-label">Mobile Number *</label>
                <input
                  type="tel"
                  className="gym-input"
                  placeholder="+91 98765 43210"
                  value={form.mobileNumber}
                  onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })}
                  required
                />
                {formErrors.mobileNumber && (
                  <p className="text-xs text-red-400 mt-1">{formErrors.mobileNumber}</p>
                )}
              </div>

              <div>
                <label className="gym-label">Email Address</label>
                <input
                  type="email"
                  className="gym-input"
                  placeholder="member@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
                {formErrors.email && (
                  <p className="text-xs text-red-400 mt-1">{formErrors.email}</p>
                )}
              </div>

              <div>
                <label className="gym-label">Gender *</label>
                <select
                  className="gym-input"
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  required
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="gym-label">Date of Birth</label>
                <input
                  type="date"
                  className="gym-input"
                  value={form.dateOfBirth}
                  onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                />
              </div>

              <div>
                <label className="gym-label">Joining Date</label>
                <input
                  type="date"
                  className="gym-input"
                  value={form.joiningDate}
                  onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <label className="gym-label">Address</label>
                <input
                  type="text"
                  className="gym-input"
                  placeholder="Street, locality, city"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Membership & Fee Details */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-red-400 mb-3">
              Membership Plan & Fees
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="gym-label">Membership Plan</label>
                <select
                  className="gym-input"
                  value={form.membershipPlan}
                  onChange={(e) => handlePlanChange(e.target.value)}
                >
                  {plans.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} — {formatCurrency(p.price)} ({p.durationValue} {p.durationUnit})
                    </option>
                  ))}
                  {plans.length === 0 && <option value="">Custom Membership Plan</option>}
                </select>
              </div>

              {isCustomPlan && (
                <div>
                  <label className="gym-label">Custom Duration (Days)</label>
                  <input
                    type="number"
                    min="1"
                    className="gym-input"
                    value={form.customDurationDays}
                    onChange={(e) => handleCustomDaysChange(e.target.value)}
                    required
                  />
                </div>
              )}

              <div>
                <label className="gym-label">Membership Start Date *</label>
                <input
                  type="date"
                  className="gym-input"
                  value={form.membershipStartDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  required
                />
                {formErrors.membershipStartDate && (
                  <p className="text-xs text-red-400 mt-1">{formErrors.membershipStartDate}</p>
                )}
              </div>

              <div>
                <label className="gym-label">Membership Expiry Date *</label>
                <input
                  type="date"
                  className="gym-input"
                  value={form.membershipExpiryDate}
                  onChange={(e) => setForm({ ...form, membershipExpiryDate: e.target.value })}
                  required
                />
                {formErrors.membershipExpiryDate && (
                  <p className="text-xs text-red-400 mt-1">{formErrors.membershipExpiryDate}</p>
                )}
              </div>

              <div>
                <label className="gym-label">Monthly Fee (₹)</label>
                <input
                  type="number"
                  min="0"
                  className="gym-input"
                  value={form.monthlyMembershipFee}
                  onChange={(e) => setForm({ ...form, monthlyMembershipFee: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="gym-label">Plan Total Fee (₹)</label>
                <input
                  type="number"
                  min="0"
                  className="gym-input"
                  value={form.planTotalFee}
                  onChange={(e) => setForm({ ...form, planTotalFee: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="gym-label">Amount Paid (₹)</label>
                <input
                  type="number"
                  min="0"
                  className="gym-input"
                  value={form.amountPaid}
                  onChange={(e) => setForm({ ...form, amountPaid: e.target.value })}
                />
              </div>

              {!editingMember && (
                <div>
                  <label className="gym-label">Payment Method</label>
                  <select
                    className="gym-input"
                    value={form.paymentMethod}
                    onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Card">Card</option>
                    <option value="Online">Online</option>
                  </select>
                </div>
              )}

              <div>
                <label className="gym-label">Membership Status</label>
                <select
                  className="gym-input"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                  <option value="Expired">Expired</option>
                </select>
              </div>

              <div>
                <label className="gym-label">Assigned Trainer (Optional)</label>
                <select
                  className="gym-input"
                  value={form.assignedTrainer}
                  onChange={(e) => setForm({ ...form, assignedTrainer: e.target.value })}
                >
                  <option value="">No Trainer Assigned</option>
                  {trainers.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.fullName} ({t.specialization})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {formErrors.planTotalFee && (
              <p className="text-xs text-red-400 mt-2">{formErrors.planTotalFee}</p>
            )}

            {/* Payment Preview Strip */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-zinc-900/80 border border-white/10 text-sm">
              <div className="flex items-center gap-3">
                <span className="text-zinc-400">Payment Status Preview:</span>
                <StatusBadge status={paymentPreview.paymentStatus} />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-zinc-400">Remaining Balance:</span>
                <span
                  className={`font-bold ${
                    paymentPreview.remainingBalance > 0 ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                >
                  {formatCurrency(paymentPreview.remainingBalance)}
                </span>
              </div>
            </div>
          </div>

          {/* Emergency Contact */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-red-400 mb-3">
              Emergency Contact & Notes
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="gym-label">Contact Name</label>
                <input
                  type="text"
                  className="gym-input"
                  placeholder="e.g. Rajesh Malhotra"
                  value={form.emergencyContactName}
                  onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })}
                />
              </div>
              <div>
                <label className="gym-label">Contact Phone</label>
                <input
                  type="tel"
                  className="gym-input"
                  placeholder="+91 98765 11111"
                  value={form.emergencyContactPhone}
                  onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })}
                />
              </div>
              <div>
                <label className="gym-label">Relation</label>
                <input
                  type="text"
                  className="gym-input"
                  placeholder="e.g. Father / Spouse"
                  value={form.emergencyContactRelation}
                  onChange={(e) => setForm({ ...form, emergencyContactRelation: e.target.value })}
                />
              </div>
              <div className="sm:col-span-3">
                <label className="gym-label">Notes</label>
                <input
                  type="text"
                  className="gym-input"
                  placeholder="Fitness goals, medical notes, or special requests..."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={() => setFormModalOpen(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting
                ? 'Saving...'
                : editingMember
                ? 'Save Changes'
                : 'Register Member'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Member Details Modal */}
      <Modal
        isOpen={viewModalOpen}
        onClose={() => setViewModalOpen(false)}
        title={viewData?.member?.fullName || 'Member Profile'}
        subtitle={viewData?.member ? `${viewData.member.memberId} • Joined ${formatDate(viewData.member.joiningDate)}` : ''}
        size="xl"
      >
        {viewLoading && !viewData?.member ? (
          <div className="py-12 flex justify-center">
            <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : viewData?.member ? (
          <div className="space-y-6">
            {/* Profile Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-zinc-950/70 border border-white/10">
              <div className="flex items-center gap-4">
                <MemberAvatar
                  name={viewData.member.fullName}
                  photo={viewData.member.profilePhoto}
                  size="lg"
                />
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg font-bold text-white">{viewData.member.fullName}</h3>
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-red-600/20 text-red-400 border border-red-500/30">
                      {viewData.member.memberId}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400 mt-1.5">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-red-400" />
                      {viewData.member.mobileNumber}
                    </span>
                    {viewData.member.email && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-red-400" />
                        {viewData.member.email}
                      </span>
                    )}
                    <span>{viewData.member.gender}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <StatusBadge status={viewData.member.status} />
                <StatusBadge status={viewData.member.paymentStatus} />
              </div>
            </div>

            {/* Key Summary Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-zinc-900/60 border border-white/10 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-400">
                  <Calendar className="w-4 h-4" />
                  Membership Details
                </div>
                <p className="text-sm font-semibold text-white">
                  {viewData.member.membershipPlanName}
                </p>
                <div className="text-xs text-zinc-400 space-y-1">
                  <p>Start: {formatDate(viewData.member.membershipStartDate)}</p>
                  <p>Expiry: {formatDate(viewData.member.membershipExpiryDate)}</p>
                  <p>
                    Total Fee: <span className="text-white font-semibold">{formatCurrency(viewData.member.planTotalFee)}</span>
                  </p>
                  <p>
                    Paid: <span className="text-emerald-400 font-semibold">{formatCurrency(viewData.member.amountPaid)}</span> • Balance:{' '}
                    <span className={viewData.member.remainingBalance > 0 ? 'text-amber-400 font-semibold' : 'text-zinc-300'}>
                      {formatCurrency(viewData.member.remainingBalance)}
                    </span>
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-zinc-900/60 border border-white/10 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-400">
                  <Dumbbell className="w-4 h-4" />
                  Trainer & Attendance
                </div>
                {viewData.member.assignedTrainer ? (
                  <div className="text-xs text-zinc-300 space-y-1">
                    <p className="text-sm font-semibold text-white">
                      {viewData.member.assignedTrainer.fullName}
                    </p>
                    <p className="text-zinc-400">
                      {viewData.member.assignedTrainer.specialization} •{' '}
                      {viewData.member.assignedTrainer.trainerId}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500">No trainer assigned</p>
                )}
                <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                  <span className="text-zinc-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-emerald-400" />
                    Total Check-Ins
                  </span>
                  <span className="text-base font-extrabold text-white">
                    {viewLoading ? '...' : viewData.totalAttendance ?? 0}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-zinc-900/60 border border-white/10 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-400">
                  <ShieldAlert className="w-4 h-4" />
                  Emergency & Bio
                </div>
                <div className="text-xs text-zinc-400 space-y-1">
                  <p>
                    Contact:{' '}
                    <span className="text-zinc-200 font-medium">
                      {viewData.member.emergencyContact?.name || '—'}
                    </span>
                    {viewData.member.emergencyContact?.relation
                      ? ` (${viewData.member.emergencyContact.relation})`
                      : ''}
                  </p>
                  <p>Phone: {viewData.member.emergencyContact?.phone || '—'}</p>
                  <p>DOB: {formatDate(viewData.member.dateOfBirth)}</p>
                  {viewData.member.address && (
                    <p className="flex items-start gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-zinc-500" />
                      <span>{viewData.member.address}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>

            {viewData.member.notes && (
              <div className="px-4 py-3 rounded-xl bg-zinc-950/60 border border-white/10 text-xs text-zinc-300">
                <span className="font-semibold text-zinc-400 uppercase tracking-wider mr-2">Notes:</span>
                {viewData.member.notes}
              </div>
            )}

            {/* Payment History & Renewal History */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl bg-zinc-950/60 border border-white/10 p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white mb-3">
                  <CreditCard className="w-4 h-4 text-red-400" />
                  Payment History ({viewData.payments?.length || 0})
                </div>
                {viewLoading ? (
                  <p className="text-xs text-zinc-500">Loading payments...</p>
                ) : !viewData.payments?.length ? (
                  <p className="text-xs text-zinc-500">No payment records found.</p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {viewData.payments.map((p) => (
                      <div
                        key={p._id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-zinc-900/70 border border-white/5 text-xs"
                      >
                        <div>
                          <p className="font-mono font-semibold text-zinc-200">{p.receiptNumber}</p>
                          <p className="text-zinc-500">
                            {formatDate(p.paymentDate)} • {p.paymentMethod}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-white">{formatCurrency(p.amount)}</p>
                          <StatusBadge status={p.paymentStatus} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-zinc-950/60 border border-white/10 p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white mb-3">
                  <RefreshCw className="w-4 h-4 text-red-400" />
                  Renewal History ({viewData.renewals?.length || 0})
                </div>
                {viewLoading ? (
                  <p className="text-xs text-zinc-500">Loading renewals...</p>
                ) : !viewData.renewals?.length ? (
                  <p className="text-xs text-zinc-500">No renewal history yet.</p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {viewData.renewals.map((r) => (
                      <div
                        key={r._id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-zinc-900/70 border border-white/5 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-white">
                            {r.planName}{' '}
                            <span className="text-[11px] font-medium text-red-400">
                              ({r.renewalType})
                            </span>
                          </p>
                          <p className="text-zinc-500">
                            {formatDate(r.newStartDate)} → {formatDate(r.newExpiryDate)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-white">{formatCurrency(r.fee)}</p>
                          <p className="text-[11px] text-zinc-500">{formatDate(r.createdAt)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Recent Attendance Check-ins */}
            {viewData.attendanceLogs?.length > 0 && (
              <div className="rounded-xl bg-zinc-950/60 border border-white/10 p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white mb-3">
                  <Clock className="w-4 h-4 text-emerald-400" />
                  Recent Attendance Check-Ins
                </div>
                <div className="flex flex-wrap gap-2">
                  {viewData.attendanceLogs.slice(0, 8).map((log) => (
                    <span
                      key={log._id}
                      className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-white/10 text-xs text-zinc-300"
                    >
                      {formatDate(log.checkInTime)} • {formatTime(log.checkInTime)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  const target = viewData.member;
                  setViewModalOpen(false);
                  openEditModal(target);
                }}
                className="btn-secondary"
              >
                <Pencil className="w-4 h-4" />
                Edit Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = viewData.member;
                  setViewModalOpen(false);
                  setRenewMember(target);
                }}
                className="btn-primary"
              >
                <RefreshCw className="w-4 h-4" />
                Renew Membership
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Renew Membership Modal */}
      <RenewMembershipModal
        isOpen={Boolean(renewMember)}
        onClose={() => setRenewMember(null)}
        member={renewMember}
        plans={plans}
        onSuccess={fetchAllData}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteMember}
        loading={deleting}
        title="Delete Member"
        message={
          deleteTarget
            ? `Are you sure you want to permanently delete ${deleteTarget.fullName} (${deleteTarget.memberId})? This will also remove their attendance, payment, and renewal records.`
            : ''
        }
        confirmLabel="Delete Member"
      />
    </div>
  );
}
