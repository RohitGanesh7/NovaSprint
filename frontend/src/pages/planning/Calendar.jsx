import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import usePlanning, { DONE, toDay, toText, todayText } from './usePlanning';
import ProjectFilter from './ProjectFilter';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const Calendar = () => {
  const { data, error, projectId, setProjectId } = usePlanning();
  const today = todayText();
  const [month, setMonth] = useState(today.slice(0, 7)); // YYYY-MM
  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!data) return <p className="text-sm text-slate-500">Loading…</p>;

  const [year, number] = month.split('-').map(Number);
  const shift = (by) => setMonth(new Date(Date.UTC(year, number - 1 + by, 1)).toISOString().slice(0, 7));
  const first = toDay(`${month}-01`);
  const last = Math.round(Date.UTC(year, number, 0) / 86400000);
  // Weeks start on Monday; day 0 (1 January 1970) was a Thursday.
  const start = first - ((first + 3) % 7);
  const end = last + (6 - ((last + 3) % 7));
  const days = [];
  for (let day = start; day <= end; day += 1) days.push(toText(day));

  const events = (date) => [
    ...data.sprints.filter((s) => s.start === date).map((s) => ({ key: `a${s.id}`, to: `/sprints/${s.id}/board`, text: `${s.name} starts`, style: 'bg-brand-600 text-white' })),
    ...data.sprints.filter((s) => s.end === date).map((s) => ({ key: `b${s.id}`, to: `/sprints/${s.id}/board`, text: `${s.name} ends`, style: 'bg-slate-700 text-white' })),
    ...data.tickets.filter((t) => t.due_date === date).map((t) => ({
      key: t.key,
      to: `/tickets/${t.key}`,
      text: `${t.key} ${t.title}`,
      style: DONE.includes(t.status) ? 'bg-emerald-100 text-emerald-900' : date < today ? 'bg-red-100 text-red-900' : 'bg-brand-50 text-brand-700',
    })),
  ];
  const title = new Date(first * 86400000).toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const button = 'rounded border border-slate-300 bg-white px-2 py-1.5 text-sm font-bold text-slate-700 hover:bg-slate-50';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-2xl font-bold text-slate-900">{title}</h1>
        <ProjectFilter projects={data.projects} value={projectId} onChange={setProjectId} />
        <button type="button" className={button} onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></button>
        <button type="button" className={button} onClick={() => setMonth(today.slice(0, 7))}>Today</button>
        <button type="button" className={button} onClick={() => shift(1)} aria-label="Next month"><ChevronRight className="h-4 w-4" /></button>
      </div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[700px] grid-cols-7 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200">
          {WEEKDAYS.map((name) => <div key={name} className="bg-slate-50 px-2 py-1.5 text-[11px] font-bold uppercase text-slate-500">{name}</div>)}
          {days.map((date) => (
            <div key={date} className={`min-h-[104px] p-1.5 ${date.startsWith(month) ? 'bg-white' : 'bg-slate-50'}`}>
              <span className={`inline-block min-w-[20px] rounded-full px-1 text-center text-xs font-bold ${date === today ? 'bg-brand-600 text-white' : date.startsWith(month) ? 'text-slate-700' : 'text-slate-400'}`}>
                {Number(date.slice(8))}
              </span>
              <div className="mt-1 space-y-1">
                {events(date).map((event) => (
                  <Link key={event.key} to={event.to} title={event.text} className={`block truncate rounded px-1.5 py-0.5 text-[11px] font-bold ${event.style}`}>{event.text}</Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <p className="text-xs text-slate-500">Set a ticket’s due date on the ticket, and it appears here.</p>
    </div>
  );
};

export default Calendar;
