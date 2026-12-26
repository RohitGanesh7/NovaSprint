import React, { useEffect, useState } from 'react';
import { projectsAPI, teamsAPI, authAPI, resolveBackendAssetUrl } from '../../services/api';
import { formatRoleLabel } from '../../utils/roleDisplay';
import {
  X,
  Loader2,
  FolderGit2,
  Calendar,
  Users,
  GitBranch,
  Globe,
  FileText,
  ExternalLink,
} from 'lucide-react';

function fmtDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function statusLabel(status) {
  if (status === 'in_progress') return 'Active';
  return (status || 'unknown').replace(/_/g, ' ');
}

const DOC_FIELDS = [
  { key: 'requirements_file', label: 'Requirements' },
  { key: 'analysis_output_file', label: 'Analysis output' },
  { key: 'analysis_questions_file', label: 'Analysis questions' },
  { key: 'design_sad_file', label: 'SAD' },
  { key: 'design_file2', label: 'Design file 2' },
  { key: 'design_db_erd_file', label: 'DB ERD' },
];

const ENV_FIELDS = [
  { key: 'dev_url', label: 'Dev' },
  { key: 'uat_url', label: 'UAT' },
  { key: 'git_frontend', label: 'Git frontend' },
  { key: 'git_middle_tier', label: 'Git middle tier' },
  { key: 'git_db', label: 'Git DB' },
];

function Section({ title, icon: Icon, children }) {
  if (!children) return null;
  return (
    <div className="border border-slate-100 rounded-xl overflow-hidden">
      <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 border-b border-slate-100">
        {Icon && <Icon className="h-3.5 w-3.5 text-slate-400" />}
        <h3 className="text-[11px] font-bold text-slate-600  tracking-wider">{title}</h3>
      </div>
      <div className="p-3 space-y-2">{children}</div>
    </div>
  );
}

function Row({ label, value, link }) {
  if (!value) return null;
  // Uploaded files come with a signature after "?", which is not worth showing.
  const text = String(value).replace(/^https?:\/\//, '');
  const shown = text.startsWith('/uploads/') ? text.split('?')[0] : text;
  return (
    <div className="flex items-start justify-between gap-2 text-xs">
      <span className="text-slate-500 shrink-0">{label}</span>
      {link ? (
        <a
          href={value.startsWith('http') ? value : resolveBackendAssetUrl(value)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 hover:underline text-right break-all inline-flex items-center gap-1"
        >
          {shown.slice(0, 40)}
          {shown.length > 40 ? '…' : ''}
          <ExternalLink className="h-3 w-3 shrink-0" />
        </a>
      ) : (
        <span className="text-slate-800 font-medium text-right break-words">{value}</span>
      )}
    </div>
  );
}

export default function ProjectOverviewModal({ open, project, onClose }) {
  const [detail, setDetail] = useState(null);
  const [teams, setTeams] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !project?.id) return;
    setError('');
    setLoading(true);
    setDetail(null);
    Promise.all([
      projectsAPI.getOne(project.id),
      teamsAPI.getAll(),
      authAPI.getUsers(),
    ])
      .then(([projRes, teamsRes, usersRes]) => {
        setDetail(projRes.data);
        setTeams(teamsRes.data || []);
        setUsers(usersRes.data || []);
      })
      .catch((err) => {
        console.error(err);
        setError('Failed to load project overview');
        setDetail(project);
      })
      .finally(() => setLoading(false));
  }, [open, project]);

  if (!open || !project) return null;

  const p = detail || project;
  const teamIds = Array.isArray(p.team_ids) ? p.team_ids.map(Number) : [];
  const linkedTeams = teams.filter((t) => teamIds.includes(Number(t.id)));

  const memberName = (id) => users.find((u) => Number(u.id) === Number(id))?.name;

  const docs = DOC_FIELDS.filter(({ key }) => p[key]);
  const envRows = ENV_FIELDS.filter(({ key }) => p[key]?.trim?.());

  return (
    <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 flex-shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-7 w-7 rounded-lg bg-brand-600 flex items-center justify-center shrink-0">
              <FolderGit2 className="w-3.5 h-3.5 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-slate-900 text-base truncate">
                {p.title || p.name || 'Project'}
              </h2>
              <p className="text-[11px] text-slate-400 uppercase tracking-wider">Overview</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-3 flex-1">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-2">
              <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
              <p className="text-xs text-slate-500">Loading overview…</p>
            </div>
          ) : error ? (
            <p className="text-sm text-red-600 text-center py-8">{error}</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex px-2 py-0.5 rounded-lg text-[11px] font-bold uppercase bg-brand-600/10 text-brand-600">
                  {statusLabel(p.status)}
                </span>
                {teamIds.length > 0 && (
                  <span className="inline-flex px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-600">
                    {teamIds.length} team{teamIds.length === 1 ? '' : 's'}
                  </span>
                )}
              </div>

              {p.description && (
                <p className="text-sm text-slate-600 leading-relaxed">{p.description}</p>
              )}

              <Section title="Schedule" icon={Calendar}>
                <Row label="Start" value={fmtDate(p.start_date)} />
                <Row label="End" value={fmtDate(p.end_date)} />
              </Section>

              <Section title={`Teams (${linkedTeams.length})`} icon={Users}>
                {linkedTeams.length === 0 ? (
                  <p className="text-xs text-slate-500">No teams assigned to this project yet.</p>
                ) : (
                  linkedTeams.map((team) => (
                    <div key={team.id} className="border border-slate-100 rounded-lg p-2.5">
                      <p className="text-sm font-semibold text-slate-800">{team.name}</p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {(team.member_user_ids || []).length
                          ? (team.member_user_ids || [])
                              .map((id) => {
                                const u = users.find((x) => Number(x.id) === Number(id));
                                if (!u) return memberName(id) || `User #${id}`;
                                return `${u.name} (${formatRoleLabel(u.role, { isSuperAdmin: !!u.is_super_admin })})`;
                              })
                              .join(' · ')
                          : 'No members'}
                      </p>
                    </div>
                  ))
                )}
              </Section>

              {envRows.length > 0 && (
                <Section title="Environment" icon={Globe}>
                  {envRows.map(({ key, label }) => (
                    <Row
                      key={key}
                      label={label}
                      value={p[key]}
                      link={key.includes('git') || p[key]?.startsWith?.('http')}
                    />
                  ))}
                </Section>
              )}

              {docs.length > 0 && (
                <Section title="Documents" icon={FileText}>
                  {docs.map(({ key, label }) => (
                    <Row key={key} label={label} value={p[key]} link />
                  ))}
                </Section>
              )}

              {p.owner?.name && (
                <Section title="Owner" icon={GitBranch}>
                  <Row label="Name" value={p.owner.name} />
                  {p.owner.email && <Row label="Email" value={p.owner.email} />}
                </Section>
              )}
            </>
          )}
        </div>

        <div className="px-5 py-4 border-t border-slate-100 bg-slate-50 flex-shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
