import React, { useEffect, useState } from 'react';
import { UserCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { ticketsAPI } from '../../services/api';

/** Who has the ticket: pick someone, take it yourself, or follow the suggestion. */
const AssigneePanel = ({ ticket, onAssign }) => {
  const { user } = useAuth();
  const [people, setPeople] = useState([]);
  const [busy, setBusy] = useState(false);
  const { key, assignee, can_assign: canAssign, assignment_history: history = [] } = ticket;
  const assigneeId = assignee?.id ?? null;

  useEffect(() => {
    if (!canAssign) return undefined;
    let cancelled = false;
    ticketsAPI.assignees(key).then((res) => { if (!cancelled) setPeople(res.data); }).catch(() => {});
    return () => { cancelled = true; };
  }, [key, canAssign, assigneeId]);

  const assign = async (userId) => {
    setBusy(true);
    await onAssign(userId);
    setBusy(false);
  };

  const suggestion = people.find((p) => p.suggested);
  const canTake = people.some((p) => p.id === user?.id) && assigneeId !== user?.id;
  const button = 'px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50';

  return (
    <section>
      <h3 className="flex items-center gap-2 text-sm font-black text-slate-900  mb-2">
        <UserCheck className="h-4 w-4 text-brand-600" /> Assignee
      </h3>
      {!canAssign && <p className="text-sm text-slate-700">{assignee?.name || 'Unassigned'}</p>}
      {canAssign && (
        <>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Assignee" value={assigneeId ?? ''} disabled={busy}
              onChange={(e) => assign(e.target.value ? Number(e.target.value) : null)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm min-w-[16rem] focus:outline-none focus:border-brand-600"
            >
              <option value="">Unassigned</option>
              {assignee && !people.some((p) => p.id === assignee.id) && <option value={assignee.id}>{assignee.name}</option>}
              {people.map((p) => (
                <option key={p.id} value={p.id}>{p.name} · {p.role.replace(/_/g, ' ').toLowerCase()} · {p.open_count} open</option>
              ))}
            </select>
            {canTake && <button type="button" disabled={busy} onClick={() => assign(user.id)} className={button}>Assign to me</button>}
          </div>
          {suggestion && !assignee && (
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-700">
              <span>Suggested: <b>{suggestion.name}</b> <span className="text-slate-500">({suggestion.reason})</span></span>
              <button type="button" disabled={busy} onClick={() => assign(suggestion.id)} className={button}>Assign</button>
            </p>
          )}
          {suggestion && assignee && (
            <p className="mt-1 text-xs text-slate-500">Least busy match if you reassign: {suggestion.name} ({suggestion.reason})</p>
          )}
        </>
      )}
      {history.length > 0 && (
        <details className="mt-2 text-xs text-slate-500">
          <summary className="cursor-pointer font-bold">History</summary>
          <ul className="mt-1 space-y-1">
            {history.map((h) => (
              <li key={`${h.at}-${h.to}`}>
                {h.by || 'Someone'}: {h.from || 'Unassigned'} → {h.to || 'Unassigned'}
                <span className="text-slate-400"> · {new Date(h.at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
};

export default AssigneePanel;
