// Login.jsx
import React, { useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import {
  LogIn, Mail, Lock, AlertCircle, Eye, EyeOff, X, CheckCircle,
} from 'lucide-react';
import { authAPI } from '../../services/api';
import AuthLayout from '../../components/auth/AuthLayout';
import { useAuth } from '../../contexts/AuthContext';
import { BRAND } from '../../brand';
import usePageMeta from '../../hooks/usePageMeta';

const Login = () => {
  usePageMeta({
    title: 'Log in',
    description: 'Sign in to your Novasprint workspace to manage sprints, tickets, bug tracking, and team chat.',
    path: '/login',
  });

  const [email, setEmail]             = useState('');
  const [password, setPassword]       = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError]             = useState('');
  const [loading, setLoading]         = useState(false);

  // ── Set-password modal (first-login) ──
  const [mustChange, setMustChange]       = useState(false);
  const [tempSession, setTempSession]     = useState(null);
  const [newPassword, setNewPassword]     = useState('');
  const [confirmPw, setConfirmPw]         = useState('');
  const [showNew, setShowNew]             = useState(false);
  const [showConfirm, setShowConfirm]     = useState(false);
  const [pwLoading, setPwLoading]         = useState(false);
  const [pwError, setPwError]             = useState('');

  // ── Forgot-password modal ──
  const [showForgot, setShowForgot]       = useState(false);
  const [forgotEmail, setForgotEmail]     = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSuccess, setForgotSuccess] = useState(false);
  const [forgotError, setForgotError]     = useState('');

  const { setUser } = useAuth();
  const navigate    = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await authAPI.login(email, password);
      if (!data.access_token) {
        setError('Login succeeded but no token was returned. Check API configuration.');
        return;
      }
      const roleRaw = data.role;
      const role = typeof roleRaw === 'string' ? roleRaw : roleRaw?.value ?? roleRaw?.name ?? roleRaw;
      const session = { ...data, role, is_super_admin: !!data.is_super_admin };

      // Store token so the set-password API call can authenticate
      localStorage.setItem('token', data.access_token);

      if (session.must_change_password) {
        // Don't enter the app yet — show set-password modal on this page
        setTempSession(session);
        setMustChange(true);
        return;
      }

      // Normal login — enter the app
      flushSync(() => {
        localStorage.setItem('user', JSON.stringify(session));
        setUser(session);
      });
      navigateAfterLogin(session);
    } catch (err) {
      console.error(err);
      let message = 'Invalid email or password.';
      if (err.response?.status === 403) {
        const d = err.response.data.detail;
        message = d?.message || 'Account is locked. Please try again later.';
      } else if (err.response?.status === 429) {
        message = 'Too many login attempts. Please wait a minute and try again.';
      } else if (err.response?.data?.detail) {
        const d = err.response.data.detail;
        if (typeof d === 'string') message = d;
        else if (d?.message) message = d.message + (d.remaining !== undefined ? ` (${d.remaining} attempts remaining)` : '');
      }
      setError(message);
      localStorage.removeItem('token');
    } finally {
      setLoading(false);
    }
  };

  const navigateAfterLogin = (session) => {
    if (session.is_super_admin || session.role === 'SUPER_ADMIN') {
      navigate('/super-admin', { replace: true });
    } else if (session.role === 'client') {
      navigate('/client-dashboard', { replace: true });
    } else {
      navigate('/dashboard', { replace: true });
    }
  };

  // ── Set-password submit ──
  const handleSetPassword = async (e) => {
    e.preventDefault();
    setPwError('');
    if (newPassword !== confirmPw) { setPwError('Passwords do not match'); return; }
    try {
      setPwLoading(true);
      await authAPI.updateProfile({ password: newPassword });
      const updated = { ...tempSession, must_change_password: false };
      flushSync(() => {
        localStorage.setItem('user', JSON.stringify(updated));
        setUser(updated);
      });
      navigateAfterLogin(updated);
    } catch (err) {
      const detail = err?.response?.data?.detail;
      let msg = 'Failed to update password';
      if (typeof detail === 'string') msg = detail;
      else if (detail?.message) {
        const errs = detail.errors?.join(', ');
        msg = errs ? `${detail.message}: ${errs}` : detail.message;
      } else if (Array.isArray(detail) && detail.length > 0) {
        msg = detail.map((d) => d.msg || String(d)).join(', ');
      }
      setPwError(msg);
    } finally {
      setPwLoading(false);
    }
  };

  // ── Forgot-password submit ──
  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setForgotError('');
    setForgotLoading(true);
    try {
      await authAPI.forgotPassword(forgotEmail);
      setForgotSuccess(true);
    } catch (err) {
      setForgotError('Something went wrong. Please try again.');
    } finally {
      setForgotLoading(false);
    }
  };

  const closeForgot = () => {
    setShowForgot(false);
    setForgotEmail('');
    setForgotError('');
    setForgotSuccess(false);
  };

  const modals = (
    <>
      {/* ══════════════════════════════════════════════════
          SET-PASSWORD MODAL (first login)
      ══════════════════════════════════════════════════ */}
      {mustChange && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-brand-50 flex items-center justify-center">
                  <Lock className="h-5 w-5 text-brand-600" />
                </div>
                <div>
                  <h2 className="text-lg font-black">Set Your Password</h2>
                  <p className="text-xs text-slate-500">Required before you can access the app</p>
                </div>
              </div>
            </div>

            <div className="p-6">
              <div className="mb-5 p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-amber-800">Welcome, {tempSession?.name}!</p>
                  <p className="text-xs text-amber-700 mt-0.5">This is your first login. Please set a secure password to continue.</p>
                </div>
              </div>

              {pwError && (
                <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2 flex gap-3">
                  <AlertCircle className="h-5 w-5 text-rose-600 mt-0.5 shrink-0" />
                  <p className="text-sm text-rose-700 font-medium">{pwError}</p>
                </div>
              )}

              <form onSubmit={handleSetPassword} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">New Password</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Lock className="h-4 w-4 text-slate-400" />
                    </div>
                    <input
                      type={showNew ? 'text' : 'password'} value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new password" required
                      className="block w-full pl-10 pr-10 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-brand-600 transition-colors"
                    />
                    <button type="button" onClick={() => setShowNew((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                      {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">Confirm Password</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Lock className="h-4 w-4 text-slate-400" />
                    </div>
                    <input
                      type={showConfirm ? 'text' : 'password'} value={confirmPw}
                      onChange={(e) => setConfirmPw(e.target.value)}
                      placeholder="Confirm new password" required
                      className={`block w-full pl-10 pr-10 py-2 border rounded-xl text-sm focus:outline-none transition-colors ${
                        confirmPw && confirmPw !== newPassword ? 'border-red-300 focus:border-red-400' : 'border-slate-200 focus:border-brand-600'
                      }`}
                    />
                    <button type="button" onClick={() => setShowConfirm((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                      {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {confirmPw && confirmPw !== newPassword && (
                    <p className="text-xs text-red-500 mt-1">Passwords do not match</p>
                  )}
                </div>

                <div className="text-xs text-slate-500 space-y-0.5 pt-1">
                  <p className="font-semibold text-slate-600 mb-1">Password requirements:</p>
                  {['At least 8 characters', 'One uppercase letter', 'One digit', 'One special character'].map((r) => (
                    <p key={r} className="flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-400 inline-block" />{r}
                    </p>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={pwLoading || !newPassword || !confirmPw || newPassword !== confirmPw}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 text-white py-2 text-sm font-bold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition-all mt-2"
                >
                  {pwLoading ? 'Saving…' : 'Set Password & Continue'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════
          FORGOT-PASSWORD MODAL
      ══════════════════════════════════════════════════ */}
      {showForgot && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-brand-50 flex items-center justify-center">
                  <Mail className="h-4 w-4 text-brand-600" />
                </div>
                <div>
                  <h2 className="text-base font-black">Forgot Password</h2>
                  <p className="text-xs text-slate-500">We'll send a temporary password</p>
                </div>
              </div>
              <button onClick={closeForgot} className="text-slate-400 hover:text-slate-700 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6">
              {forgotSuccess ? (
                <div className="text-center py-4">
                  <div className="mx-auto mb-4 h-14 w-14 rounded-full bg-green-100 flex items-center justify-center">
                    <CheckCircle className="h-7 w-7 text-green-600" />
                  </div>
                  <h3 className="text-lg font-black text-slate-900 mb-2">Email Sent!</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    If <span className="font-semibold">{forgotEmail}</span> is registered, a password reset link has been sent. Open it within 30 minutes to choose a new password.
                  </p>
                  <button
                    onClick={closeForgot}
                    className="mt-5 w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm transition-colors"
                  >
                    Back to Sign In
                  </button>
                </div>
              ) : (
                <>
                  <p className="text-sm text-slate-600 mb-5">
                    Enter your registered email address and we'll send you a link to choose a new password.
                  </p>

                  {forgotError && (
                    <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2 flex gap-3">
                      <AlertCircle className="h-5 w-5 text-rose-600 mt-0.5 shrink-0" />
                      <p className="text-sm text-rose-700 font-medium">{forgotError}</p>
                    </div>
                  )}

                  <form onSubmit={handleForgotPassword} className="space-y-4">
                    <div className="space-y-2">
                      <label className="block text-sm font-bold text-slate-700">Email address</label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <Mail className="h-5 w-5 text-slate-400" />
                        </div>
                        <input
                          type="email" value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          placeholder="you@example.com" required
                          className="block w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600 transition-all"
                        />
                      </div>
                    </div>

                    <button
                      type="submit" disabled={forgotLoading || !forgotEmail}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 text-white py-2 text-sm font-bold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                      {forgotLoading ? 'Sending…' : 'Send reset link'}
                    </button>

                    <button type="button" onClick={closeForgot} className="w-full py-2.5 rounded-xl border border-slate-200 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition-colors">
                      Cancel
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );

  return (
    <AuthLayout title="Log in to continue" modals={modals}>
      <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-2">
          <label htmlFor="email" className="block text-sm font-bold text-slate-700">Email address</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Mail className="h-5 w-5 text-slate-400" />
            </div>
            <input
              id="email" name="email" type="email" autoComplete="email" required
              value={email} onChange={(e) => setEmail(e.target.value)}
              className="block w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600 bg-white text-sm font-medium transition-all"
              placeholder="you@example.com"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="block text-sm font-bold text-slate-700">Password</label>
            <button
              type="button"
              onClick={() => setShowForgot(true)}
              className="text-sm text-brand-600 font-semibold hover:text-brand-700 hover:underline transition-colors"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Lock className="h-5 w-5 text-slate-400" />
            </div>
            <input
              id="password" name="password" type={showPassword ? 'text' : 'password'}
              autoComplete="current-password" required
              value={password} onChange={(e) => setPassword(e.target.value)}
              className="block w-full pl-10 pr-12 py-2 border border-slate-200 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600 bg-white text-sm font-medium transition-all"
              placeholder="••••••••"
            />
            <button
              type="button" onClick={() => setShowPassword((v) => !v)}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-500 hover:text-slate-700"
            >
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2 flex gap-3">
            <AlertCircle className="h-5 w-5 text-rose-600 mt-0.5 flex-shrink-0" />
            <p className="text-sm text-rose-700 font-medium">{error}</p>
          </div>
        )}

        <button
          type="submit" disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 text-white py-2 text-sm font-bold shadow-sm hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-600 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition-all"
        >
          <LogIn className="h-5 w-5" />
          {loading ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
      <div className="mt-6 border-t border-slate-200 pt-5 text-center">
        <p className="mb-2 text-sm text-slate-600">New to {BRAND}?</p>
        <Link to="/signup" className="block w-full rounded-xl border border-brand-600 py-2 text-sm font-bold text-brand-600 hover:bg-brand-50">
          Create your company account
        </Link>
      </div>
    </AuthLayout>
  );
};

export default Login;
