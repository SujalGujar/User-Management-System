import React, { useState } from 'react';
import {
  useGetStaffQuery,
  useInviteStaffMutation,
  useUpdateStaffMutation,
  useAdminResetPasswordMutation,
  useDeleteStaffMutation,
  type UserItem,
} from '../store/usersApi';

const ALL_PERMISSIONS = [
  { key: 'users:read', label: 'View Users' },
  { key: 'users:create', label: 'Create Users' },
  { key: 'users:edit', label: 'Edit Users' },
  { key: 'users:delete', label: 'Delete Users' },
];

export const StaffTable: React.FC = () => {
  const { data, isLoading } = useGetStaffQuery();
  const [inviteStaff, { isLoading: isInviting, error: inviteError }] = useInviteStaffMutation();
  const [updateStaff, { isLoading: isUpdating }] = useUpdateStaffMutation();
  const [adminResetPassword] = useAdminResetPasswordMutation();
  const [deleteStaff] = useDeleteStaffMutation();

  const [showInviteModal, setShowInviteModal] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [selectedPerms, setSelectedPerms] = useState<string[]>(['users:read']);
  const [formError, setFormError] = useState<string | null>(null);

  const [editingStaff, setEditingStaff] = useState<UserItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editPerms, setEditPerms] = useState<string[]>([]);

  const [resetTarget, setResetTarget] = useState<UserItem | null>(null);
  const [resetPwd, setResetPwd] = useState('');
  const [confirmResetPwd, setConfirmResetPwd] = useState('');
  const [resetPwdError, setResetPwdError] = useState<string | null>(null);

  const togglePerm = (perm: string, list: string[], setList: (v: string[]) => void) => {
    setList(list.includes(perm) ? list.filter((p) => p !== perm) : [...list, perm]);
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (name.trim().length < 3) {
      setFormError('Staff name must be at least 3 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,6}$/.test(email.trim())) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (selectedPerms.length === 0) {
      setFormError('Select at least one permission.');
      return;
    }
    try {
      await inviteStaff({ name: name.trim(), email: email.trim(), permissions: selectedPerms }).unwrap();
      setName('');
      setEmail('');
      setSelectedPerms(['users:read']);
      setShowInviteModal(false);
    } catch {
      // handled by inviteError
    }
  };

  const startEdit = (s: UserItem) => {
    setEditingStaff(s);
    setEditName(s.name);
    setEditPerms(s.permissions ?? []);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    await updateStaff({
      id: editingStaff.id,
      name: editName,
      permissions: editPerms,
    }).unwrap();
    setEditingStaff(null);
  };

  const openResetModal = (s: UserItem) => {
    setResetTarget(s);
    setResetPwd('');
    setConfirmResetPwd('');
    setResetPwdError(null);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetPwdError(null);
    if (resetPwd.length < 6) {
      setResetPwdError('Password must be at least 6 characters');
      return;
    }
    if (resetPwd !== confirmResetPwd) {
      setResetPwdError('Passwords do not match');
      return;
    }
    await adminResetPassword({
      id: resetTarget.id,
      password: resetPwd,
      confirmPassword: confirmResetPwd,
    }).unwrap();
    setResetTarget(null);
  };

  const handleDelete = async (s: UserItem) => {
    if (!window.confirm(`Remove staff member ${s.email}?`)) return;
    await deleteStaff(s.id);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600" />
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">Staff & Permissions</h3>
          <p className="text-xs text-slate-500">
            Invite staff by email and control what actions they can perform.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowInviteModal(true)}
          className="rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          + Invite Staff
        </button>
      </div>

      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h4 className="text-base font-semibold text-slate-900">Invite Staff Member</h4>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleInvite} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Staff Name *</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Alex Manager"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Staff Email *</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="staff@company.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-2 block text-xs font-medium text-slate-600">Permissions</label>
                <div className="grid grid-cols-2 gap-2">
                  {ALL_PERMISSIONS.map((p) => (
                    <label
                      key={p.key}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 text-xs text-slate-700 cursor-pointer hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={selectedPerms.includes(p.key)}
                        onChange={() => togglePerm(p.key, selectedPerms, setSelectedPerms)}
                        className="rounded text-indigo-600"
                      />
                      {p.label}
                    </label>
                  ))}
                </div>
              </div>
              {(formError || inviteError) && (
                <p className="text-xs text-rose-600">
                  {formError ||
                    (inviteError as { data?: { message?: string } })?.data?.message ||
                    'Failed to send invite.'}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isInviting}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isInviting ? 'Sending Invite...' : 'Send Invite Email'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h4 className="text-base font-semibold text-slate-900">
                Edit Staff: {editingStaff.email}
              </h4>
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Name</label>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-2 block text-xs font-medium text-slate-600">Permissions</label>
                <div className="grid grid-cols-2 gap-2">
                  {ALL_PERMISSIONS.map((p) => (
                    <label
                      key={p.key}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 text-xs text-slate-700 cursor-pointer hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={editPerms.includes(p.key)}
                        onChange={() => togglePerm(p.key, editPerms, setEditPerms)}
                        className="rounded text-indigo-600"
                      />
                      {p.label}
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingStaff(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isUpdating ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h4 className="text-base font-semibold text-slate-900">
                Reset Password: {resetTarget.name}
              </h4>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleResetPassword} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">New Password</label>
                <input
                  type="password"
                  value={resetPwd}
                  onChange={(e) => setResetPwd(e.target.value)}
                  placeholder="Min 6 characters"
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Confirm Password</label>
                <input
                  type="password"
                  value={confirmResetPwd}
                  onChange={(e) => setConfirmResetPwd(e.target.value)}
                  placeholder="Re-enter password"
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              {resetPwdError && <p className="text-xs text-rose-600">{resetPwdError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Staff</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Permissions</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {data?.data.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-xs text-slate-400">
                  No staff members invited yet.
                </td>
              </tr>
            )}
            {data?.data.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-slate-900">{s.name}</td>
                <td className="px-4 py-3 text-slate-600">{s.email}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {(s.permissions ?? []).map((perm) => (
                      <span
                        key={perm}
                        className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700"
                      >
                        {perm}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      onClick={() => openResetModal(s)}
                      title="Reset Password"
                      aria-label="Reset Password"
                      className="rounded-md border border-amber-200 bg-amber-50 p-1.5 text-amber-700 hover:bg-amber-100"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                      </svg>
                    </button>
                    <button
                      onClick={() => startEdit(s)}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(s)}
                      className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
