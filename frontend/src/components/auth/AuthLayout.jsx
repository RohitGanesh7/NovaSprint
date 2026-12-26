import React from 'react';
import { Link } from 'react-router-dom';
import { Zap, Bug, Kanban, MessageSquare, Sparkles } from 'lucide-react';
import HelpFloat from '../support/HelpFloat';
import { BRAND } from '../../brand';

const FEATURES = [
  [Kanban, 'Sprint boards, timeline and calendar'],
  [Bug, 'Tickets and bug tracking'],
  [MessageSquare, 'Team chat built in'],
  [Sparkles, 'AI that sorts tickets and drafts code'],
];

/** Shared split-screen layout for authentication pages (brand panel + card). */
const AuthLayout = ({ title, children, modals = null }) => (
  <div className="min-h-screen bg-slate-50 flex">
    <div className="hidden w-1/2 flex-col justify-between bg-gradient-to-br from-brand-700 via-brand-600 to-brand-700 p-12 text-white lg:flex">
      <Link to="/" title="Home page" className="flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded bg-white text-brand-700">
          <Zap className="h-5 w-5" />
        </span>
        <span className="text-xl font-bold">{BRAND}</span>
      </Link>
      <div className="max-w-md">
        <h1 className="text-4xl font-[750] leading-tight">
          Plan the work, track it, and talk about it in one place
        </h1>
        <ul className="mt-8 space-y-4">
          {FEATURES.map(([Icon, line]) => (
            <li key={line} className="flex items-center gap-3 text-base">
              <span className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-white/15">
                <Icon className="h-5 w-5" />
              </span>
              {line}
            </li>
          ))}
        </ul>
      </div>
      <p className="text-sm text-brand-100">Free for small teams. No card needed.</p>
    </div>

    <div className="flex-1 flex items-center justify-center py-12 px-4">
      <div className="w-full max-w-sm rounded-[16px] bg-white border border-slate-200 shadow-[0_24px_60px_-30px_rgba(9,30,66,0.45)] p-8">
        <Link to="/" title="Home page" className="flex items-center justify-center gap-2 mb-5 lg:hidden">
          <div className="h-8 w-8 rounded bg-brand-600 flex items-center justify-center text-white">
            <Zap className="h-4 w-4" />
          </div>
          <p className="text-xl font-bold text-slate-900">{BRAND}</p>
        </Link>
        <h2 className="text-center text-base font-bold text-slate-900">{title}</h2>
        {children}
      </div>
    </div>

    {modals}
    <HelpFloat />
  </div>
);

export default AuthLayout;
