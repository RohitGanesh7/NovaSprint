import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { billingAPI } from '../../services/api';
import { primary } from './AuthCard';

/** Shows the page only if the company's plan includes it. The server checks too. */
const UpgradeGate = ({ feature, title, plan, children }) => {
  const [info, setInfo] = useState(undefined);

  useEffect(() => {
    billingAPI.status().then((res) => setInfo(res.data)).catch(() => setInfo(null));
  }, []);

  if (info === undefined) return <p className="text-sm text-slate-500">Loading…</p>;
  if (!info?.features || info.features.includes(feature)) return children;
  return (
    <div className="max-w-md mx-auto mt-16 rounded-lg border border-slate-200 bg-white p-8 text-center space-y-3">
      <Lock className="h-8 w-8 mx-auto text-brand-600" />
      <h1 className="text-lg font-bold text-slate-900">{title} is part of the {plan} plan</h1>
      {info.can_manage
        ? <Link to="/billing" className={`${primary} inline-block`}>See plans</Link>
        : <p className="text-sm text-slate-600">Ask your company admin to upgrade.</p>}
    </div>
  );
};

export default UpgradeGate;
