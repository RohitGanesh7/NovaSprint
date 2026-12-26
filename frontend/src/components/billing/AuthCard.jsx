import React from 'react';
import { Zap } from 'lucide-react';
import { BRAND } from '../../brand';
import HelpFloat from '../support/HelpFloat';
import { field, primary, secondary } from './styles';

export { field, primary, secondary };

const AuthCard = ({ title, children }) => (
  <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-12">
    <div className="w-full max-w-sm rounded-lg bg-white border border-slate-200 shadow-md p-8">
      <div className="flex items-center justify-center gap-2 mb-5">
        <div className="h-8 w-8 rounded bg-brand-600 flex items-center justify-center text-white"><Zap className="h-4 w-4" /></div>
        <p className="text-xl font-bold text-slate-900">{BRAND}</p>
      </div>
      <h1 className="text-center text-base font-bold text-slate-900 mb-4">{title}</h1>
      {children}
    </div>
    <HelpFloat />
  </div>
);

export default AuthCard;
