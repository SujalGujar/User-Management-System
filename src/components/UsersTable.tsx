import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import type { RootState } from '../store/store';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  useGetUsersQuery,
  useCreateUserMutation,
  useUpdateUserMutation,
  useDeleteUserMutation,
  useAdminResetPasswordMutation,
  type UserItem,
} from '../store/usersApi';
import { AvatarCropper } from './AvatarCropper';

const max100Words = (val?: string) =>
  !val || val.trim().split(/\s+/).filter(Boolean).length <= 100;

const userFormSchema = z.object({
  // Step 1 – Account Information
  name: z.string().trim().min(3, 'Full Name must be at least 3 characters').max(80),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address')
    .regex(/^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,6}$/, 'Please enter a valid email domain (e.g. .com, .in)'),
  mobile: z
    .string()
    .trim()
    .regex(/^[789]\d{9}$/, 'Mobile must be 10 digits starting with 7, 8, or 9'),
  username: z.string().trim().min(3, 'Min 3 characters').max(40).optional().or(z.literal('')),
  accountType: z.enum(['PERSONAL', 'BUSINESS', 'ENTERPRISE']),
  // Step 2 – Profile & Address
  dob: z
    .string()
    .refine((val) => !val || val <= new Date().toISOString().split('T')[0], {
      message: 'Date of birth cannot be in the future',
    })
    .optional()
    .or(z.literal('')),
  gender: z.string().optional().or(z.literal('')),
  bio: z
    .string()
    .trim()
    .refine(max100Words, 'Bio must be 100 words or less')
    .optional()
    .or(z.literal('')),
  address: z
    .string()
    .trim()
    .refine(max100Words, 'Address must be 100 words or less')
    .optional()
    .or(z.literal('')),
  city: z.string().trim().max(80).optional().or(z.literal('')),
  state: z.string().trim().max(80).optional().or(z.literal('')),
  country: z.string().trim().max(80).optional().or(z.literal('')),
  pincode: z.string().trim().max(12).optional().or(z.literal('')),
  // Edit-only fields
  role: z.enum(['USER', 'STAFF', 'ADMIN']).optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
});

type UserFormValues = z.infer<typeof userFormSchema>;

export const UsersTable: React.FC = () => {
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const currentUserId = currentUser?.id ?? '';
  const isAdmin = currentUser?.role === 'ADMIN';
  const perms = currentUser?.permissions ?? [];
  const canCreate = isAdmin || perms.includes('users:create');
  const canEdit = isAdmin || perms.includes('users:edit');
  const canDelete = isAdmin || perms.includes('users:delete');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [viewingUser, setViewingUser] = useState<UserItem | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [permError, setPermError] = useState<string | null>(null);
  const [resetTarget, setResetTarget] = useState<UserItem | null>(null);
  const [resetPwd, setResetPwd] = useState('');
  const [confirmResetPwd, setConfirmResetPwd] = useState('');
  const [resetPwdError, setResetPwdError] = useState<string | null>(null);

  const { data, isLoading, isError } = useGetUsersQuery({ page, limit: 10, search });
  const [createUser, { isLoading: isCreating, error: createError }] = useCreateUserMutation();
  const [updateUser, { isLoading: isUpdating }] = useUpdateUserMutation();
  const [deleteUser] = useDeleteUserMutation();
  const [adminResetPassword] = useAdminResetPasswordMutation();

  const {
    register,
    handleSubmit,
    trigger,
    reset,
    formState: { errors },
  } = useForm<UserFormValues>({
    resolver: zodResolver(userFormSchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: { accountType: 'PERSONAL', role: 'USER', status: 'ACTIVE' },
  });

  const openCreateModal = () => {
    if (!canCreate) {
      setPermError('Permission required: You do not have permission to create users.');
      return;
    }
    setPermError(null);
    setEditingUser(null);
    setAvatarUrl('');
    setStep(1);
    reset({
      name: '',
      email: '',
      mobile: '',
      username: '',
      accountType: 'PERSONAL',
      dob: '',
      gender: '',
      bio: '',
      address: '',
      city: '',
      state: '',
      country: '',
      pincode: '',
      role: 'USER',
      status: 'ACTIVE',
    });
    setModalMode('create');
  };

  const openEditModal = (u: UserItem) => {
    if (!canEdit) {
      setPermError('Permission required: You do not have permission to edit users.');
      return;
    }
    setPermError(null);
    setEditingUser(u);
    setAvatarUrl(u.avatarUrl ?? '');
    setStep(1);
    reset({
      name: u.name,
      email: u.email,
      mobile: u.mobile ?? '',
      username: u.username ?? '',
      accountType: (u.accountType as 'PERSONAL' | 'BUSINESS' | 'ENTERPRISE') ?? 'PERSONAL',
      dob: u.dob ?? '',
      gender: u.gender ?? '',
      bio: u.bio ?? '',
      address: u.address ?? '',
      city: u.city ?? '',
      state: u.state ?? '',
      country: u.country ?? '',
      pincode: u.pincode ?? '',
      role: u.role,
      status: u.status,
    });
    setModalMode('edit');
  };

  const closeModal = () => {
    setModalMode(null);
    setEditingUser(null);
    setStep(1);
    setAvatarUrl('');
  };

  const handleNextStep = async () => {
    const valid = await trigger(['name', 'email', 'mobile', 'username', 'accountType']);
    if (valid) setStep(2);
  };

  const onSubmitForm = async (values: UserFormValues) => {
    try {
      if (modalMode === 'create') {
        await createUser({
          ...values,
          role: 'USER',
          avatarUrl: avatarUrl || undefined,
        }).unwrap();
      } else if (modalMode === 'edit' && editingUser) {
        await updateUser({
          id: editingUser.id,
          name: values.name,
          email: values.email,
          mobile: values.mobile,
          username: values.username,
          accountType: values.accountType,
          dob: values.dob,
          gender: values.gender,
          bio: values.bio,
          address: values.address,
          city: values.city,
          state: values.state,
          country: values.country,
          pincode: values.pincode,
          role: values.role,
          status: values.status,
          avatarUrl: avatarUrl || undefined,
        }).unwrap();
      }
      closeModal();
    } catch {
      // handled by RTK Query error state
    }
  };

  const handleDelete = async (u: UserItem) => {
    if (!canDelete) {
      setPermError('Permission required: You do not have permission to delete users.');
      return;
    }
    setPermError(null);
    if (!window.confirm(`Delete user ${u.email}? This cannot be undone.`)) return;
    await deleteUser(u.id);
  };

  if (isLoading) {
    return (
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm animate-pulse">
        <div className="flex items-center justify-between">
          <div className="h-6 w-48 rounded bg-slate-200" />
          <div className="h-9 w-28 rounded-lg bg-slate-200" />
        </div>
        <div className="space-y-3 pt-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="flex items-center justify-between rounded-xl border border-slate-100 p-3">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-slate-200" />
                <div className="space-y-1.5">
                  <div className="h-3.5 w-32 rounded bg-slate-200" />
                  <div className="h-3 w-44 rounded bg-slate-100" />
                </div>
              </div>
              <div className="h-6 w-20 rounded bg-slate-200" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        Unable to load users (Admin role required).
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">Admin Dashboard — All Users</h3>
          <p className="text-xs text-slate-500">Total users: {data?.meta.total ?? 0}</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <input
            type="search"
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none sm:w-60"
          />
          <button
            type="button"
            onClick={openCreateModal}
            className="w-full rounded-lg bg-indigo-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-indigo-700 sm:w-auto"
          >
            + Add User
          </button>
        </div>
      </div>

      {permError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86l-7.4 12.82A2 2 0 004.62 19.5h14.76a2 2 0 001.73-2.82l-7.4-12.82a2 2 0 00-3.42 0z" />
              </svg>
            </div>
            <h4 className="text-base font-semibold text-slate-900">Permission Required</h4>
            <p className="mt-1 text-sm text-rose-600">{permError}</p>
            <button
              type="button"
              onClick={() => setPermError(null)}
              className="mt-5 w-full rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Create / Edit Multi-Step Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h4 className="text-base font-semibold text-slate-900">
                  {modalMode === 'create' ? 'Create New User' : `Edit User: ${editingUser?.email}`}
                </h4>
                <p className="text-xs text-slate-500">
                  Step {step} of 2 — {step === 1 ? 'Account Information' : 'Profile & Address'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <div className="mb-5 flex gap-2">
              <div className={`h-1.5 flex-1 rounded-full ${step >= 1 ? 'bg-indigo-600' : 'bg-slate-200'}`} />
              <div className={`h-1.5 flex-1 rounded-full ${step === 2 ? 'bg-indigo-600' : 'bg-slate-200'}`} />
            </div>

            <form onSubmit={handleSubmit(onSubmitForm)} autoComplete="off" className="space-y-3">
              {step === 1 ? (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">Full Name *</label>
                    <input
                      {...register('name')}
                      placeholder="Jane Doe"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                    {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">Email *</label>
                    <input
                      {...register('email')}
                      type="email"
                      autoComplete="off"
                      placeholder="jane@example.com"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                    {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Mobile Number * (10 digits starting with 7, 8, or 9)
                    </label>
                    <input
                      {...register('mobile')}
                      type="tel"
                      maxLength={10}
                      autoComplete="off"
                      placeholder="9876543210"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                    {errors.mobile && <p className="mt-1 text-xs text-rose-600">{errors.mobile.message}</p>}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Username (Optional)
                      </label>
                      <input
                        {...register('username')}
                        autoComplete="off"
                        placeholder="janedoe"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                      />
                      {errors.username && (
                        <p className="mt-1 text-xs text-rose-600">{errors.username.message}</p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Account Type *
                      </label>
                      <select
                        {...register('accountType')}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                      >
                        <option value="PERSONAL">Personal</option>
                        <option value="BUSINESS">Business</option>
                        <option value="ENTERPRISE">Enterprise</option>
                      </select>
                    </div>
                  </div>

                  {modalMode === 'edit' && (
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">Role</label>
                      <select
                        {...register('role')}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                      >
                        <option value="USER">USER</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-3">
                    <button
                      type="button"
                      onClick={closeModal}
                      className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleNextStep}
                      className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                    >
                      Next →
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Profile Image (Optional)
                    </label>
                    <AvatarCropper
                      userId={currentUserId}
                      currentUrl={avatarUrl}
                      onUploaded={setAvatarUrl}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Date of Birth
                      </label>
                      <input
                        {...register('dob')}
                        type="date"
                        max={new Date().toISOString().split('T')[0]}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                      />
                      {errors.dob && (
                        <p className="mt-1 text-xs text-rose-600">{errors.dob.message}</p>
                      )}
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">Gender</label>
                      <select
                        {...register('gender')}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                      >
                        <option value="">Select</option>
                        <option value="MALE">Male</option>
                        <option value="FEMALE">Female</option>
                        <option value="OTHER">Other</option>
                        <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Bio (max 100 words)
                    </label>
                    <textarea
                      {...register('bio')}
                      rows={2}
                      placeholder="Short bio..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                    {errors.bio && <p className="mt-1 text-xs text-rose-600">{errors.bio.message}</p>}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Address (max 100 words)
                    </label>
                    <textarea
                      {...register('address')}
                      rows={2}
                      placeholder="Street, Apartment..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                    {errors.address && (
                      <p className="mt-1 text-xs text-rose-600">{errors.address.message}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">City</label>
                      <input
                        {...register('city')}
                        placeholder="Mumbai"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">Pincode</label>
                      <input
                        {...register('pincode')}
                        placeholder="400001"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">State</label>
                      <select
                        {...register('state')}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                      >
                        <option value="">Select State</option>
                        <option value="Maharashtra">Maharashtra</option>
                        <option value="Gujarat">Gujarat</option>
                        <option value="Karnataka">Karnataka</option>
                        <option value="Delhi">Delhi</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">Country</label>
                      <select
                        {...register('country')}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                      >
                        <option value="">Select Country</option>
                        <option value="India">India</option>
                        <option value="United States">United States</option>
                        <option value="United Kingdom">United Kingdom</option>
                        <option value="Canada">Canada</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  </div>

                  {createError && modalMode === 'create' && (
                    <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600">
                      {(createError as { data?: { message?: string } })?.data?.message ||
                        'Failed to create user. Check email/username uniqueness.'}
                    </p>
                  )}

                  <div className="flex justify-between pt-3">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      ← Back
                    </button>
                    <button
                      type="submit"
                      disabled={isCreating || isUpdating}
                      className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {modalMode === 'create'
                        ? isCreating
                          ? 'Creating...'
                          : 'Create User'
                        : isUpdating
                        ? 'Saving...'
                        : 'Save Changes'}
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        </div>
      )}

      {/* View User Details Modal */}
      {viewingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h4 className="text-base font-semibold text-slate-900">User Details</h4>
              <button
                type="button"
                onClick={() => setViewingUser(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                ✕
              </button>
            </div>
            <div className="mb-4 flex items-center gap-3">
              {viewingUser.avatarUrl ? (
                <img
                  src={viewingUser.avatarUrl}
                  alt={viewingUser.name}
                  className="h-14 w-14 rounded-full border border-slate-200 object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-indigo-100 text-lg font-bold text-indigo-700">
                  {viewingUser.name?.charAt(0).toUpperCase() || 'U'}
                </div>
              )}
              <div>
                <div className="font-semibold text-slate-900">{viewingUser.name}</div>
                <div className="text-xs text-slate-500">{viewingUser.email}</div>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              <div><dt className="text-slate-400">Mobile</dt><dd className="font-medium text-slate-800">{viewingUser.mobile || '—'}</dd></div>
              <div><dt className="text-slate-400">Username</dt><dd className="font-medium text-slate-800">{viewingUser.username || '—'}</dd></div>
              <div><dt className="text-slate-400">Account Type</dt><dd className="font-medium text-slate-800">{viewingUser.accountType || '—'}</dd></div>
              <div><dt className="text-slate-400">Role / Status</dt><dd className="font-medium text-slate-800">{viewingUser.role} · {viewingUser.status}</dd></div>
              <div><dt className="text-slate-400">DOB</dt><dd className="font-medium text-slate-800">{viewingUser.dob || '—'}</dd></div>
              <div><dt className="text-slate-400">Gender</dt><dd className="font-medium text-slate-800">{viewingUser.gender || '—'}</dd></div>
              <div className="col-span-2"><dt className="text-slate-400">Bio</dt><dd className="font-medium text-slate-800">{viewingUser.bio || '—'}</dd></div>
              <div className="col-span-2"><dt className="text-slate-400">Address</dt><dd className="font-medium text-slate-800">{viewingUser.address || '—'}</dd></div>
              <div><dt className="text-slate-400">City / Pincode</dt><dd className="font-medium text-slate-800">{viewingUser.city || '—'} {viewingUser.pincode ? `(${viewingUser.pincode})` : ''}</dd></div>
              <div><dt className="text-slate-400">State / Country</dt><dd className="font-medium text-slate-800">{viewingUser.state || '—'}, {viewingUser.country || '—'}</dd></div>
            </dl>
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
            <form
              onSubmit={async (e) => {
                e.preventDefault();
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
              }}
              className="space-y-3"
            >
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

      {/* Mobile Card View */}
      <div className="space-y-3 md:hidden">
        {data?.data.map((u) => (
          <div key={u.id} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {u.avatarUrl ? (
                  <img
                    src={u.avatarUrl}
                    alt={u.name}
                    className="h-10 w-10 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
                    {u.name?.charAt(0).toUpperCase() || 'U'}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate font-semibold text-slate-900">{u.name}</div>
                  <div className="truncate text-xs text-slate-500">{u.email}</div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  onClick={() => setViewingUser(u)}
                  aria-label="View user"
                  className="rounded-md border border-indigo-200 bg-indigo-50 p-1.5 text-indigo-700"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                </button>
                <button
                  onClick={() => openEditModal(u)}
                  aria-label="Edit user"
                  className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-700"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                </button>
                {u.id !== currentUserId && (
                  <button
                    onClick={() => handleDelete(u)}
                    aria-label="Delete user"
                    className="rounded-md border border-rose-200 bg-rose-50 p-1.5 text-rose-700"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs">
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-medium text-indigo-700">
                {u.role}
              </span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-medium text-emerald-700">
                {u.status}
              </span>
              <span className="ml-auto text-slate-400">
                {new Date(u.createdAt).toLocaleDateString()}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden overflow-x-auto rounded-xl border border-slate-200 md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {data?.data.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50">
                <td className="flex items-center gap-3 px-4 py-3 font-medium text-slate-900">
                  {u.avatarUrl ? (
                    <img
                      src={u.avatarUrl}
                      alt={u.name}
                      className="h-9 w-9 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                      {u.name?.charAt(0).toUpperCase() || 'U'}
                    </div>
                  )}
                  <div>
                    <div>{u.name}</div>
                    {u.bio && (
                      <div className="max-w-[180px] truncate text-xs text-slate-500">{u.bio}</div>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600">{u.email}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      u.role === 'ADMIN'
                        ? 'bg-indigo-100 text-indigo-700'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {u.role}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      u.status === 'ACTIVE'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {u.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">
                  {new Date(u.createdAt).toLocaleDateString()}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    {isAdmin && (
                      <button
                        onClick={() => {
                          setResetTarget(u);
                          setResetPwd('');
                          setConfirmResetPwd('');
                          setResetPwdError(null);
                        }}
                        title="Reset Password"
                        aria-label="Reset Password"
                        className="rounded-md border border-amber-200 bg-amber-50 p-1.5 text-amber-700 hover:bg-amber-100"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                        </svg>
                      </button>
                    )}
                    <button
                      onClick={() => setViewingUser(u)}
                      title="View user"
                      aria-label="View user"
                      className="rounded-md border border-indigo-200 bg-indigo-50 p-1.5 text-indigo-700 hover:bg-indigo-100"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    </button>
                    <button
                      onClick={() => openEditModal(u)}
                      title="Edit user"
                      aria-label="Edit user"
                      className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-100"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>
                    {u.id !== currentUserId && (
                      <button
                        onClick={() => handleDelete(u)}
                        title="Delete user"
                        aria-label="Delete user"
                        className="rounded-md border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>
          Page {data?.meta.page ?? 1} of {data?.meta.totalPages ?? 1}
        </span>
        <div className="flex gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-md border border-slate-200 bg-white px-3 py-1 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            Prev
          </button>
          <button
            disabled={!data || page >= data.meta.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-md border border-slate-200 bg-white px-3 py-1 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
};
