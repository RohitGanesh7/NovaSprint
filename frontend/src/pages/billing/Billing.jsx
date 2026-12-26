import EnquiryButton from '../../components/support/EnquiryButton';
import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { billingAPI, errorText } from '../../services/api';
import { field, primary, secondary } from '../../components/billing/AuthCard';
import { daysLeft } from '../../components/billing/BillingBanner';
import { planList, priceText } from '../../components/billing/plans';

const day = (value) => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
const LABEL = { trial: 'Premium trial', free: 'Free', expired: 'Free (over limit)' };

const Billing = () => {
  const [info, setInfo] = useState(null);
  const [seats, setSeats] = useState('');
  const [plan, setPlan] = useState('');
  const [busy, setBusy] = useState(false);

  const fill = useCallback((data) => {
    setInfo(data);
    setSeats((old) => old || String(data.status ? data.seats : Math.max(data.seats_used || 1, 1)));
    setPlan((old) => old || data.subscribed_plan || 'basic');
  }, []);

  useEffect(() => {
    billingAPI.status().then((res) => fill(res.data)).catch((e) => toast.error(errorText(e)));
    // Coming back from the Razorpay tab: ask whether the payment went through.
    const back = () => billingAPI.refresh().then((res) => fill(res.data)).catch(() => {});
    window.addEventListener('focus', back);
    return () => window.removeEventListener('focus', back);
  }, [fill]);

  const run = async (action, done) => {
    setBusy(true);
    try {
      const { data } = await action();
      fill(data);
      if (done) toast.success(done(data));
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  if (!info) return <p className="text-sm text-slate-500">Loading…</p>;
  if (info.state === 'included') {
    return <p className="text-sm text-slate-600">Your company is not billed through the app. There is nothing to do here.</p>;
  }

  const live = ['authenticated', 'active', 'pending'].includes(info.status) && !info.cancel_requested;
  const price = plan === 'premium' ? info.premium_price_inr : info.price_inr;
  const total = price && Number(seats) > 0 ? price * Number(seats) : null;
  const subscribe = (event) => {
    event.preventDefault();
    run(() => billingAPI.subscribe(Number(seats), plan),
      (data) => (data.updated ? 'Subscription updated' : 'Now finish the payment on Razorpay'));
  };

  return (
    <div className="max-w-2xl mx-auto w-full space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Billing</h1>

      <section className="rounded-lg border border-slate-200 bg-white p-5 grid grid-cols-3 gap-4">
        <div>
          <p className="text-xs font-bold uppercase text-slate-500">Plan</p>
          <p className="text-lg font-bold text-slate-900">{LABEL[info.state] || (info.plan === 'basic' ? 'Basic' : 'Premium')}</p>
        </div>
        <div>
          <p className="text-xs font-bold uppercase text-slate-500">Users</p>
          <p className="text-lg font-bold text-slate-900">{info.seats_used} of {info.seats}</p>
        </div>
        <div>
          <p className="text-xs font-bold uppercase text-slate-500">
            {info.state === 'trial' ? 'Trial ends' : info.cancel_requested ? 'Ends' : 'Paid until'}
          </p>
          <p className="text-lg font-bold text-slate-900">
            {info.state === 'trial' ? `${day(info.trial_ends_at)} (${daysLeft(info.trial_ends_at)} days)`
              : info.paid_until ? day(info.paid_until) : '–'}
          </p>
        </div>
      </section>

      {info.state === 'trial' && live && !info.checkout_url && (
        <p className="text-sm text-emerald-700 font-medium">Payment is set up. The first charge is when the trial ends.</p>
      )}

      {info.checkout_url && (
        <section className="rounded-lg border border-amber-300 bg-amber-50 p-5 space-y-3">
          <p className="text-sm text-amber-900">A payment is waiting for your approval on Razorpay.</p>
          <div className="flex gap-2">
            <a href={info.checkout_url} target="_blank" rel="noreferrer" className={primary}>Pay on Razorpay</a>
            <button type="button" disabled={busy} className={secondary}
              onClick={() => run(billingAPI.refresh)}>I have paid, check again</button>
          </div>
        </section>
      )}

      <section className="grid gap-3 sm:grid-cols-3">
        {planList(info).map((item) => {
          const paid = item.id !== 'free';
          const chosen = paid && plan === item.id;
          return (
            <button key={item.id} type="button" disabled={!paid} aria-pressed={chosen} onClick={() => setPlan(item.id)}
              className={`rounded-lg border p-4 text-left align-top ${chosen ? 'border-brand-600 ring-2 ring-brand-600 bg-brand-50' : 'border-slate-200 bg-white'}`}>
              <span className="block font-bold text-slate-900">{item.name}{info.plan === item.id && <span className="ml-2 text-xs text-emerald-700">You have this</span>}</span>
              <span className="block mt-1"><span className="text-2xl font-bold">{priceText(item.price)}</span>{paid && item.price ? <span className="text-xs text-slate-500"> per user a month</span> : null}</span>
              {item.features.map((feature) => <span key={feature} className="block mt-1 text-xs text-slate-600">✓ {feature}</span>)}
            </button>
          );
        })}
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="font-bold text-slate-900">{live ? 'Change plan or seats' : `Subscribe to ${plan === 'premium' ? 'Premium' : 'Basic'}`}</h2>
        {info.can_pay && price ? (
          <form onSubmit={subscribe} className="space-y-3">
            <p className="text-sm text-slate-600">₹{price} per user each month. Clients are free.</p>
            <label className="block text-sm font-bold text-slate-700">Number of users
              <input type="number" min={Math.max(info.seats_used, 1)} max="1000" required value={seats}
                onChange={(e) => setSeats(e.target.value)} className={`${field} max-w-[10rem] block`} />
            </label>
            {total && <p className="text-sm text-slate-900 font-bold">₹{total.toLocaleString('en-IN')} a month</p>}
            <button type="submit" disabled={busy} className={primary}>{live ? 'Update subscription' : 'Continue to payment'}</button>
            {info.state === 'trial' && !live && <p className="text-xs text-slate-500">You are not charged until the trial ends.</p>}
          </form>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">Online payment is not set up for this plan yet. Send us your details and we will set it up.</p>
            <EnquiryButton topic={plan === 'premium' ? 'premium' : 'basic'} className={primary}>Contact us</EnquiryButton>
          </div>
        )}
      </section>

      {live && (
        <button type="button" disabled={busy} className="text-sm font-bold text-rose-700 hover:underline"
          onClick={() => window.confirm('Cancel the subscription? You keep access until the paid time ends.')
            && run(billingAPI.cancel, () => 'Subscription cancelled')}>
          Cancel subscription
        </button>
      )}
    </div>
  );
};

export default Billing;
