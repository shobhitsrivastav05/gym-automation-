import { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  UserPlus,
  Edit3,
  Trash2,
  Power,
  Lock,
  Mail,
  Phone,
  Eye,
  EyeOff,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import StatusBadge from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import MemberAvatar from '../components/MemberAvatar';
import { formatDate, formatTime } from '../utils/exportHelpers';

const ROLE_OPTIONS = [
  { value: 'super_admin', label: 'Super Admin' },
  { value: 'manager', label: 'Manager' },
  { value: 'staff', label: 'Front Desk Staff' },
];

function getRoleBadge(role) {
  if (role === 'super_admin') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-500/15 text-red-400 border border-red-500/30">
        Super Admin
      </span>
    );
  }
  if (role === 'manager') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-500/15 text-sky-400 border border-sky-500/30">
        Manager
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-zinc-700/40 text-zinc-300 border border-zinc-600/40">
      Staff
    </span>
  );
}

const INITIAL_ADD_FORM = {
  name: '',
  email: '',
  password: '',
  role: 'staff',
  phone: '',
};

export default function SecurityPage() {
  const { user: currentUser, hasRole } = useAuth();
  const { showToast } = useToast();
  const isSuperAdmin = hasRole('super_admin');

  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);

  // Add Staff Modal
  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState(INITIAL_ADD_FORM);
  const [showAddPassword, setShowAddPassword] = useState(false);
  const [savingAdd, setSavingAdd] = useState(false);

  // Edit Staff Modal
  const [editingStaff, setEditingStaff] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', role: 'staff', phone: '', isActive: true });
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete Staff ConfirmDialog
  const [deletingStaff, setDeletingStaff] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadStaff = useCallback(async () => {
    try {
      const res = await api.get('/auth/staff');
      setStaffList(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load staff accounts', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  const currentUserId = currentUser?.id || currentUser?._id;

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    if (addForm.password.length < 6) {
      showToast('Password must be at least 6 characters.', 'error');
      return;
    }
    setSavingAdd(true);
    try {
      await api.post('/auth/staff', addForm);
      showToast(`Staff account created for ${addForm.name}.`);
      setAddOpen(false);
      setAddForm(INITIAL_ADD_FORM);
      await loadStaff();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to create staff account', 'error');
    } finally {
      setSavingAdd(false);
    }
  };

  const openEditModal = (staff) => {
    setEditingStaff(staff);
    setEditForm({
      name: staff.name || '',
      role: staff.role || 'staff',
      phone: staff.phone || '',
      isActive: Boolean(staff.isActive),
    });
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingStaff) return;
    setSavingEdit(true);
    try {
      await api.patch(`/auth/staff/${editingStaff._id}`, editForm);
      showToast(`Updated account for ${editForm.name}.`);
      setEditingStaff(null);
      await loadStaff();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update staff account', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleActive = async (staff) => {
    const nextState = !staff.isActive;
    try {
      await api.patch(`/auth/staff/${staff._id}`, { isActive: nextState });
      showToast(
        `${staff.name} is now ${nextState ? 'Active' : 'Disabled'}.`,
        nextState ? 'success' : 'info'
      );
      await loadStaff();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to change account status', 'error');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingStaff) return;
    setDeleting(true);
    try {
      await api.delete(`/auth/staff/${deletingStaff._id}`);
      showToast(`Deleted staff account for ${deletingStaff.name}.`);
      setDeletingStaff(null);
      await loadStaff();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete staff account', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white flex items-center gap-2.5">
            <ShieldCheck className="w-7 h-7 text-red-500" />
            Staff &amp; Security Control
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Manage RBAC roles, staff logins, and account access permissions.
          </p>
        </div>

        {isSuperAdmin ? (
          <button
            type="button"
            onClick={() => {
              setAddForm(INITIAL_ADD_FORM);
              setShowAddPassword(false);
              setAddOpen(true);
            }}
            className="btn-primary"
          >
            <UserPlus className="w-4 h-4" />
            Add Staff Account
          </button>
        ) : (
          <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-900 border border-white/10 text-xs font-semibold text-zinc-400">
            <Lock className="w-3.5 h-3.5 text-amber-400" />
            Read-Only View (Super Admin required to modify)
          </span>
        )}
      </div>

      {/* Staff Accounts Table Card */}
      <div className="gym-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-zinc-400">Loading staff directory...</p>
          </div>
        ) : staffList.length === 0 ? (
          <div className="py-16 text-center text-sm text-zinc-500">
            No staff accounts found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-zinc-950/60 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  <th className="py-3.5 px-5">Staff Member</th>
                  <th className="py-3.5 px-4">Email &amp; Phone</th>
                  <th className="py-3.5 px-4">Role</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Last Login</th>
                  {isSuperAdmin && <th className="py-3.5 px-5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                {staffList.map((staff) => {
                  const isSelf = String(staff._id) === String(currentUserId);
                  return (
                    <tr key={staff._id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3">
                          <MemberAvatar name={staff.name} size="sm" />
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-white">{staff.name}</p>
                              {isSelf && (
                                <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-white/10 text-zinc-300">
                                  You
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-zinc-500">
                              Created {formatDate(staff.createdAt)}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="space-y-0.5">
                          <p className="text-zinc-200 flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-zinc-500" />
                            {staff.email}
                          </p>
                          <p className="text-xs text-zinc-500 flex items-center gap-1.5">
                            <Phone className="w-3 h-3 text-zinc-600" />
                            {staff.phone || 'Not provided'}
                          </p>
                        </div>
                      </td>

                      <td className="py-4 px-4">{getRoleBadge(staff.role)}</td>

                      <td className="py-4 px-4">
                        <StatusBadge
                          status={staff.isActive ? 'active' : 'inactive'}
                          label={staff.isActive ? 'Active' : 'Disabled'}
                        />
                      </td>

                      <td className="py-4 px-4 text-xs text-zinc-400 whitespace-nowrap">
                        {staff.lastLogin ? (
                          <div>
                            <p className="text-zinc-200">{formatDate(staff.lastLogin)}</p>
                            <p className="text-zinc-500">{formatTime(staff.lastLogin)}</p>
                          </div>
                        ) : (
                          <span className="text-zinc-500">Never</span>
                        )}
                      </td>

                      {isSuperAdmin && (
                        <td className="py-4 px-5">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(staff)}
                              title="Edit staff account"
                              className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/10 transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              disabled={isSelf && staff.isActive}
                              onClick={() => handleToggleActive(staff)}
                              title={
                                isSelf && staff.isActive
                                  ? 'Cannot deactivate your own account'
                                  : staff.isActive
                                  ? 'Disable account'
                                  : 'Activate account'
                              }
                              className={`p-2 rounded-lg border transition-colors ${
                                isSelf && staff.isActive
                                  ? 'bg-zinc-900/50 text-zinc-600 border-white/5 cursor-not-allowed'
                                  : staff.isActive
                                  ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border-amber-500/25 cursor-pointer'
                                  : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border-emerald-500/25 cursor-pointer'
                              }`}
                            >
                              <Power className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              disabled={isSelf}
                              onClick={() => setDeletingStaff(staff)}
                              title={
                                isSelf ? 'Cannot delete your own logged-in account' : 'Delete staff account'
                              }
                              className={`p-2 rounded-lg border transition-colors ${
                                isSelf
                                  ? 'bg-zinc-900/50 text-zinc-600 border-white/5 cursor-not-allowed'
                                  : 'bg-red-500/10 hover:bg-red-500/20 text-red-400 border-red-500/25 cursor-pointer'
                              }`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Staff Modal */}
      <Modal
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Staff Account"
        subtitle="Create a new login for a Super Admin, Manager, or Front Desk Staff member."
        size="md"
      >
        <form onSubmit={handleAddSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="gym-label">Full Name</label>
              <input
                type="text"
                className="gym-input"
                placeholder="e.g. Rohan Sharma"
                value={addForm.name}
                onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="gym-label">Role</label>
              <select
                className="gym-input"
                value={addForm.role}
                onChange={(e) => setAddForm({ ...addForm, role: e.target.value })}
              >
                {ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="gym-label">Email Address</label>
              <input
                type="email"
                className="gym-input"
                placeholder="rohan@ironpulse.gym"
                value={addForm.email}
                onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="gym-label">Phone Number</label>
              <input
                type="tel"
                className="gym-input"
                placeholder="e.g. +91 9876543210"
                value={addForm.phone}
                onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="gym-label">Initial Password</label>
            <div className="relative">
              <input
                type={showAddPassword ? 'text' : 'password'}
                className="gym-input !pr-10"
                placeholder="Minimum 6 characters"
                value={addForm.password}
                onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                required
              />
              <button
                type="button"
                onClick={() => setShowAddPassword((prev) => !prev)}
                aria-label={showAddPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 cursor-pointer"
              >
                {showAddPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setAddOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={savingAdd} className="btn-primary">
              {savingAdd ? 'Creating...' : 'Create Staff Account'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Staff Modal */}
      <Modal
        isOpen={Boolean(editingStaff)}
        onClose={() => setEditingStaff(null)}
        title="Edit Staff Account"
        subtitle={editingStaff ? `${editingStaff.email}` : ''}
        size="md"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <div>
            <label className="gym-label">Full Name</label>
            <input
              type="text"
              className="gym-input"
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="gym-label">Role</label>
              <select
                className="gym-input"
                value={editForm.role}
                onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
              >
                {ROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="gym-label">Phone Number</label>
              <input
                type="tel"
                className="gym-input"
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
              />
            </div>
          </div>

          <div className="flex items-center justify-between p-3.5 rounded-xl bg-zinc-900/80 border border-white/10">
            <div>
              <p className="text-sm font-semibold text-white">Account Active Status</p>
              <p className="text-xs text-zinc-400">
                Disabled accounts cannot sign in to IronPulse.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={editForm.isActive}
                disabled={
                  editingStaff && String(editingStaff._id) === String(currentUserId) && editForm.isActive
                }
                onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                className="w-4 h-4 accent-red-600 rounded cursor-pointer"
              />
              <span className="text-xs font-semibold text-zinc-200">
                {editForm.isActive ? 'Active' : 'Disabled'}
              </span>
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setEditingStaff(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={savingEdit} className="btn-primary">
              {savingEdit ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deletingStaff)}
        onClose={() => setDeletingStaff(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete Staff Account"
        message={
          deletingStaff
            ? `Are you sure you want to permanently delete "${deletingStaff.name}" (${deletingStaff.email})? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Account"
        loading={deleting}
      />
    </div>
  );
}
