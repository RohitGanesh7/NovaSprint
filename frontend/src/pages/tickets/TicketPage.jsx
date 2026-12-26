import React, { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import TicketPanel from '../../components/tickets/TicketPanel';
import PriorityIcon from '../../components/tickets/PriorityIcon';
import { ticketsAPI } from '../../services/api';

/** /tickets/SHOP-27 opens a task's page, or shows a bug. */
const TicketPage = () => {
  const { ticketKey } = useParams();
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    setState({ loading: true });
    ticketsAPI.get(ticketKey)
      .then((res) => setState({ ticket: res.data }))
      .catch(() => setState({}));
  }, [ticketKey]);

  if (state.loading) return <p className="p-8 text-sm text-slate-500">Loading…</p>;
  const { ticket } = state;
  if (!ticket) return <p className="p-8 text-sm text-slate-600">Ticket not found. <Link to="/dashboard" className="text-brand-600 font-bold">Go to dashboard</Link></p>;
  if (ticket.type === 'task') return <Navigate to={`/tasks/${ticket.id}`} replace />;

  return (
    <div className="max-w-7xl mx-auto w-full pb-10">
      <p className="text-sm text-slate-500">Bugs / {ticket.key}</p>
      <h1 className="text-2xl font-bold text-slate-900 mb-4">{ticket.title}</h1>
      <TicketPanel
        key={ticket.key}
        ticketKey={ticket.key}
        details={
          <div className="rounded border border-slate-200 p-4 text-sm space-y-2">
            <p className="flex justify-between"><span className="text-slate-500">Status</span><span className="capitalize">{(ticket.status || '').replace(/_/g, ' ')}</span></p>
            <p className="flex justify-between"><span className="text-slate-500">Priority</span><span className="flex items-center gap-1 capitalize"><PriorityIcon priority={ticket.priority} />{ticket.priority}</span></p>
          </div>
        }
      >
        <section>
          <h2 className="mb-1 text-sm font-bold text-slate-900">Description</h2>
          <p className="whitespace-pre-wrap text-sm text-slate-700">{ticket.description || 'No description'}</p>
        </section>
      </TicketPanel>
    </div>
  );
};

export default TicketPage;
