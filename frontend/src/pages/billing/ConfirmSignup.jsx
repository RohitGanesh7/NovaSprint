import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { billingAPI, errorText } from '../../services/api';
import AuthCard, { field, primary } from '../../components/billing/AuthCard';

const ConfirmSignup = () => {
  // The token is after "#", which browsers never send to a server, so it stays out of logs.
  const token = useLocation().hash.slice(1);
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    if (password !== again) { setError('The passwords do not match'); return; }
    setBusy(true);
    setError('');
    try {
      setEmail((await billingAPI.confirmSignup({ token, password })).data.email);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard title={email ? 'Your account is ready' : 'Choose your password'}>
      {email ? <p className="text-sm text-slate-700 text-center">Log in with {email}.</p> : (
        <form onSubmit={submit} className="space-y-3">
          <label className="block text-sm font-bold text-slate-700">Password
            <input type="password" required autoComplete="new-password" value={password}
              onChange={(e) => setPassword(e.target.value)} className={field} />
          </label>
          <label className="block text-sm font-bold text-slate-700">Password again
            <input type="password" required autoComplete="new-password" value={again}
              onChange={(e) => setAgain(e.target.value)} className={field} />
          </label>
          <p className="text-xs text-slate-500">At least 8 characters with a capital, a small letter, a number and a symbol.</p>
          <button type="submit" disabled={busy} className={`${primary} w-full`}>Create account</button>
        </form>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
      <p className="mt-4 text-center text-sm">
        <Link to="/login" className="font-semibold text-brand-600 hover:underline">Go to log in</Link>
      </p>
    </AuthCard>
  );
};

export default ConfirmSignup;
