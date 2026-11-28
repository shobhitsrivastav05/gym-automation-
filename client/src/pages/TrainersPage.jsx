import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Check,
  Clock,
  Dumbbell,
  Edit2,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import MemberAvatar from '../components/MemberAvatar';
import { formatCurrency } from '../utils/exportHelpers';

const AVAILABILITY_OPTIONS = ['Available', 'In Session', 'On Leave', 'Off Duty'];

const emptyForm = {
  fullName: '',
  email: '',
  phone: '',
  specialization: '',
  salary: '',
  availability: 'Available',
  shiftSchedule: 'Mon - Sat, 6:00 AM - 2:00 PM',
  experienceYears: '1',
  bio: '',
  assignedMembers: [],
};

export default function TrainersPage() {
  const { hasRole } = useAuth();
  const { showToast } = useToast();
  const canManage = hasRole('super_admin', 'manager');

  const [trainers, setTrainers] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTrainer, setEditingTrainer] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [memberChecklistQuery, setMemberChecklistQuery] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [trainersRes, membersRes] = await Promise.all([
        api.get('/trainers', {
          params: { search, availability: availabilityFilter },
        }),
        api.get('/members'),
      ]);
      setTrainers(Array.isArray(trainersRes.data) ? trainersRes.data : []);
      setMembers(Array.isArray(membersRes.data) ? membersRes.data : []);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load trainers', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, availabilityFilter, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchData]);

  const openAddModal = () => {
    setEditingTrainer(null);
    setForm(emptyForm);
    setMemberChecklistQuery('');
    setModalOpen(true);
  };

  const openEditModal = (trainer) => {
    setEditingTrainer(trainer);
    setForm({
      fullName: trainer.fullName || '',
      email: trainer.email || '',
      phone: trainer.phone || '',
      specialization: trainer.specialization || '',
      salary: trainer.salary !== undefined ? String(trainer.salary) : '',
      availability: trainer.availability || 'Available',
      shiftSchedule: trainer.shiftSchedule || 'Mon - Sat, 6:00 AM - 2:00 PM',
      experienceYears:
        trainer.experienceYears !== undefined ? String(trainer.experienceYears) : '1',
      bio: trainer.bio || '',
      assignedMembers: (trainer.assignedMembers || []).map((m) => m._id || m),
    });
    setMemberChecklistQuery('');
    setModalOpen(true);
  };

  const toggleMemberAssignment = (memberId) => {
    setForm((prev) => {
      const exists = prev.assignedMembers.includes(memberId);
      return {
        ...prev,
        assignedMembers: exists
          ? prev.assignedMembers.filter((id) => id !== memberId)
          : [...prev.assignedMembers, memberId],
      };
    });
  };

  const handleSaveTrainer = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = {
        fullName: form.fullName,
        email: form.email,
        phone: form.phone,
        specialization: form.specialization,
        salary: Number(form.salary),
        availability: form.availability,
        shiftSchedule: form.shiftSchedule,
        experienceYears: Number(form.experienceYears) || 1,
        bio: form.bio,
        assignedMembers: form.assignedMembers,
      };

      if (editingTrainer) {
        await api.put(`/trainers/${editingTrainer._id}`, payload);
        showToast(`Trainer ${form.fullName} updated`);
      } else {
        await api.post('/trainers', payload);
        showToast(`Trainer ${form.fullName} added`);
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to save trainer', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await api.delete(`/trainers/${deleteTarget._id}`);
      showToast(`Trainer ${deleteTarget.fullName} removed`);
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete trainer', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const filteredChecklistMembers = members.filter((m) => {
    if (!memberChecklistQuery.trim()) return true;
    const q = memberChecklistQuery.trim().toLowerCase();
    return (
      m.fullName?.toLowerCase().includes(q) ||
      m.memberId?.toLowerCase().includes(q) ||
      m.membershipPlanName?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
            <Dumbbell className="w-6 h-6 text-red-500" />
            Trainers & Coaching Staff
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Manage personal trainers, schedules, availability, and member coaching assignments.
          </p>
        </div>

        {canManage && (
          <button type="button" onClick={openAddModal} className="btn-primary self-start sm:self-auto">
            <Plus className="w-4 h-4" />
            Add Trainer
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="gym-card rounded-2xl p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by trainer name, ID, or specialization..."
              className="gym-input pl-10"
            />
          </div>
          <select
            value={availabilityFilter}
            onChange={(e) => setAvailabilityFilter(e.target.value)}
            className="gym-input"
          >
            <option value="all">All Availability</option>
            {AVAILABILITY_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Trainer Cards Grid */}
      {loading ? (
        <div className="gym-card rounded-2xl p-12 flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : trainers.length === 0 ? (
        <div className="gym-card rounded-2xl p-12 text-center">
          <Dumbbell className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
          <p className="text-sm font-semibold text-zinc-300">No trainers found</p>
          <p className="text-xs text-zinc-500 mt-1">
            Try adjusting your search or add a new trainer to the roster.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {trainers.map((trainer) => {
            const assigned = trainer.assignedMembers || [];
            return (
              <div
                key={trainer._id}
                className="gym-card rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-4">
                  {/* Top Row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <MemberAvatar name={trainer.fullName} size="md" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-mono font-semibold text-red-400">
                            {trainer.trainerId}
                          </span>
                          <span className="text-zinc-600">•</span>
                          <span className="text-[11px] text-zinc-400">
                            {trainer.experienceYears || 1} yr exp
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-white truncate">
                          {trainer.fullName}
                        </h3>
                      </div>
                    </div>
                    <StatusBadge status={trainer.availability} />
                  </div>

                  {/* Specialization & Salary */}
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-zinc-950/70 border border-white/10 px-3.5 py-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <Award className="w-4 h-4 text-red-400 shrink-0" />
                      <span className="text-xs font-semibold text-zinc-200 truncate">
                        {trainer.specialization}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-emerald-400 shrink-0">
                      {formatCurrency(trainer.salary)}/mo
                    </span>
                  </div>

                  {/* Contact & Shift */}
                  <div className="space-y-1.5 text-xs text-zinc-300">
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      <span>{trainer.phone}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      <span className="truncate">{trainer.email}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      <span className="truncate">{trainer.shiftSchedule}</span>
                    </div>
                  </div>

                  {/* Assigned Members Pills */}
                  <div className="pt-2 border-t border-white/10">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-zinc-500" />
                        Assigned Members
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-zinc-800 text-zinc-200 border border-white/10">
                        {assigned.length}
                      </span>
                    </div>
                    {assigned.length === 0 ? (
                      <p className="text-xs text-zinc-500 italic">No members assigned yet</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {assigned.map((m) => (
                          <span
                            key={m._id || m}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-zinc-900 text-zinc-200 border border-white/10"
                          >
                            <span>{m.fullName || 'Member'}</span>
                            {m.memberId && (
                              <span className="text-zinc-500 font-mono">({m.memberId})</span>
                            )}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                {canManage && (
                  <div className="flex items-center gap-2 pt-3 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => openEditModal(trainer)}
                      className="btn-secondary flex-1 py-2 text-xs"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      Edit & Assign
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(trainer)}
                      className="px-3 py-2 rounded-lg text-xs font-semibold bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/25 transition-colors cursor-pointer"
                      aria-label={`Delete ${trainer.fullName}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Trainer Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTrainer ? `Edit Trainer (${editingTrainer.trainerId})` : 'Add New Trainer'}
        subtitle="Configure trainer profile, shift schedule, and assigned gym members."
        size="lg"
      >
        <form onSubmit={handleSaveTrainer} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="gym-label">Full Name *</label>
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                placeholder="e.g. Vikram Rathore"
                className="gym-input"
                required
              />
            </div>

            <div>
              <label className="gym-label">Specialization *</label>
              <input
                type="text"
                value={form.specialization}
                onChange={(e) => setForm((p) => ({ ...p, specialization: e.target.value }))}
                placeholder="e.g. Strength & Conditioning"
                className="gym-input"
                required
              />
            </div>

            <div>
              <label className="gym-label">Email *</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="trainer@ironpulse.fit"
                className="gym-input"
                required
              />
            </div>

            <div>
              <label className="gym-label">Phone Number *</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="+91 98765 43210"
                className="gym-input"
                required
              />
            </div>

            <div>
              <label className="gym-label">Monthly Salary (₹) *</label>
              <input
                type="number"
                min="0"
                value={form.salary}
                onChange={(e) => setForm((p) => ({ ...p, salary: e.target.value }))}
                placeholder="35000"
                className="gym-input"
                required
              />
            </div>

            <div>
              <label className="gym-label">Availability</label>
              <select
                value={form.availability}
                onChange={(e) => setForm((p) => ({ ...p, availability: e.target.value }))}
                className="gym-input"
              >
                {AVAILABILITY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="gym-label">Shift Schedule</label>
              <input
                type="text"
                value={form.shiftSchedule}
                onChange={(e) => setForm((p) => ({ ...p, shiftSchedule: e.target.value }))}
                placeholder="Mon - Sat, 6:00 AM - 2:00 PM"
                className="gym-input"
              />
            </div>

            <div>
              <label className="gym-label">Experience (Years)</label>
              <input
                type="number"
                min="0"
                value={form.experienceYears}
                onChange={(e) => setForm((p) => ({ ...p, experienceYears: e.target.value }))}
                className="gym-input"
              />
            </div>
          </div>

          <div>
            <label className="gym-label">Bio / Notes</label>
            <textarea
              rows={2}
              value={form.bio}
              onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
              placeholder="Certifications, coaching focus, or notes..."
              className="gym-input resize-none"
            />
          </div>

          {/* Multi-select Member Assignment Checklist */}
          <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                  Assign Members ({form.assignedMembers.length} selected)
                </p>
                <p className="text-[11px] text-zinc-500">
                  Check members to assign them to this trainer.
                </p>
              </div>
              <input
                type="text"
                value={memberChecklistQuery}
                onChange={(e) => setMemberChecklistQuery(e.target.value)}
                placeholder="Filter members..."
                className="gym-input sm:w-52 py-1.5 text-xs"
              />
            </div>

            <div className="max-h-48 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
              {filteredChecklistMembers.length === 0 ? (
                <p className="text-xs text-zinc-500 col-span-2 py-4 text-center">
                  No matching members found.
                </p>
              ) : (
                filteredChecklistMembers.map((member) => {
                  const checked = form.assignedMembers.includes(member._id);
                  const otherTrainer =
                    member.assignedTrainer &&
                    member.assignedTrainer._id !== editingTrainer?._id
                      ? member.assignedTrainer.fullName
                      : null;

                  return (
                    <button
                      type="button"
                      key={member._id}
                      onClick={() => toggleMemberAssignment(member._id)}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                        checked
                          ? 'bg-red-600/15 border-red-500/40 text-white'
                          : 'bg-zinc-900/70 border-white/10 text-zinc-300 hover:border-white/20'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{member.fullName}</p>
                        <p className="text-[11px] text-zinc-400 truncate">
                          {member.memberId} • {member.status}
                          {otherTrainer ? ` • Currently: ${otherTrainer}` : ''}
                        </p>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                          checked
                            ? 'bg-red-600 border-red-500 text-white'
                            : 'border-white/20 bg-zinc-950'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/10">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editingTrainer ? 'Update Trainer' : 'Create Trainer'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Remove Trainer"
        message={
          deleteTarget
            ? `Are you sure you want to remove ${deleteTarget.fullName} (${deleteTarget.trainerId})? Assigned members will be unassigned.`
            : ''
        }
        confirmLabel="Remove Trainer"
        loading={deleting}
      />
    </div>
  );
}
