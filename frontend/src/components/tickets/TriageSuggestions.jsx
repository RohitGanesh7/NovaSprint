import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';

/** What the triage agent suggests. Nothing changes until someone accepts. */
const TriageSuggestions = ({ ticket, busy, onRun, onAccept, onDismiss }) => {
  const { triage, ai_enabled: aiEnabled, can_edit: canEdit } = ticket;
  if (!canEdit || (!aiEnabled && triage?.status !== 'ready')) return null;

  const status = busy ? 'running' : triage?.status;
  const button = 'px-3 py-1.5 rounded-lg text-xs font-bold disabled:opacity-50';

  return (
    <section className="rounded-xl border border-violet-200 bg-violet-50/60 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Sparkles className="h-4 w-4 text-violet-600" />
        <h3 className="text-sm font-black text-slate-900">Triage agent</h3>
        <span role="status" className="text-xs text-slate-500">
          {status === 'running' && 'Working…'}
          {status === 'ready' && 'Finished'}
          {status === 'none' && 'Nothing to suggest'}
          {status === 'accepted' && 'Suggestions added'}
          {status === 'dismissed' && 'Suggestions dismissed'}
          {status === 'failed' && triage.error}
        </span>
        {status !== 'running' && status !== 'ready' && (
          <button type="button" onClick={onRun} className={`${button} ml-auto border border-violet-200 bg-white text-violet-700`}>
            {triage ? 'Run again' : 'Suggest labels and links'}
          </button>
        )}
      </div>

      {status === 'ready' && (
        <div className="mt-3 space-y-2">
          {triage.labels.length > 0 && (
            <p className="text-sm text-slate-700">
              <span className="font-bold">Labels: </span>
              {triage.labels.map((name) => (
                <span key={name} className="inline-block mr-1 px-2 py-0.5 rounded-md bg-white border border-violet-200 text-xs font-bold text-violet-700">{name}</span>
              ))}
            </p>
          )}
          {triage.links.map((link) => (
            <p key={link.key} className="text-sm text-slate-700">
              <span className="font-bold">{link.link_type} </span>
              <Link to={`/tickets/${link.key}`} className="font-mono text-xs font-bold text-brand-600 hover:underline">{link.key}</Link>
              {' '}{link.title}
              {link.reason && <span className="block text-xs text-slate-500">{link.reason}</span>}
            </p>
          ))}
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onAccept} className={`${button} bg-violet-600 text-white hover:bg-violet-700`}>Accept all</button>
            <button type="button" onClick={onDismiss} className={`${button} border border-slate-200 bg-white text-slate-700`}>Dismiss</button>
          </div>
        </div>
      )}
    </section>
  );
};

export default TriageSuggestions;
