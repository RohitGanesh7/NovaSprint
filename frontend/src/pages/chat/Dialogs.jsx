import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import { chatAPI, tasksAPI, ticketsAPI } from '../../services/api';

export const errorText = (error, fallback) => {
  const detail = error.response?.data?.detail;
  return typeof detail === 'string' ? detail : fallback;
};

const input = 'mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-sm focus:border-brand-600';
const label = 'block text-xs font-bold text-slate-600';

const Dialog = ({ title, onClose, onSubmit, submitText, busy, children }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
    <form onSubmit={onSubmit} className="max-h-full w-full max-w-lg space-y-3 overflow-y-auto rounded-lg bg-white p-5 shadow-2xl">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close"><X className="h-4 w-4 text-slate-500" /></button>
      </div>
      {children}
      <div className="flex justify-end gap-2 text-sm">
        <button type="button" onClick={onClose} className="rounded px-3 py-1.5 hover:bg-slate-100">Cancel</button>
        <button type="submit" disabled={busy} className="rounded bg-brand-600 px-3 py-1.5 font-medium text-white disabled:opacity-50">{submitText}</button>
      </div>
    </form>
  </div>
);

export const NewChannel = ({ projects, people, onClose, onCreated }) => {
  const [form, setForm] = useState({ name: '', project_id: '', private: false, member_ids: [] });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setBusy(true);
    try {
      const res = await chatAPI.createChannel({ ...form, project_id: form.private || !form.project_id ? null : Number(form.project_id) });
      onCreated(res.data.id);
    } catch (error) {
      toast.error(errorText(error, 'Could not create the channel'));
      setBusy(false);
    }
  };

  const toggle = (id) => setForm({
    ...form,
    member_ids: form.member_ids.includes(id) ? form.member_ids.filter((x) => x !== id) : [...form.member_ids, id],
  });

  return (
    <Dialog title="New channel" onClose={onClose} onSubmit={submit} submitText="Create channel" busy={busy}>
      <label className={label}>Name
        <input autoFocus value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} className={input} placeholder="releases" />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={form.private} onChange={(e) => setForm({ ...form, private: e.target.checked })} />
        Private: only the people I pick
      </label>
      {form.private ? (
        <div className="max-h-48 space-y-1 overflow-y-auto rounded border border-slate-200 p-2">
          {people.map((person) => (
            <label key={person.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.member_ids.includes(person.id)} onChange={() => toggle(person.id)} />
              {person.name}
            </label>
          ))}
        </div>
      ) : (
        <label className={label}>Project (optional)
          <select value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })} className={input}>
            <option value="">Everyone in the company</option>
            {projects.map((p) => <option key={p.id} value={p.id}>Only the {p.title} team</option>)}
          </select>
        </label>
      )}
    </Dialog>
  );
};

/** Turns one chat message into a task, then posts its key as a reply. */
export const TicketFromMessage = ({ message, channel, projects, people, onClose, onCreated }) => {
  const [form, setForm] = useState({
    title: message.content.split(/(?<=[.?!])\s|\n/)[0].slice(0, 120),
    project_id: channel.project_id || (projects.length === 1 ? projects[0].id : ''),
    type: 'bug_fix', priority: 'medium', assigned_to: '',
  });
  const [busy, setBusy] = useState(false);
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.project_id) {
      toast.error('Add a title and pick a project');
      return;
    }
    setBusy(true);
    try {
      const { data } = await tasksAPI.create({
        title: form.title.trim(), type: form.type, priority: form.priority,
        project_id: Number(form.project_id),
        assigned_to: form.assigned_to ? Number(form.assigned_to) : null,
        description: `${message.author} wrote in chat:\n\n${message.content}`,
      });
      // The triage agent suggests labels and links on the ticket, when AI is set up.
      if (data.key) ticketsAPI.runTriage(data.key).catch(() => {});
      onCreated(data);
    } catch (error) {
      toast.error(errorText(error, 'Could not create the ticket'));
      setBusy(false);
    }
  };

  return (
    <Dialog title="Create ticket from message" onClose={onClose} onSubmit={submit} submitText="Create ticket" busy={busy}>
      <p className="max-h-32 overflow-y-auto whitespace-pre-wrap rounded border-l-4 border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-600">
        {message.author}: {message.content}
      </p>
      <label className={label}>Title
        <input value={form.title} onChange={set('title')} maxLength={200} className={input} />
      </label>
      <label className={label}>Project
        <select value={form.project_id} onChange={set('project_id')} className={input}>
          <option value="">Pick a project</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-3 gap-3">
        <label className={label}>Type
          <select value={form.type} onChange={set('type')} className={input}>
            <option value="bug_fix">Bug fix</option>
            <option value="testing">Testing</option>
          </select>
        </label>
        <label className={label}>Priority
          <select value={form.priority} onChange={set('priority')} className={input}>
            {['low', 'medium', 'high', 'critical'].map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label className={label}>Assignee
          <select value={form.assigned_to} onChange={set('assigned_to')} className={input}>
            <option value="">Me</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
      </div>
    </Dialog>
  );
};
