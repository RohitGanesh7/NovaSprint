import React from 'react';
import { Link } from 'react-router-dom';
import usePlanning, { DONE, toDay, toText, todayText } from './usePlanning';
import ProjectFilter from './ProjectFilter';

const DAY = 18; // pixels
const LABEL = 260;

/** A ticket runs from its sprint's start (or its due date) to its due date (or the sprint's end). */
const span = (ticket, sprint) => {
  const end = ticket.due_date ? toDay(ticket.due_date) : sprint && toDay(sprint.end);
  if (!end) return null;
  return [sprint ? Math.min(toDay(sprint.start), end) : end, end];
};

const buildRows = ({ projects, sprints, tickets }) => {
  const rows = [];
  let undated = 0;
  projects.forEach((project) => {
    const own = [];
    const add = (ticket, sprint) => {
      const range = span(ticket, sprint);
      if (range) own.push({ kind: 'ticket', key: ticket.key, ticket, range });
      else undated += 1;
    };
    sprints.filter((s) => s.project_id === project.id).forEach((sprint) => {
      own.push({ kind: 'sprint', key: `s${sprint.id}`, sprint, range: [toDay(sprint.start), toDay(sprint.end)] });
      tickets.filter((t) => t.sprint_id === sprint.id).forEach((t) => add(t, sprint));
    });
    tickets.filter((t) => t.project_id === project.id && !t.sprint_id).forEach((t) => add(t, null));
    if (own.length) rows.push({ kind: 'project', key: `p${project.id}`, title: project.title }, ...own);
  });
  return { rows, undated };
};

const Timeline = () => {
  const { data, error, projectId, setProjectId } = usePlanning();
  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!data) return <p className="text-sm text-slate-500">Loading…</p>;

  const { rows, undated } = buildRows(data);
  const today = toDay(todayText());
  const ranges = rows.filter((r) => r.range).map((r) => r.range);
  const first = Math.min(today, ...ranges.map((r) => r[0])) - 3;
  const last = Math.max(today + 14, ...ranges.map((r) => r[1])) + 7;
  // Weeks start on Monday; day 0 (1 January 1970) was a Thursday.
  const start = first - ((first + 3) % 7);
  const weeks = [];
  for (let day = start; day <= last; day += 7) weeks.push(day);
  const width = weeks.length * 7 * DAY;
  const place = ([from, to]) => ({ left: (from - start) * DAY, width: (to - from + 1) * DAY });
  const label = (day) => new Date(day * 86400000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Timeline</h1>
        <ProjectFilter projects={data.projects} value={projectId} onChange={setProjectId} />
      </div>
      {rows.length === 0 ? (
        <p className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Nothing has a date yet. Create a sprint, or set a due date on a ticket.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <div style={{ width: LABEL + width }}>
            <div className="flex border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500">
              <div className="sticky left-0 z-20 shrink-0 bg-slate-50 px-3 py-2" style={{ width: LABEL }}>Work</div>
              {weeks.map((day) => <div key={day} className="shrink-0 border-l border-slate-200 px-1 py-2" style={{ width: 7 * DAY }}>{label(day)}</div>)}
            </div>
            {rows.map((row) => (
              <div key={row.key} className="flex h-8 border-b border-slate-100">
                <div className="sticky left-0 z-10 flex shrink-0 items-center gap-2 truncate border-r border-slate-200 bg-white px-3 text-sm" style={{ width: LABEL }}>
                  {row.kind === 'project' && <span className="truncate font-bold text-slate-900">{row.title}</span>}
                  {row.kind === 'sprint' && <Link to={`/sprints/${row.sprint.id}/board`} className="truncate pl-2 font-bold text-brand-700 hover:underline">{row.sprint.name}</Link>}
                  {row.kind === 'ticket' && (
                    <Link to={`/tickets/${row.ticket.key}`} title={row.ticket.title} className="truncate pl-4 text-slate-700 hover:underline">
                      <span className="mr-1 font-mono text-xs text-slate-500">{row.ticket.key}</span>{row.ticket.title}
                    </Link>
                  )}
                </div>
                <div className="relative" style={{ width }}>
                  <div className="absolute inset-y-0 w-px bg-red-400" style={{ left: (today - start) * DAY + DAY / 2 }} />
                  {row.kind === 'sprint' && (
                    <div className="absolute top-1.5 flex h-5 items-center overflow-hidden whitespace-nowrap rounded bg-brand-600 px-2 text-[11px] font-bold text-white" style={place(row.range)} title={`${row.sprint.start} to ${row.sprint.end}`}>
                      {label(row.range[0])} to {label(row.range[1])}
                    </div>
                  )}
                  {row.kind === 'ticket' && (
                    <Link
                      to={`/tickets/${row.ticket.key}`}
                      aria-label={`${row.ticket.key} ${row.ticket.title}`}
                      title={`${row.ticket.title}: ${row.ticket.due_date ? `due ${toText(row.range[1])}` : 'no due date, ends with the sprint'}`}
                      className={`absolute top-2 h-4 rounded ${DONE.includes(row.ticket.status) ? 'bg-emerald-400'
                        : row.ticket.due_date && row.range[1] < today ? 'bg-red-400'
                          : row.ticket.type === 'bug' ? 'bg-rose-200' : 'bg-brand-100 border border-brand-600/30'}`}
                      style={place(row.range)}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <p className="text-xs text-slate-500">
        Green is done, red is past its due date, and the red line is today.
        {undated > 0 && ` ${undated} ticket${undated > 1 ? 's have' : ' has'} no date and no sprint, so ${undated > 1 ? 'they are' : 'it is'} not shown.`}
      </p>
    </div>
  );
};

export default Timeline;
