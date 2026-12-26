import React from 'react';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import toast from 'react-hot-toast';

export const PlanTag = ({ plan }) => (
  <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-800 whitespace-nowrap">
    <Lock className="h-3 w-3" />{plan}
  </span>
);

/** Stands where a button would be. The admin goes to Billing; others are told whom to ask. */
export const LockedButton = ({ plan, canManage, children, className = '' }) => {
  const style = `inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 ${className}`;
  const body = <><Lock className="h-3 w-3" />{children}: needs {plan}</>;
  return canManage
    ? <Link to="/billing" onClick={(e) => e.stopPropagation()} className={style}>{body}</Link>
    : (
      <button type="button" className={style} onClick={(e) => { e.stopPropagation(); toast(`Ask your company admin to upgrade to ${plan}.`); }}>
        {body}
      </button>
    );
};
