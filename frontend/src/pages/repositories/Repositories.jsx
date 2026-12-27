import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { repositoriesAPI } from '../../services/api';

const errorText = (error) => {
  const detail = error.response?.data?.detail;
  return typeof detail === 'string' ? detail : 'Something went wrong. Please try again.';
};

const input = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-brand-600';

const ProjectRepository = ({ initial }) => {
  const [saved, setSaved] = useState(initial);
  const [form, setForm] = useState({ repo: initial.repo, token: '', base_branch: initial.base_branch, auto_start: initial.auto_start });
  const [busy, setBusy] = useState(false);
  const set = (name) => (e) => setForm((old) => ({ ...old, [name]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const run = async (request, message) => {
    setBusy(true);
    try {
      const { data } = await request;
      setSaved(data);
      setForm({ repo: data.repo, token: '', base_branch: data.base_branch, auto_start: data.auto_start });
      toast.success(message);
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); run(repositoriesAPI.save(saved.project_id, form), 'Repository connected'); }}
      className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
    >
      <h2 className="text-sm font-black text-slate-900">
        {saved.project}
        <span className={`ml-2 text-xs ${saved.connected ? 'text-emerald-600' : 'text-slate-400'}`}>{saved.connected ? 'Connected' : 'Not connected'}</span>
      </h2>
      <div className="grid sm:grid-cols-2 gap-3">
        <input aria-label={`Repository for ${saved.project}`} value={form.repo} onChange={set('repo')} placeholder="owner/repository" required className={input} />
        <input aria-label={`Branch for ${saved.project}`} value={form.base_branch} onChange={set('base_branch')} placeholder="Branch (leave empty for the default)" className={input} />
      </div>
      <input
        aria-label={`GitHub token for ${saved.project}`} type="password" autoComplete="off" value={form.token} onChange={set('token')} className={input}
        placeholder={saved.connected ? 'Token saved. Leave empty to keep it' : 'GitHub token'}
      />
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={form.auto_start} onChange={set('auto_start')} />
        Start AI Fix when a card moves to In Progress
      </label>
      <div className="flex gap-3">
        <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold disabled:opacity-50">
          {busy ? 'Saving…' : 'Save'}
        </button>
        {saved.connected && (
          <button type="button" disabled={busy} onClick={() => run(repositoriesAPI.remove(saved.project_id), 'Repository disconnected')} className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-bold text-slate-600">
            Disconnect
          </button>
        )}
      </div>
    </form>
  );
};

const Repositories = () => {
  const [projects, setProjects] = useState(null);

  useEffect(() => {
    repositoriesAPI.list().then((res) => setProjects(res.data)).catch((error) => {
      toast.error(errorText(error));
      setProjects([]);
    });
  }, []);

  return (
    <div className="max-w-3xl mx-auto w-full space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Repositories</h1>
        <p className="text-sm text-slate-500 mt-1">
          Connect a project to GitHub so the coding agent can open pull requests. Use a fine-grained token limited to
          that one repository, with read and write access to Contents and Pull requests, and read access to Actions.
          AI Fix checks its work with your GitHub Actions, so they need to run on pull requests. They run code AI wrote,
          so give them test passwords and keys only.
        </p>
      </div>
      {!projects && <p className="text-sm text-slate-500">Loading…</p>}
      {projects?.length === 0 && <p className="text-sm text-slate-500">Create a project first.</p>}
      {projects?.map((project) => <ProjectRepository key={project.project_id} initial={project} />)}
    </div>
  );
};

export default Repositories;
