import React from 'react';
import { LifeBuoy } from 'lucide-react';
import EnquiryButton from './EnquiryButton';

/** The round Help button in the corner of the public pages. */
const HelpFloat = () => (
  <EnquiryButton className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-slate-900 px-4 py-3 text-sm font-bold text-white shadow-lg hover:bg-slate-700">
    <LifeBuoy className="h-5 w-5" /> 24/7 Help
  </EnquiryButton>
);

export default HelpFloat;
