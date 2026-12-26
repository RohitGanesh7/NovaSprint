import React from 'react';
import { KeyRound } from 'lucide-react';

/** Shown once when the welcome email could not be sent, so the admin can pass the password on. */
const NewCredentialsModal = ({ account, onClose }) => {
  if (!account) return null;
  return (
    <div className="fixed inset-0 z-[90] bg-black/50 flex items-center justify-center p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="new-credentials-title" className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
        <div className="flex items-center gap-2 mb-3">
          <KeyRound className="h-5 w-5 text-brand-600" />
          <h2 id="new-credentials-title" className="text-base font-black text-slate-900">Account created, but the email was not sent</h2>
        </div>
        <p className="text-sm text-slate-600 mb-4">
          Give {account.name} this temporary password yourself. It is shown only once, and they will choose a new one when they sign in.
        </p>
        <dl className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm space-y-2">
          <div><dt className="text-xs font-bold text-slate-500">Email</dt><dd className="font-mono break-all">{account.email}</dd></div>
          <div><dt className="text-xs font-bold text-slate-500">Temporary password</dt><dd className="font-mono break-all">{account.temporary_password}</dd></div>
        </dl>
        <button type="button" onClick={onClose} className="mt-5 w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm">
          I have saved it
        </button>
      </div>
    </div>
  );
};

export default NewCredentialsModal;
