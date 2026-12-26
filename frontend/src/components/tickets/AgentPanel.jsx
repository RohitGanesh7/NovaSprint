import React from 'react';
import { Link } from 'react-router-dom';
import { Bot, ExternalLink } from 'lucide-react';

const LABELS = { queued: 'Waiting to start', working: 'Working…', finished: 'Finished', failed: 'Failed' };

/** The coding agent on a ticket. It opens a pull request; a person reviews and merges it on GitHub. */
const AgentPanel = ({ ticket, busy, onStart }) => {
  const { agent, agent_ready: ready, can_run_agent: canRun, can_connect_repo: canConnect } = ticket;
  if (!agent && !(ready && canRun) && !canConnect) return null;

  const active = agent && (agent.status === 'queued' || agent.status === 'working');

  return (
    <section className="rounded-xl border border-sky-200 bg-sky-50/60 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Bot className="h-4 w-4 text-sky-700" />
        <h3 className="text-sm font-black text-slate-900">Coding agent</h3>
        {agent && <span role="status" className="text-xs font-bold text-slate-600">{LABELS[agent.status]}</span>}
        {active && agent.step && <span className="text-xs text-slate-500 truncate">{agent.step}</span>}
        {ready && canRun && !active && (
          <button type="button" onClick={onStart} disabled={busy} className="ml-auto px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-700 text-white hover:bg-sky-800 disabled:opacity-50">
            {agent ? 'Run again' : 'Start coding agent'}
          </button>
        )}
      </div>
      {!ready && canConnect && (
        <p className="text-sm text-slate-600 mt-2">
          To use it, <Link to="/repositories" className="font-bold text-sky-700 underline">connect a repository</Link> and
          check that AI is set up under AI settings.
        </p>
      )}
      {agent?.error && <p className="text-sm text-red-600 mt-2">{agent.error}</p>}
      {agent?.pr_url && (
        <div className="mt-2 space-y-2">
          <a href={agent.pr_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-bold text-sky-700 hover:underline">
            <ExternalLink className="h-4 w-4" /> Review the pull request
          </a>
          <p className="text-sm text-slate-700 whitespace-pre-wrap">{agent.summary}</p>
          <p className="text-xs text-slate-500">Nothing was run or tested. Read every change before you merge it.</p>
        </div>
      )}
    </section>
  );
};

export default AgentPanel;
