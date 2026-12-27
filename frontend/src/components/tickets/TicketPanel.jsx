import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Link2, Tag, X } from 'lucide-react';
import { ticketsAPI } from '../../services/api';
import TriageSuggestions from './TriageSuggestions';
import AgentPanel from './AgentPanel';
import usePlan from '../billing/usePlan';
import { LockedButton } from '../billing/Locked';
import AssigneePanel from './AssigneePanel';

const LINK_TYPES = ['relates to', 'blocks', 'is blocked by', 'duplicates', 'is duplicated by'];

const errorText = (error, fallback) => {
  const detail = error.response?.data?.detail;
  return typeof detail === 'string' ? detail : fallback;
};

/**
 * The two-column body of a ticket page. The main column takes `children`, the
 * linked tickets and `after`; the side column has the people, labels, agents and `details`.
 */
const TicketPanel = ({ ticketKey, onAssigned, children, after, details }) => {
  const [ticket, setTicket] = useState(null);
  const [label, setLabel] = useState('');
  const [linkType, setLinkType] = useState(LINK_TYPES[0]);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState([]);
  const [triaging, setTriaging] = useState(false);
  const [starting, setStarting] = useState(false);
  const { info, has } = usePlan();

  const load = useCallback(() => {
    ticketsAPI.get(ticketKey).then((res) => setTicket(res.data)).catch(() => setTicket(null));
  }, [ticketKey]);

  useEffect(() => { load(); }, [load]);

  // Agents work in the background: check back until they have finished.
  const running = ticket?.triage?.status === 'running' || ['queued', 'working'].includes(ticket?.agent?.status);
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [running, load]);

  useEffect(() => {
    if (query.trim().length < 2) {
      setMatches([]);
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      ticketsAPI.search(query)
        .then((res) => { if (!cancelled) setMatches(res.data.filter((m) => m.key !== ticketKey)); })
        .catch(() => {});
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query, ticketKey]);

  const columns = (main, side) => (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-6">{main}</div>
      <aside className="space-y-4">{side}</aside>
    </div>
  );

  if (!ticket) return columns(<>{children}{after}</>, details);

  const run = async (request, fallback) => {
    try {
      const res = await request;
      setTicket(res.data);
      return true;
    } catch (error) {
      toast.error(errorText(error, fallback));
      return false;
    }
  };

  const runTriage = async () => {
    setTriaging(true);
    await run(ticketsAPI.runTriage(ticketKey), 'The triage agent could not run');
    setTriaging(false);
  };

  const startAgent = async (feedback) => {
    setStarting(true);
    const started = await run(ticketsAPI.startAgent(ticketKey, feedback), 'AI Fix could not start');
    setStarting(false);
    return started;
  };

  const stopAgent = () => run(ticketsAPI.stopAgent(ticketKey), 'AI Fix could not be stopped');

  const addLabel = async (e) => {
    e.preventDefault();
    if (!label.trim()) return;
    if (await run(ticketsAPI.setLabels(ticketKey, [...ticket.labels, label]), 'Could not add the label')) setLabel('');
  };

  const addLink = async (target) => {
    if (await run(ticketsAPI.addLink(ticketKey, linkType, target), 'Could not link the tickets')) setQuery('');
  };

  const input = 'rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:outline-none focus:border-brand-600';

  const card = 'rounded border border-slate-200 p-4';

  return columns(
    <>
      {children}
      <section>
        <h3 className="flex items-center gap-2 text-sm font-black text-slate-900  mb-2">
          <Link2 className="h-4 w-4 text-brand-600" /> Linked tickets
        </h3>
        <ul className="space-y-1.5 mb-3">
          {ticket.links.map((link) => (
            <li key={link.link_id} className="flex items-center gap-2 text-sm">
              <span className="w-28 shrink-0 text-xs font-bold text-slate-400">{link.link_type}</span>
              <Link to={`/tickets/${link.key}`} className="font-mono text-xs font-bold text-brand-600 hover:underline shrink-0">{link.key}</Link>
              <span className="truncate text-slate-700">{link.title}</span>
              <span className="ml-auto shrink-0 text-[11px] font-bold uppercase text-slate-500">{(link.status || '').replace(/_/g, ' ')}</span>
              {ticket.can_edit && (
                <button type="button" aria-label={`Unlink ${link.key}`} className="text-slate-400 hover:text-red-600" onClick={() => run(ticketsAPI.removeLink(ticketKey, link.link_id), 'Could not remove the link')}>
                  <X className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
          {ticket.links.length === 0 && <li className="text-sm text-slate-400">No linked tickets</li>}
        </ul>
        {ticket.can_edit && (
          <div className="flex flex-wrap gap-2">
            <select value={linkType} onChange={(e) => setLinkType(e.target.value)} className={input} aria-label="Link type">
              {LINK_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by key or title" className={`${input} flex-1 min-w-[12rem]`} />
          </div>
        )}
        {matches.length > 0 && (
          <ul className="mt-2 border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-48 overflow-y-auto">
            {matches.map((match) => (
              <li key={match.key}>
                <button type="button" onClick={() => addLink(match.key)} className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 flex gap-2">
                  <span className="font-mono text-xs font-bold text-slate-500">{match.key}</span>
                  <span className="truncate">{match.title}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <AgentPanel ticket={ticket} busy={starting} onStart={startAgent} onStop={stopAgent} />
      {after}
    </>,
    <>
      <div className={card}>
        <AssigneePanel
          ticket={ticket}
          onAssign={async (userId) => {
            const done = await run(ticketsAPI.assign(ticketKey, userId), 'Could not assign the ticket');
            if (done && onAssigned) onAssigned();
          }}
        />
      </div>
      <div className={card}>
      <section>
        <h3 className="flex items-center gap-2 text-sm font-black text-slate-900  mb-2">
          <Tag className="h-4 w-4 text-brand-600" /> Labels
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          {ticket.labels.map((name) => (
            <span key={name} className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-brand-50 border border-brand-100 text-xs font-bold text-brand-700">
              {name}
              {ticket.can_edit && (
                <button type="button" aria-label={`Remove label ${name}`} onClick={() => run(ticketsAPI.setLabels(ticketKey, ticket.labels.filter((l) => l !== name)), 'Could not remove the label')}>
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
          {ticket.can_edit && (
            <form onSubmit={addLabel} className="w-full">
              <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={30} placeholder="Add a label and press Enter" className={`${input} w-full`} />
            </form>
          )}
          {!ticket.can_edit && ticket.labels.length === 0 && <span className="text-sm text-slate-400">No labels</span>}
        </div>
      </section>

      </div>
      <div className={card}>
        <label className="block text-sm font-black text-slate-900">
          Due date
          <input
            key={ticket.due_date || 'none'} type="date" min="2000-01-01" max="2100-12-31"
            defaultValue={ticket.due_date || ''} disabled={!ticket.can_edit}
            // Saved on leaving the box: while a year is being typed it is briefly 0002.
            onBlur={(e) => e.target.value !== (ticket.due_date || '') && run(ticketsAPI.setDue(ticketKey, e.target.value), 'Could not save the date')}
            onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
            className={`${input} mt-2 w-full font-normal`}
          />
        </label>
      </div>
      {ticket.can_edit && !has('ai') && (
        <div className={card}>
          <h3 className="text-sm font-black text-slate-900 mb-1">AI help</h3>
          <p className="text-xs text-slate-500 mb-2">Suggested labels and links, and draft pull requests.</p>
          <LockedButton plan="Premium" canManage={info?.can_manage}>AI</LockedButton>
        </div>
      )}
      <TriageSuggestions
        ticket={ticket}
        busy={triaging}
        onRun={runTriage}
        onAccept={() => run(ticketsAPI.acceptTriage(ticketKey), 'Could not add the suggestions')}
        onDismiss={() => run(ticketsAPI.dismissTriage(ticketKey), 'Could not dismiss the suggestions')}
      />
      {details}
    </>
  );
};

export default TicketPanel;
