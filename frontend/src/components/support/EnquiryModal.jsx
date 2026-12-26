import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { errorText, supportAPI } from '../../services/api';
import { field, primary } from '../billing/styles';

const TITLES = { help: '24/7 Help', basic: 'Get the Basic plan', premium: 'Get the Premium plan' };

const storedUser = () => {
  try { return JSON.parse(localStorage.getItem('user')) || {}; } catch (e) { return {}; }
};

/** Sends what the person types to the people who run the platform. */
const EnquiryModal = ({ topic, onClose }) => {
  const [form, setForm] = useState(() => {
    const user = storedUser();
    return { name: user.name || '', email: user.email || '', company: user.tenant_name || '', phone: '', message: '', website: '' };
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      setSent((await supportAPI.send({ ...form, topic })).data.message);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const input = (key, label, extra) => (
    <label className="block text-sm font-bold text-slate-700">
      {label}
      <input value={form[key]} onChange={set(key)} className={field} {...extra} />
    </label>
  );

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={TITLES[topic]} className="max-h-full w-full max-w-md overflow-y-auto rounded-lg bg-white p-6 text-left text-slate-900 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">{TITLES[topic]}</h2>
            <p className="text-sm text-slate-500">
              {topic === 'help' ? 'Send us a message any time, day or night. We reply by email.' : 'Leave your details and we will contact you.'}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button>
        </div>
        {sent ? (
          <div className="mt-4 space-y-4">
            <p role="status" className="text-sm font-bold text-emerald-700">{sent}</p>
            <button type="button" onClick={onClose} className={primary}>Close</button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-3">
            {input('name', 'Your name', { required: true, minLength: 2, maxLength: 100, autoFocus: true })}
            {input('email', 'Email', { required: true, type: 'email' })}
            {topic === 'help' && input('company', 'Company (optional)', { maxLength: 150 })}
            {input('phone', 'Phone (optional)', { maxLength: 30, type: 'tel' })}
            {topic === 'help' && (
              <label className="block text-sm font-bold text-slate-700">
                What do you need help with?
                <textarea value={form.message} onChange={set('message')} rows={3} maxLength={2000} required className={field} />
              </label>
            )}
            <input value={form.website} onChange={set('website')} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
            {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
            <button type="submit" disabled={busy} className={`${primary} w-full`}>{busy ? 'Sending…' : 'Send'}</button>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
};

export default EnquiryModal;
