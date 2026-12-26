import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { authAPI } from '../../services/api';

const errorText = (err) => {
  const detail = err.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (detail?.errors) return detail.errors.join('. ');
  if (err.response?.status === 429) return 'Too many attempts. Please wait a minute and try again.';
  return 'Your password could not be changed. Please try again.';
};

const ResetPassword = () => {
  // The token comes after "#", so it is never sent to the web server.
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token'));
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (password !== confirm) {
      setError('Passwords do not match');
      return;
    }
    setError('');
    setSaving(true);
    try {
      await authAPI.resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  const input = 'w-full mt-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:border-brand-600';
  let content;
  if (done) {
    content = <p className="text-sm text-slate-600">Your password has been changed. You can sign in now.</p>;
  } else if (!token) {
    content = <p className="text-sm text-slate-600">This link is incomplete. Request a new one with "Forgot password" on the sign-in page.</p>;
  } else {
    content = (
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-bold text-slate-700">
          New password
          <input type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
        </label>
        <label className="block text-sm font-bold text-slate-700">
          Repeat new password
          <input type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input} />
        </label>
        <p className="text-xs text-slate-500">At least 8 characters, with an uppercase letter, a lowercase letter, a number and a symbol.</p>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button type="submit" disabled={saving} className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm disabled:opacity-50">
          {saving ? 'Saving…' : 'Change password'}
        </button>
      </form>
    );
  }

  return (
    <div className="min-h-full bg-white flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <h1 className="text-2xl font-bold text-slate-900 mb-4">Choose a new password</h1>
        {content}
        <Link to="/login" className="inline-block mt-5 text-sm font-bold text-brand-600 hover:underline">Go to sign in</Link>
      </div>
    </div>
  );
};

export default ResetPassword;
