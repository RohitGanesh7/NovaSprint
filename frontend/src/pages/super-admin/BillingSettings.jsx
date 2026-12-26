import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { billingAPI, errorText } from '../../services/api';
import { field, primary, secondary } from '../../components/billing/AuthCard';

const BillingSettings = () => {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);

  const fill = (next) => {
    setData(next);
    setForm({ price_inr: next.price_inr ?? '', premium_price_inr: next.premium_price_inr ?? '', trial_days: next.trial_days, signups_open: next.signups_open });
  };

  useEffect(() => {
    billingAPI.owner().then((res) => fill(res.data)).catch((e) => toast.error(errorText(e)));
  }, []);

  const run = async (action, message) => {
    try {
      fill((await action()).data);
      toast.success(message);
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  if (!form) return <p className="text-sm text-slate-500">Loading…</p>;

  const save = (event) => {
    event.preventDefault();
    run(() => billingAPI.saveOwner({
      price_inr: form.price_inr === '' ? null : Number(form.price_inr),
      premium_price_inr: form.premium_price_inr === '' ? null : Number(form.premium_price_inr),
      trial_days: Number(form.trial_days),
      signups_open: form.signups_open,
    }), 'Saved');
  };

  return (
    <div className="max-w-3xl mx-auto w-full space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Billing</h1>

      <form onSubmit={save} className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <div className="grid grid-cols-3 gap-4">
          <label className="block text-sm font-bold text-slate-700">Basic, per user a month (₹)
            <input type="number" min="1" value={form.price_inr} className={field}
              onChange={(e) => setForm({ ...form, price_inr: e.target.value })} />
          </label>
          <label className="block text-sm font-bold text-slate-700">Premium, per user a month (₹)
            <input type="number" min="1" value={form.premium_price_inr} className={field}
              onChange={(e) => setForm({ ...form, premium_price_inr: e.target.value })} />
          </label>
          <label className="block text-sm font-bold text-slate-700">Premium trial (days)
            <input type="number" min="0" max="90" required value={form.trial_days} className={field}
              onChange={(e) => setForm({ ...form, trial_days: e.target.value })} />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm font-bold text-slate-700">
          <input type="checkbox" checked={form.signups_open}
            onChange={(e) => setForm({ ...form, signups_open: e.target.checked })} />
          Anyone can sign up their company
        </label>
        <p className="text-xs text-slate-500">A new price applies to new subscriptions. Current subscribers keep theirs.</p>
        <button type="submit" className={primary}>Save</button>
      </form>

      <section className="rounded-lg border border-slate-200 bg-white p-5 text-sm space-y-1">
        <p className="font-bold text-slate-900">
          Razorpay: {data.payments_configured && data.webhook_configured ? 'connected' : 'not fully set up'}
        </p>
        {!data.payments_configured && <p className="text-slate-600">Add the Razorpay key ID and secret to the server's .env file.</p>}
        {!data.webhook_configured && <p className="text-slate-600">Add the webhook secret to the server's .env file.</p>}
        <p className="text-slate-600">Webhook address: <span className="font-mono">{data.webhook_url}</span></p>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr><th className="p-3">Company</th><th className="p-3">Plan</th><th className="p-3">Users</th><th className="p-3" /></tr>
          </thead>
          <tbody>
            {data.companies.map((company) => (
              <tr key={company.tenant_id} className="border-t border-slate-100">
                <td className="p-3 font-medium text-slate-900">{company.name}</td>
                <td className="p-3">{company.plan} ({company.state})</td>
                <td className="p-3">{company.seats_used} of {company.seats}</td>
                <td className="p-3 text-right space-x-2 whitespace-nowrap">
                  <button type="button" className={secondary}
                    onClick={() => run(() => billingAPI.extendTrial(company.tenant_id), 'Trial extended')}>+14 days trial</button>
                  <button type="button" className={secondary}
                    onClick={() => window.confirm(`Give ${company.name} everything free? Any subscription is cancelled.`)
                      && run(() => billingAPI.makeFree(company.tenant_id), 'Company now has everything free')}>Give everything free</button>
                </td>
              </tr>
            ))}
            {!data.companies.length && <tr><td colSpan="4" className="p-3 text-slate-500">No company has signed up yet.</td></tr>}
          </tbody>
        </table>
      </section>
    </div>
  );
};

export default BillingSettings;
