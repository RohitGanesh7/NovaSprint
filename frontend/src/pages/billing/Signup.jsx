import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Building2, CheckCircle, Mail, User, UserPlus } from 'lucide-react';
import EnquiryButton from '../../components/support/EnquiryButton';
import AuthLayout from '../../components/auth/AuthLayout';
import { billingAPI, errorText } from '../../services/api';
import { primary } from '../../components/billing/styles';
import usePageMeta from '../../hooks/usePageMeta';

const SIGNUP_FIELDS = [
  { key: 'company', label: 'Company name', type: 'text', placeholder: 'Acme Corp', Icon: Building2, autoComplete: 'organization' },
  { key: 'name', label: 'Your name', type: 'text', placeholder: 'Jane Doe', Icon: User, autoComplete: 'name' },
  { key: 'email', label: 'Work email', type: 'email', placeholder: 'you@company.com', Icon: Mail, autoComplete: 'email' },
];

const Signup = () => {
  usePageMeta({
    title: 'Create your company account',
    description: 'Start free with Novasprint — Agile sprint boards, bug tracking, team chat, and AI triage for software teams.',
    path: '/signup',
  });

  const [info, setInfo] = useState(null);
  const [form, setForm] = useState({ company: '', name: '', email: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');

  useEffect(() => {
    billingAPI.signupInfo().then((res) => setInfo(res.data)).catch((e) => setError(errorText(e)));
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      setSent((await billingAPI.signup(form)).data.message);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const title = info?.signups_open === false ? 'Sign-up is closed' : 'Create your company account';

  return (
    <AuthLayout title={title}>
      {sent ? (
        <div className="mt-6 text-center py-2">
          <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-green-100 flex items-center justify-center">
            <CheckCircle className="h-6 w-6 text-green-600" />
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">{sent}</p>
        </div>
      ) : info?.signups_open ? (
        <form onSubmit={submit} className="mt-6 space-y-4">
          <p className="text-sm text-slate-600 text-center">
            Free for up to {info.free_users} users, no card needed.
            {info.trial_days > 0 && ` You also get ${info.trial_days} days of Premium to try.`}
          </p>

          {SIGNUP_FIELDS.map(({ key, label, type, placeholder, Icon, autoComplete }) => (
            <div key={key} className="space-y-2">
              <label htmlFor={`signup-${key}`} className="block text-sm font-bold text-slate-700">
                {label}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Icon className="h-5 w-5 text-slate-400" />
                </div>
                <input
                  id={`signup-${key}`}
                  name={key}
                  type={type}
                  autoComplete={autoComplete}
                  required
                  minLength={2}
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  placeholder={placeholder}
                  className="block w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600 bg-white text-sm font-medium transition-all"
                />
              </div>
            </div>
          ))}

          {error && (
            <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2 flex gap-3">
              <AlertCircle className="h-5 w-5 text-rose-600 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-rose-700 font-medium">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 text-white py-2 text-sm font-bold shadow-sm hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-600 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition-all"
          >
            <UserPlus className="h-5 w-5" />
            {busy ? 'Sending…' : 'Email me the link'}
          </button>
        </form>
      ) : info ? (
        <div className="mt-6 space-y-3 text-center">
          <p className="text-sm text-slate-600">Send us your details and we will set up your account.</p>
          <EnquiryButton topic="basic" className={primary}>Contact us</EnquiryButton>
        </div>
      ) : (
        <p className="mt-6 text-sm text-slate-600 text-center">Loading…</p>
      )}

      {!info?.signups_open && error && (
        <div role="alert" className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2 flex gap-3">
          <AlertCircle className="h-5 w-5 text-rose-600 mt-0.5 flex-shrink-0" />
          <p className="text-sm text-rose-700 font-medium">{error}</p>
        </div>
      )}

      <div className="mt-6 border-t border-slate-200 pt-5 text-center">
        <p className="mb-2 text-sm text-slate-600">Already have an account?</p>
        <Link to="/login" className="block w-full rounded-xl border border-brand-600 py-2 text-sm font-bold text-brand-600 hover:bg-brand-50">
          Back to log in
        </Link>
      </div>
    </AuthLayout>
  );
};

export default Signup;
