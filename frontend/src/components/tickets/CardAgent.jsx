import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';

const RESULTS = {
  passed: ['✓ Tests passed', 'text-emerald-700'],
  failed: ['✕ Tests still failing', 'text-red-600'],
  none: ['Not tested', 'text-amber-700'],
  unknown: ['Check the tests', 'text-amber-700'],
};

/** The AI Fix line at the bottom of a board card. */
const CardAgent = ({ ticketKey, agent, canRun, busy, onStart, onStop }) => {
  if (!agent && !canRun) return null;
  const active = agent && (agent.status === 'queued' || agent.status === 'working');
  let status = null;
  if (active) status = [agent.tests === 'running' ? 'AI is testing…' : 'AI is working…', 'text-violet-700'];
  else if (agent?.status === 'failed') status = ['AI Fix failed', 'text-red-600'];
  else if (agent?.status === 'stopped') status = ['Stopped', 'text-slate-500'];
  else if (agent) status = RESULTS[agent.tests] || ['Fix ready', 'text-slate-600'];

  return (
    <div className="mt-2 flex items-center gap-2 border-t border-slate-100 pt-2 text-xs font-bold">
      {status && <Link to={`/tickets/${ticketKey}`} className={`min-w-0 truncate hover:underline ${status[1]}`}>{status[0]}</Link>}
      <span className="ml-auto flex shrink-0 items-center gap-2">
        {agent?.pr_url && !active && <a href={agent.pr_url} target="_blank" rel="noopener noreferrer" className="text-brand-700 hover:underline">Review ↗</a>}
        {active && canRun && <button type="button" onClick={onStop} className="text-slate-500 hover:text-slate-800">Stop</button>}
        {canRun && !active && agent?.tests !== 'passed' && (
          <button type="button" onClick={onStart} disabled={busy} aria-label={`AI Fix ${ticketKey}`}
            className="inline-flex items-center gap-1 rounded-[6px] border border-violet-200 bg-violet-50 px-2 py-1 text-violet-700 hover:bg-violet-100 disabled:opacity-50">
            <Sparkles className="h-3 w-3" /> AI Fix
          </button>
        )}
      </span>
    </div>
  );
};

export default CardAgent;
