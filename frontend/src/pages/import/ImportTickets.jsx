import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Upload } from 'lucide-react';
import { errorText, importAPI, projectsAPI } from '../../services/api';
import { field, primary, secondary } from '../../components/billing/styles';

const NAMES = {
  title: 'Title', description: 'Description', type: 'Type', status: 'Status', priority: 'Priority', assignee: 'Assignee',
  due: 'Due date', points: 'Story points', labels: 'Labels', sprint: 'Sprint (kept as a label)', comments: 'Comments',
  module: 'Module', key: 'Old ticket number (kept as a label)',
};
const SAMPLE = 'Summary,Issue Type,Status,Priority,Assignee,Due Date,Labels,Description\r\n'
  + 'Add a contact form,Task,To Do,Medium,,2027-01-15,website,Visitors can send us a message\r\n'
  + 'Login button does nothing,Bug,In Progress,High,,,login,Happens on phones\r\n';
const words = (value) => value.replace(/_/g, ' ');

const downloadSample = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([SAMPLE], { type: 'text/csv' }));
  link.download = 'import-sample.csv';
  link.click();
  URL.revokeObjectURL(link.href);
};

const ImportTickets = () => {
  const [projects, setProjects] = useState(null);
  const [projectId, setProjectId] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [done, setDone] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    projectsAPI.getAll({ limit: 100 })
      .then((res) => setProjects(Array.isArray(res.data) ? res.data : res.data.items || res.data.projects || []))
      .catch((e) => { setProjects([]); setError(errorText(e)); });
  }, []);

  const reset = () => { setPreview(null); setDone(null); setError(''); };

  const send = async (save) => {
    setBusy(true);
    setError('');
    try {
      const { data } = await importAPI.tickets(projectId, file, save);
      if (save) { setDone(data); setPreview(null); } else { setPreview(data); }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const count = preview ? preview.tasks + preview.bugs : 0;
  const card = 'rounded-lg border border-slate-200 bg-white p-5';

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Import from Jira or Excel</h1>
        <p className="mt-1 text-sm text-slate-500">In Jira, open your issue list, choose Export, then CSV with all fields. From Excel, save the sheet as .xlsx with headings in the first row.</p>
      </div>

      <form className={`${card} space-y-4`} onSubmit={(e) => { e.preventDefault(); send(false); }}>
        <label className="block text-sm font-bold text-slate-700">
          Put the tickets in this project
          <select required value={projectId} className={field} onChange={(e) => { setProjectId(e.target.value); reset(); }}>
            <option value="">{projects ? 'Choose a project' : 'Loading…'}</option>
            {(projects || []).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </label>
        {projects?.length === 0 && <p className="text-sm text-slate-600">You have no project yet. <Link to="/projects" className="font-bold text-brand-600 underline">Create one first</Link>.</p>}
        <label className="block text-sm font-bold text-slate-700">
          File (.csv or .xlsx, up to 2000 tickets)
          <input type="file" required accept=".csv,.xlsx" className={field} onChange={(e) => { setFile(e.target.files[0] || null); reset(); }} />
        </label>
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={busy} className={`${primary} inline-flex items-center gap-2`}><Upload className="h-4 w-4" />{busy ? 'Working…' : 'Show preview'}</button>
          <button type="button" onClick={downloadSample} className={`${secondary} inline-flex items-center gap-2`}><Download className="h-4 w-4" />Sample file</button>
        </div>
      </form>

      {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

      {preview && (
        <section className={`${card} space-y-4`}>
          <h2 className="font-bold text-slate-900">
            Ready to add {preview.tasks} task{preview.tasks === 1 ? '' : 's'} and {preview.bugs} bug{preview.bugs === 1 ? '' : 's'}
          </h2>
          <ul className="space-y-1 text-sm text-slate-600">
            {preview.skipped > 0 && <li>{preview.skipped} are already in this project and will be skipped.</li>}
            {preview.unknown_people.length > 0 && <li>These people are not on the project, so their tickets will have no assignee: <b>{preview.unknown_people.join(', ')}</b>. Add them under Users first if you want them assigned.</li>}
            {preview.warnings.map((text) => <li key={text}>{text}</li>)}
          </ul>
          {preview.sample.length > 0 && (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead><tr className="text-left text-xs uppercase text-slate-500">{['Title', 'Type', 'Status', 'Priority', 'Assignee'].map((h) => <th key={h} className="py-1 pr-4">{h}</th>)}</tr></thead>
                <tbody>
                  {preview.sample.map((row, i) => (
                    <tr key={i} className="border-t border-slate-100">
                      <td className="max-w-[18rem] truncate py-1.5 pr-4">{row.title}</td>
                      <td className="pr-4">{row.type}</td><td className="pr-4">{words(row.status)}</td><td className="pr-4">{row.priority}</td>
                      <td>{row.assignee || '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <details className="text-sm text-slate-600">
            <summary className="cursor-pointer font-bold">How your columns and statuses were read</summary>
            <ul className="mt-2 space-y-0.5">
              {Object.entries(preview.columns).map(([ours, theirs]) => <li key={ours}>{theirs} → {NAMES[ours]}</li>)}
              {Object.entries(preview.statuses).map(([theirs, ours]) => <li key={theirs}>Status “{theirs}” → {words(ours)}</li>)}
              {preview.ignored_columns.length > 0 && <li>Not imported: {preview.ignored_columns.join(', ')}</li>}
            </ul>
          </details>
          <button type="button" disabled={busy || !count} onClick={() => send(true)} className={primary}>
            {busy ? 'Importing…' : `Import ${count} ticket${count === 1 ? '' : 's'}`}
          </button>
        </section>
      )}

      {done && (
        <section role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
          <p className="font-bold">Added {done.tasks} task{done.tasks === 1 ? '' : 's'} and {done.bugs} bug{done.bugs === 1 ? '' : 's'}.</p>
          <p className="mt-2"><Link to="/tasks" className="font-bold underline">See tasks</Link> or <Link to="/bugs" className="font-bold underline">see bugs</Link>.</p>
        </section>
      )}
    </div>
  );
};

export default ImportTickets;
