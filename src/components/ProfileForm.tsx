import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useUpdateMeMutation, useResetMyPasswordMutation } from '../store/usersApi';
import { AvatarCropper } from './AvatarCropper';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  bio: z.string().trim().max(300, 'Bio must be under 300 characters').optional(),
  avatarUrl: z.string().url('Invalid URL').optional().or(z.literal('')),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

interface ProfileFormProps {
  userId: string;
  defaultValues: ProfileFormValues;
}

const strongPasswordRegex = /^[A-Z](?=.*[!@#$%^&*(),.?":{}|<>]).{7,}$/;

export const ProfileForm: React.FC<ProfileFormProps> = ({ userId, defaultValues }) => {
  const [updateMe, { isLoading, isSuccess }] = useUpdateMeMutation();
  const [resetMyPassword, { isLoading: isResetting }] = useResetMyPasswordMutation();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues,
  });

  const onSubmit = async (values: ProfileFormValues) => {
    await updateMe({
      name: values.name,
      bio: values.bio || undefined,
      avatarUrl: values.avatarUrl || undefined,
    });
  };

  const EyeIcon = ({ open }: { open: boolean }) =>
    open ? (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
      </svg>
    ) : (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
      </svg>
    );

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* Left: My Profile */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="mb-4 text-lg font-semibold text-slate-900">My Profile</h3>
        <AvatarCropper
          userId={userId}
          currentUrl={defaultValues.avatarUrl}
          onUploaded={(url) => setValue('avatarUrl', url, { shouldDirty: true })}
        />
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Name</label>
            <input
              {...register('name')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
            />
            {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Bio</label>
            <textarea
              {...register('bio')}
              rows={3}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
            />
            {errors.bio && <p className="mt-1 text-xs text-rose-600">{errors.bio.message}</p>}
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Avatar URL</label>
            <input
              {...register('avatarUrl')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
            />
            {errors.avatarUrl && (
              <p className="mt-1 text-xs text-rose-600">{errors.avatarUrl.message}</p>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={isLoading}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {isLoading ? 'Saving...' : 'Save Profile'}
            </button>
            {isSuccess && (
              <span className="text-xs font-medium text-emerald-600">Profile updated!</span>
            )}
          </div>
        </form>
      </div>

      {/* Right: Reset Password */}
      <div className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="mb-1 text-lg font-semibold text-slate-900">Reset Password</h3>
        <p className="mb-4 text-xs text-slate-500">
          Must be at least 8 characters, start with a capital letter, and include 1 special character.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setPwdError(null);
            setPwdSuccess(null);
            if (!strongPasswordRegex.test(newPassword)) {
              setPwdError(
                'Password must be 8+ chars, start with a capital letter, and include 1 special character.'
              );
              return;
            }
            if (!confirmPassword) {
              setPwdError('Please enter Confirm Password.');
              return;
            }
            if (newPassword !== confirmPassword) {
              return;
            }
            try {
              await resetMyPassword({ password: newPassword, confirmPassword }).unwrap();
              setNewPassword('');
              setConfirmPassword('');
              setPwdSuccess('Password updated successfully!');
            } catch {
              setPwdError('Failed to update password');
            }
          }}
          className="grid gap-4"
        >
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">New Password</label>
            <div className="relative">
              <input
                type={showNewPwd ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="e.g. Sujal@123"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 pr-10 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNewPwd((p) => !p)}
                aria-label={showNewPwd ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
              >
                <EyeIcon open={showNewPwd} />
              </button>
            </div>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
              <li className={/^[A-Z]/.test(newPassword) ? 'text-emerald-600' : 'text-slate-400'}>
                {/^[A-Z]/.test(newPassword) ? '✓' : '○'} First letter capital
              </li>
              <li className={newPassword.length >= 8 ? 'text-emerald-600' : 'text-slate-400'}>
                {newPassword.length >= 8 ? '✓' : '○'} 8+ chars
              </li>
              <li
                className={
                  /[!@#$%^&*(),.?":{}|<>]/.test(newPassword) ? 'text-emerald-600' : 'text-slate-400'
                }
              >
                {/[!@#$%^&*(),.?":{}|<>]/.test(newPassword) ? '✓' : '○'} 1 special char
              </li>
            </ul>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Confirm Password</label>
            <div className="relative">
              <input
                type={showConfirmPwd ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setPwdError(null);
                }}
                placeholder="Re-enter password"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 pr-10 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPwd((p) => !p)}
                aria-label={showConfirmPwd ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
              >
                <EyeIcon open={showConfirmPwd} />
              </button>
            </div>
            {confirmPassword && newPassword !== confirmPassword && (
              <p className="mt-1 text-xs text-rose-600">Passwords do not match</p>
            )}
          </div>

          {pwdError && <p className="text-xs text-rose-600">{pwdError}</p>}
          {pwdSuccess && <p className="text-xs text-emerald-600">{pwdSuccess}</p>}

          <button
            type="submit"
            disabled={isResetting}
            className="w-fit rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {isResetting ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
};
