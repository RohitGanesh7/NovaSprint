import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ExternalLink, Loader2, Sparkles, X } from 'lucide-react';

const LABELS = { queued: 'Waiting to start', working: 'Working…', finished: 'Finished', failed: 'Failed', stopped: 'Stopped' };
const BADGES = {
  passed: ['Tests passed', 'bg-emerald-100 text-emerald-800'],
  failed: ['Tests still failing', 'bg-red-100 text-red-800'],
  none: ['Not tested', 'bg-amber-100 text-amber-800'],
  unknown: ['Check the tests', 'bg-amber-100 text-amber-800'],
};

const Step = ({ state, title, text }) => (
  <li className="flex gap-2">
    <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-white ${state === 'bad' ? 'bg-red-500' : state === 'busy' ? 'bg-violet-500' : 'bg-emerald-500'}`}>
      {state === 'bad' ? <X className="h-3 w-3" /> : state === 'busy' ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
    </span>
    <div className="min-w-0">
      <p className="text-sm font-bold text-slate-900">{title}</p>
      {text && <p className="text-sm text-slate-600 break-words">{text}</p>}
    </div>
  </li>
);

/** AI Fix on a ticket: it writes a pull request and the project's tests check it. A person merges it on GitHub. */
const AgentPanel = ({ ticket, busy, onStart, onStop }) => {
  const [feedback, setFeedback] = useState('');
  const { agent, agent_ready: ready, can_run_agent: canRun, can_connect_repo: canConnect } = ticket;
  if (!agent && !(ready && canRun) && !canConnect) return null;

  const active = agent && (agent.status === 'queued' || agent.status === 'working');
  const report = agent?.report || {};
  const tries = report.tries || [];
  const badge = !active && agent?.status === 'finished' && BADGES[agent.tests];

  const retry = async (e) => {
    e.preventDefault();
    if (await onStart(feedback.trim())) setFeedback('');
  };

  return (
    <section className="rounded-xl border border-violet-200 bg-violet-50/60 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Sparkles className="h-4 w-4 text-violet-700" />
        <h3 className="text-sm font-black text-slate-900">AI Fix</h3>
        {agent && <span role="status" className="text-xs font-bold text-slate-600">{LABELS[agent.status]}</span>}
        {badge && <span className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${badge[1]}`}>{badge[0]}</span>}
        {ready && canRun && !active && (
          <button type="button" onClick={() => onStart('')} disabled={busy} className="ml-auto px-3 py-1.5 rounded-lg text-xs font-bold bg-violet-700 text-white hover:bg-violet-800 disabled:opacity-50">
            {agent ? 'Run again' : 'AI Fix'}
          </button>
        )}
        {active && canRun && (
          <button type="button" onClick={onStop} className="ml-auto px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50">Stop</button>
        )}
      </div>
      {active && agent.step && <p className="mt-2 text-xs text-slate-500 break-words">{agent.step}</p>}
      {!ready && canConnect && (
        <p className="text-sm text-slate-600 mt-2">
          To use it, <Link to="/repositories" className="font-bold text-violet-700 underline">connect a repository</Link> and
          check that AI is set up under AI settings.
        </p>
      )}
      {agent?.error && <p className="text-sm text-red-600 mt-2">{agent.error}</p>}

      {(report.problem || report.cause || agent?.summary) && (
        <ul className="mt-3 space-y-2">
          {report.problem && <Step title="Understood the problem" text={report.problem} />}
          {report.cause && <Step title="Found the cause" text={report.cause} />}
          {agent.summary && <Step title="Wrote the change" text={agent.summary} />}
          {tries.map((item, index) => (
            // eslint-disable-next-line react/no-array-index-key
            <Step key={index} state={item.result === 'passed' ? 'ok' : 'bad'} title={`Test run ${index + 1}`} text={item.text} />
          ))}
          {active && agent.tests === 'running' && <Step state="busy" title="Testing on GitHub" />}
          {report.note && <Step state="bad" title="Could not correct it further" text={report.note} />}
        </ul>
      )}

      {agent?.pr_url && (
        <div className="mt-3 space-y-2">
          <a href={agent.pr_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-bold text-violet-700 hover:underline">
            <ExternalLink className="h-4 w-4" /> Review the pull request
          </a>
          <p className="text-xs text-slate-500">
            {agent.tests === 'passed' ? 'Passing tests do not prove it is right.' : 'This change is not proven by tests.'} Read it before you merge it.
          </p>
        </div>
      )}

      {agent?.pr_url && ready && canRun && !active && (
        <form onSubmit={retry} className="mt-3 space-y-2">
          <textarea aria-label="Tell AI what is still wrong" value={feedback} onChange={(e) => setFeedback(e.target.value)} rows={2} maxLength={2000}
            placeholder="Tell AI what is still wrong" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:border-violet-600" />
          <button type="submit" disabled={busy || !feedback.trim()} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50">
            Fix it again
          </button>
        </form>
      )}
    </section>
  );
};

export default AgentPanel;
