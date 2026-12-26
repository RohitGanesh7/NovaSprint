import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { billingAPI } from '../../services/api';

export const daysLeft = (date) => Math.max(0, Math.ceil((new Date(date) - Date.now()) / 86400000));

/** A line under the header when the trial is running or has ended. */
const BillingBanner = () => {
  const [info, setInfo] = useState(null);
  const { pathname } = useLocation();

  useEffect(() => {
    billingAPI.status().then((res) => setInfo(res.data)).catch(() => setInfo(null));
  }, [pathname]);

  if (!info || !['trial', 'expired'].includes(info.state)) return null;
  const ended = info.state === 'expired';
  const days = daysLeft(info.trial_ends_at);
  return (
    <div className={`px-6 py-2 text-sm font-medium border-b ${ended ? 'bg-rose-50 text-rose-800 border-rose-200' : 'bg-brand-50 text-brand-700 border-brand-100'}`}>
      {ended ? `The Free plan is for up to ${info.free_users} users. You can read everything, but not make changes.`
        : `Premium trial: ${days} ${days === 1 ? 'day' : 'days'} left.`}{' '}
      {info.can_manage
        ? <Link to="/billing" className="font-bold underline">{ended ? 'Subscribe' : 'See plans'}</Link>
        : ended && 'Ask your company admin to subscribe.'}
    </div>
  );
};

export default BillingBanner;
