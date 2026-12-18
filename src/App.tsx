import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { setCredentials, logout } from './store/authSlice';
import type { RootState } from './store/store';
import { useGetMeQuery } from './store/usersApi';
import { ProfileForm } from './components/ProfileForm';
import { UsersTable } from './components/UsersTable';
import { StaffTable } from './components/StaffTable';
import { ProtectedRoute } from './components/ProtectedRoute';
import { supabase } from './lib/supabase';

export default function App() {
  const dispatch = useDispatch();
  const { user, token } = useSelector((state: RootState) => state.auth);
  const [authChecking, setAuthChecking] = useState(true);
  const [activeTab, setActiveTab] = useState<'users' | 'staff' | 'profile'>(() => {
    if (window.location.pathname === '/profile') return 'profile';
    if (window.location.pathname === '/staff') return 'staff';
    return 'users';
  });
  const [isAcceptInvite, setIsAcceptInvite] = useState(
    () => window.location.pathname === '/accept-invite' || window.location.pathname === '/reset-password'
  );
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [forgotMsg, setForgotMsg] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [inviteMsg, setInviteMsg] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const { data: meData } = useGetMeQuery(undefined, { skip: !token });

  useEffect(() => {
    if (authChecking) return;
    if (isAcceptInvite) {
      const handleSetPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) {
          setAuthError(error.message);
          return;
        }
        setInviteMsg('Password set! You can now sign in.');
        setTimeout(() => {
          setIsAcceptInvite(false);
          window.history.replaceState(null, '', '/login');
        }, 1500);
      };

      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
          <form
            onSubmit={handleSetPassword}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-7 shadow-sm"
          >
            <div className="text-center">
              <h2 className="text-2xl font-bold text-slate-900">Set Staff Password</h2>
              <p className="mt-1 text-xs text-slate-500">Create your password to activate your account</p>
            </div>
            <input
              type="password"
              minLength={6}
              required
              placeholder="New password (min 6 chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            {authError && <p className="text-xs text-rose-600">{authError}</p>}
            {inviteMsg && <p className="text-xs text-emerald-600">{inviteMsg}</p>}
            <button
              type="submit"
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Activate Account
            </button>
          </form>
        </div>
      );
    }

    if (!user) {
      if (window.location.pathname !== '/login') {
        window.history.replaceState(null, '', '/login');
      }
    } else if (activeTab === 'staff' && user.role === 'ADMIN') {
      if (window.location.pathname !== '/staff') {
        window.history.pushState(null, '', '/staff');
      }
    } else if (activeTab === 'users' && (user.role === 'ADMIN' || user.permissions?.includes('users:read'))) {
      if (window.location.pathname !== '/admin/dashboard') {
        window.history.pushState(null, '', '/admin/dashboard');
      }
    } else if (window.location.pathname !== '/profile') {
      window.history.pushState(null, '', '/profile');
    }
  }, [authChecking, user, activeTab]);


  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

  useEffect(() => {
    fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.success && json.data) {
          const { user: u, accessToken } = json.data;
          dispatch(setCredentials({ user: u, token: accessToken }));
          if (u.role === 'USER' || (u.role === 'STAFF' && !u.permissions?.includes('users:read'))) {
            setActiveTab('profile');
          }
        }
      })
      .catch(() => { })
      .finally(() => setAuthChecking(false));
  }, [dispatch, API_URL]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setAuthError(json.message || 'Invalid login credentials');
        return;
      }
      const { user: u, accessToken } = json.data;
      dispatch(setCredentials({ user: u, token: accessToken }));
      setActiveTab(
        u.role === 'ADMIN' || (u.role === 'STAFF' && u.permissions?.includes('users:read'))
          ? 'users'
          : 'profile'
      );
    } catch {
      setAuthError('Network error. Please try again.');
    }
  };

  const handleLogout = async () => {
    await fetch(`${API_URL}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    }).catch(() => { });
    dispatch(logout());
  };

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-indigo-600" />
      </div>
    );
  }

  if (isAcceptInvite) {
    const strongPasswordRegex = /^[A-Z](?=.*[!@#$%^&*(),.?":{}|<>]).{7,}$/;
    const handleSetPassword = async (e: React.FormEvent) => {
      e.preventDefault();
      setAuthError(null);
      if (!strongPasswordRegex.test(newPassword)) {
        setAuthError(
          'Password must be 8+ chars, start with a capital letter, and include 1 special character.'
        );
        return;
      }
      if (!confirmNewPassword) {
        setAuthError('Please enter Confirm Password.');
        return;
      }
      if (newPassword !== confirmNewPassword) {
        return;
      }
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setAuthError(error.message);
        return;
      }
      setInviteMsg('Password updated! Redirecting to Sign In...');
      setTimeout(() => {
        setIsAcceptInvite(false);
        window.history.replaceState(null, '', '/login');
      }, 1500);
    };

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <form
          onSubmit={handleSetPassword}
          className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-7 shadow-sm"
        >
          <div className="text-center">
            <h2 className="text-2xl font-bold text-slate-900">Reset Password</h2>
            <p className="mt-1 text-xs text-slate-500">
              Must be 8+ chars, start with a capital letter, and include 1 special character.
            </p>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">New Password</label>
            <div className="relative">
              <input
                type={showNewPwd ? 'text' : 'password'}
                autoComplete="new-password"
                required
                placeholder="e.g. Sujal@123"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setAuthError(null);
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNewPwd((p) => !p)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
              >
                {showNewPwd ? 'Hide' : 'Show'}
              </button>
            </div>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
              <li className={/^[A-Z]/.test(newPassword) ? 'text-emerald-600' : 'text-slate-400'}>
                {/^[A-Z]/.test(newPassword) ? '✓' : '○'} First letter capital
              </li>
              <li className={newPassword.length >= 8 ? 'text-emerald-600' : 'text-slate-400'}>
                {newPassword.length >= 8 ? '✓' : '○'} 8+ chars
              </li>
              <li className={/[!@#$%^&*(),.?":{}|<>]/.test(newPassword) ? 'text-emerald-600' : 'text-slate-400'}>
                {/[!@#$%^&*(),.?":{}|<>]/.test(newPassword) ? '✓' : '○'} 1 special char
              </li>
            </ul>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Confirm Password</label>
            <div className="relative">
              <input
                type={showConfirmPwd ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Re-enter password"
                value={confirmNewPassword}
                onChange={(e) => {
                  setConfirmNewPassword(e.target.value);
                  setAuthError(null);
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPwd((p) => !p)}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
              >
                {showConfirmPwd ? 'Hide' : 'Show'}
              </button>
            </div>
            {confirmNewPassword && newPassword !== confirmNewPassword && (
              <p className="mt-1 text-xs text-rose-600">Passwords do not match</p>
            )}
          </div>
          {authError && <p className="text-xs text-rose-600">{authError}</p>}
          {inviteMsg && <p className="text-xs text-emerald-600">{inviteMsg}</p>}
          <button
            type="submit"
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Update Password
          </button>
        </form>
      </div>
    );
  }

  if (!user) {
    if (isForgotPassword) {
      const handleForgot = async (e: React.FormEvent) => {
        e.preventDefault();
        setAuthError(null);
        setForgotMsg(null);
        try {
          const res = await fetch(`${API_URL}/auth/forgot-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email }),
          });
          const json = await res.json();
          if (!res.ok || !json.success) {
            setAuthError(json.message || 'Failed to send reset link');
            return;
          }
          setForgotMsg('Password reset link sent to your email!');
        } catch {
          setAuthError('Network error. Please try again.');
        }
      };

      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
          <form
            onSubmit={handleForgot}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-7 shadow-sm"
          >
            <div className="text-center">
              <h2 className="text-2xl font-bold text-slate-900">Reset Password</h2>
              <p className="mt-1 text-xs text-slate-500">Enter your email to receive a reset link</p>
            </div>
            <input
              type="email"
              placeholder="admin@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
            {authError && <p className="text-center text-xs text-rose-600">{authError}</p>}
            {forgotMsg && <p className="text-center text-xs text-emerald-600">{forgotMsg}</p>}
            <button
              type="submit"
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Send Reset Link
            </button>
            <button
              type="button"
              onClick={() => {
                setIsForgotPassword(false);
                setAuthError(null);
                setForgotMsg(null);
              }}
              className="w-full text-center text-xs font-medium text-indigo-600 hover:underline"
            >
              ← Back to Sign In
            </button>
          </form>
        </div>
      );
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <form
          onSubmit={handleAuth}
          className="w-full max-w-sm space-y-5 rounded-2xl border border-slate-200 bg-white p-7 shadow-sm"
        >
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Sign In</h2>
            <p className="mt-1 text-xs text-slate-500">Enter your credentials to continue</p>
          </div>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Email</label>
              <input
                type="email"
                placeholder="admin@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 pr-10 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                    </svg>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          </div>
          {authError && <p className="text-center text-xs text-rose-600">{authError}</p>}
          <button
            type="submit"
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setIsForgotPassword(true);
              setAuthError(null);
            }}
            className="w-full text-center text-xs font-medium text-indigo-600 hover:underline"
          >
            Reset Password?
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white shadow-xs">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between gap-4">
            <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
              User Management
            </h1>
            <nav className="flex gap-1">
              {(user.role === 'ADMIN' || user.permissions?.includes('users:read')) && (
                <button
                  onClick={() => setActiveTab('users')}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${activeTab === 'users'
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100'
                    }`}
                >
                  All Users
                </button>
              )}
              {user.role === 'ADMIN' && (
                <button
                  onClick={() => setActiveTab('staff')}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${activeTab === 'staff'
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100'
                    }`}
                >
                  Staff
                </button>
              )}
              <button
                onClick={() => setActiveTab('profile')}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${activeTab === 'profile'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100'
                  }`}
              >
                My Profile
              </button>
            </nav>
          </div>

          <div className="flex items-center justify-between gap-3 sm:justify-end">
            <span className="truncate text-xs text-slate-600 sm:text-sm">
              {user.email}{' '}
              <span className="ml-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                {user.role}
              </span>
            </span>
            <button
              onClick={handleLogout}
              className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 sm:text-sm"
            >
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:py-8">
        <ProtectedRoute>
          {activeTab === 'staff' && user.role === 'ADMIN' ? (
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <StaffTable />
            </ProtectedRoute>
          ) : activeTab === 'users' &&
            (user.role === 'ADMIN' || user.permissions?.includes('users:read')) ? (
            <ProtectedRoute allowedRoles={['ADMIN', 'STAFF']}>
              <UsersTable />
            </ProtectedRoute>
          ) : (
            <ProfileForm
              userId={user.id}
              defaultValues={{
                name: meData?.data.name ?? '',
                bio: meData?.data.bio ?? '',
                avatarUrl: meData?.data.avatarUrl ?? '',
              }}
            />
          )}
        </ProtectedRoute>
      </main>
    </div>
  );
}
