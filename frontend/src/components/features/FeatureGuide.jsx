import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronUp, Lock } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import usePlan from '../billing/usePlan';
import { BRAND } from '../../brand';
import { FEATURES } from './features';

const KEY = 'featureGuideClosed';

/** On the dashboard: everything the product does, and what needs a bigger plan. */
const FeatureGuide = () => {
  const { user } = useAuth();
  const [closed, setClosed] = useState(() => localStorage.getItem(KEY) === 'yes');
  const { info, has } = usePlan();
  const admin = user?.role === 'COMPANY_ADMIN';

  const planText = {
    included: 'all features included',
    trial: 'Premium trial',
    active: info?.plan === 'basic' ? 'Basic plan' : 'Premium plan',
    free: 'Free plan',
    expired: 'Free plan, over the user limit',
  }[info?.state];

  const toggle = () => {
    localStorage.setItem(KEY, closed ? 'no' : 'yes');
    setClosed(!closed);
  };

  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      <button type="button" onClick={toggle} aria-expanded={!closed} className="flex w-full items-center justify-between px-5 py-3 text-left">
        <span className="text-sm font-bold text-slate-900">
          What you can do in {BRAND}
          {planText && <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Your plan: {planText}</span>}
        </span>
        <span className="flex items-center gap-1 text-xs font-bold text-brand-600">
          {closed ? <>Show <ChevronDown className="h-4 w-4" /></> : <>Hide <ChevronUp className="h-4 w-4" /></>}
        </span>
      </button>
      {!closed && (
        <div className="grid gap-3 border-t border-slate-100 p-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
          {FEATURES.map(({ icon: Icon, title, text, to, needs, plan, adminOnly }) => {
            const locked = needs && !has(needs);
            // Only the company admin can open billing or connect a repository.
            const target = locked ? (admin ? '/billing' : null) : (adminOnly && !admin ? '/tasks' : to);
            const body = (
              <>
                <span className="flex items-center justify-between">
                  <Icon className={`h-5 w-5 ${locked ? 'text-slate-400' : 'text-brand-600'}`} />
                  <span className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-bold ${locked ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-700'}`}>
                    {locked ? <><Lock className="h-3 w-3" />Needs {plan}</> : 'Included'}
                  </span>
                </span>
                <span className="mt-2 block text-sm font-bold text-slate-900">{title}</span>
                <span className="mt-1 block text-xs text-slate-500">{text}</span>
              </>
            );
            const box = 'block rounded-lg border border-slate-200 p-3';
            return target
              ? <Link key={title} to={target} className={`${box} hover:border-brand-600 hover:bg-brand-50/40`}>{body}</Link>
              : <div key={title} className={box}>{body}</div>;
          })}
        </div>
      )}
    </section>
  );
};

export default FeatureGuide;
