import React, { useState, useEffect } from 'react';
import { projectsAPI, authAPI, teamsAPI } from '../../services/api';
import { toast } from 'react-hot-toast';
import { Edit, X, Loader2, GitBranch } from 'lucide-react';
import { ModalSection, FileField, EMPTY_FILES } from './projectFormShared';
import ProjectTeamPicker from './ProjectTeamPicker';

const EMPTY_FORM = {
  title: '',
  description: '',
  start_date: '',
  end_date: '',
  status: 'active',
  client_id: null,
  dev_url: '',
  uat_url: '',
  git_frontend: '',
  git_middle_tier: '',
  git_db: '',
};

function projectToForm(p) {
  return {
    title: p.title || p.name || '',
    description: p.description || '',
    start_date: p.start_date ? String(p.start_date).slice(0, 10) : '',
    end_date: p.end_date ? String(p.end_date).slice(0, 10) : '',
    status: p.status || 'active',
    client_id: p.client_id || null,
    dev_url: p.dev_url || '',
    uat_url: p.uat_url || '',
    git_frontend: p.git_frontend || '',
    git_middle_tier: p.git_middle_tier || '',
    git_db: p.git_db || '',
  };
}

function projectExistingFiles(p) {
  return {
    requirements_file: p.requirements_file || null,
    analysis_output_file: p.analysis_output_file || null,
    analysis_questions_file: p.analysis_questions_file || null,
    design_sad_file: p.design_sad_file || null,
    design_file2: p.design_file2 || null,
    design_db_erd_file: p.design_db_erd_file || null,
  };
}

export default function ProjectEditModal({ open, project, onClose, onUpdated }) {
  const [clients, setClients] = useState([]);
  const [teams, setTeams] = useState([]);
  const [teamsLoading, setTeamsLoading] = useState(false);
  const [teamIds, setTeamIds] = useState([]);
  const [files, setFiles] = useState(EMPTY_FILES);
  const [existingFiles, setExistingFiles] = useState(EMPTY_FILES);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [savingTeams, setSavingTeams] = useState(false);
  const [openSections, setOpenSections] = useState({
    setup: true,
    team: false,
    requirements: false,
    analysis: false,
    design: false,
    environment: false,
  });

  const loadTeams = async () => {
    setTeamsLoading(true);
    try {
      const res = await teamsAPI.getAll();
      const list = (res.data || []).slice().sort((a, b) =>
        (a.name || '').localeCompare(b.name || '')
      );
      setTeams(list);
    } catch {
      setTeams([]);
    } finally {
      setTeamsLoading(false);
    }
  };

  useEffect(() => {
    if (!open || !project?.id) return;
    setLoadingData(true);
    Promise.all([
      projectsAPI.getOne(project.id),
      authAPI.getClients(),
      teamsAPI.getAll(),
    ])
      .then(([projRes, clientsRes, teamsRes]) => {
        const p = projRes.data;
        setFormData(projectToForm(p));
        setExistingFiles(projectExistingFiles(p));
        setFiles(EMPTY_FILES);
        setTeamIds(
          Array.isArray(p.team_ids) ? p.team_ids.map(Number) : []
        );
        setClients(clientsRes.data || []);
        const list = (teamsRes.data || []).slice().sort((a, b) =>
          (a.name || '').localeCompare(b.name || '')
        );
        setTeams(list);
      })
      .catch(() => {
        setFormData(projectToForm(project));
        setExistingFiles(projectExistingFiles(project));
        setTeamIds(
          Array.isArray(project.team_ids) ? project.team_ids.map(Number) : []
        );
      })
      .finally(() => setLoadingData(false));
  }, [open, project]);

  useEffect(() => {
    if (open && openSections.team) loadTeams();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, openSections.team]);

  const persistProjectTeams = async (ids) => {
    if (!project?.id) return;
    setSavingTeams(true);
    try {
      const res = await projectsAPI.update(project.id, { team_ids: ids });
      onUpdated?.(res.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to save team assignment to project');
    } finally {
      setSavingTeams(false);
    }
  };

  const toggleTeam = async (id) => {
    const n = Number(id);
    const next = teamIds.includes(n) ? teamIds.filter((x) => x !== n) : [...teamIds, n];
    setTeamIds(next);
    await persistProjectTeams(next);
  };

  const handleTeamCreated = async (team) => {
    const n = Number(team?.id);
    if (n) {
      setTeams((prev) => {
        if (prev.some((t) => Number(t.id) === n)) return prev;
        return [...prev, team].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      });
      const next = teamIds.includes(n) ? teamIds : [...teamIds, n];
      setTeamIds(next);
      await persistProjectTeams(next);
    }
    await loadTeams();
    setOpenSections((prev) => ({ ...prev, team: true }));
    toast.success(`Team "${team.name}" created and linked to this project`);
  };

  const handleClose = () => {
    if (loading) return;
    onClose();
  };

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFileChange = (name, file) => {
    setFiles((prev) => ({ ...prev, [name]: file }));
  };

  const hasSetupFiles = Object.values(files).some(Boolean);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!project?.id) return;
    setLoading(true);
    try {
      const body = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        status: formData.status,
        client_id: formData.client_id ? Number(formData.client_id) : null,
        start_date: formData.start_date
          ? new Date(formData.start_date).toISOString()
          : undefined,
        end_date: formData.end_date
          ? new Date(formData.end_date).toISOString()
          : undefined,
        member_user_ids: [],
        team_ids: teamIds,
        dev_url: formData.dev_url.trim() || null,
        uat_url: formData.uat_url.trim() || null,
        git_frontend: formData.git_frontend.trim() || null,
        git_middle_tier: formData.git_middle_tier.trim() || null,
        git_db: formData.git_db.trim() || null,
      };

      let res = await projectsAPI.update(project.id, body);

      if (hasSetupFiles) {
        const fd = new FormData();
        for (const [key, file] of Object.entries(files)) {
          if (file) fd.append(key, file);
        }
        res = await projectsAPI.uploadSetupFiles(project.id, fd);
      }

      toast.success('Project updated successfully!');
      onUpdated?.(res.data);
      onClose();
    } catch (error) {
      console.error(error);
      toast.error('Failed to update project');
    } finally {
      setLoading(false);
    }
  };

  if (!open || !project) return null;

  const inputClass =
    'w-full border border-slate-200 rounded-xl p-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600';
  const labelClass = 'block text-xs font-bold text-slate-700 mb-1';

  return (
    <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 flex-shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-brand-600 rounded-lg shrink-0">
              <Edit className="h-4 w-4 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="text-lg font-bold text-slate-900">Edit Project</h3>
              <p className="text-xs text-slate-500 truncate">{formData.title || project.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={loading}
            className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-40 shrink-0"
          >
            <X className="h-5 w-5 text-slate-400" />
          </button>
        </div>

        {loadingData ? (
          <div className="flex flex-col items-center justify-center py-16 text-slate-500">
            <Loader2 className="h-8 w-8 animate-spin text-brand-600 mb-3" />
            <p className="text-sm">Loading project…</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
            <div
              className="overflow-y-auto px-5 py-4 flex-1 space-y-3"
              style={{ scrollbarWidth: 'thin' }}
            >
              <ModalSection
                title="Project Setup"
                open={openSections.setup}
                onToggle={() => toggleSection('setup')}
              >
                <div>
                  <label className={labelClass}>Project Name *</label>
                  <input
                    type="text"
                    name="title"
                    value={formData.title}
                    onChange={handleChange}
                    required
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Project Description *</label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    rows={3}
                    required
                    className={`${inputClass} resize-none`}
                  />
                </div>
                {/* <div>
                  <label className={labelClass}>Client</label>
                  <select
                    name="client_id"
                    value={formData.client_id || ''}
                    onChange={handleChange}
                    className={inputClass}
                  >
                    <option value="">No Client / Internal</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name || c.username}
                      </option>
                    ))}
                  </select>
                </div> */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelClass}>Start Date *</label>
                    <input
                      type="date"
                      name="start_date"
                      value={formData.start_date}
                      onChange={handleChange}
                      required
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>End Date *</label>
                    <input
                      type="date"
                      name="end_date"
                      value={formData.end_date}
                      onChange={handleChange}
                      required
                      className={inputClass}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelClass}>Status</label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleChange}
                    className={inputClass}
                  >
                    <option value="active">Active</option>
                    <option value="in_progress">In Progress</option>
                    <option value="on_hold">On Hold</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </ModalSection>

              <ModalSection
                title={`Teams Setup${teamIds.length ? ` (${teamIds.length} selected)` : ''}`}
                open={openSections.team}
                onToggle={() => toggleSection('team')}
              >
                <ProjectTeamPicker
                  teams={teams}
                  selectedTeamIds={teamIds}
                  onToggle={toggleTeam}
                  onTeamCreated={handleTeamCreated}
                  onRefreshTeams={loadTeams}
                  loading={teamsLoading || loadingData || savingTeams}
                />
              </ModalSection>

              <ModalSection
                title="Requirements"
                optional
                open={openSections.requirements}
                onToggle={() => toggleSection('requirements')}
              >
                <FileField
                  label="Requirements document"
                  name="requirements_file"
                  file={files.requirements_file}
                  existingPath={existingFiles.requirements_file}
                  onChange={handleFileChange}
                />
              </ModalSection>

              <ModalSection
                title="Analysis"
                optional
                open={openSections.analysis}
                onToggle={() => toggleSection('analysis')}
              >
                <FileField
                  label="Analysis output file"
                  name="analysis_output_file"
                  file={files.analysis_output_file}
                  existingPath={existingFiles.analysis_output_file}
                  onChange={handleFileChange}
                />
                <FileField
                  label="Questions file"
                  name="analysis_questions_file"
                  file={files.analysis_questions_file}
                  existingPath={existingFiles.analysis_questions_file}
                  onChange={handleFileChange}
                />
              </ModalSection>

              <ModalSection
                title="Design"
                optional
                open={openSections.design}
                onToggle={() => toggleSection('design')}
              >
                <FileField
                  label="SAD"
                  name="design_sad_file"
                  file={files.design_sad_file}
                  existingPath={existingFiles.design_sad_file}
                  onChange={handleFileChange}
                />
                <FileField
                  label="File 2"
                  name="design_file2"
                  file={files.design_file2}
                  existingPath={existingFiles.design_file2}
                  onChange={handleFileChange}
                />
                <FileField
                  label="DB ERD"
                  name="design_db_erd_file"
                  file={files.design_db_erd_file}
                  existingPath={existingFiles.design_db_erd_file}
                  onChange={handleFileChange}
                />
              </ModalSection>

              <ModalSection
                title="Environment Setup"
                open={openSections.environment}
                onToggle={() => toggleSection('environment')}
              >
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelClass}>Dev</label>
                    <input
                      type="text"
                      name="dev_url"
                      value={formData.dev_url}
                      onChange={handleChange}
                      className={inputClass}
                      placeholder="AnuECDev.TechOptioma.ai"
                    />
                  </div>
                  <div>
                    <label className={labelClass}>UAT</label>
                    <input
                      type="text"
                      name="uat_url"
                      value={formData.uat_url}
                      onChange={handleChange}
                      className={inputClass}
                      placeholder="AnuECUAT.TechOptioma.ai"
                    />
                  </div>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase mb-2 flex items-center gap-1">
                    <GitBranch className="h-3 w-3" /> Git Repositories
                  </p>
                  <div className="space-y-2">
                    <div>
                      <label className={labelClass}>Front End</label>
                      <input
                        type="text"
                        name="git_frontend"
                        value={formData.git_frontend}
                        onChange={handleChange}
                        className={inputClass}
                        placeholder="ANUEC_UI"
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Middle Tier</label>
                      <input
                        type="text"
                        name="git_middle_tier"
                        value={formData.git_middle_tier}
                        onChange={handleChange}
                        className={inputClass}
                        placeholder="ANUEC_Middle"
                      />
                    </div>
                    <div>
                      <label className={labelClass}>DB</label>
                      <input
                        type="text"
                        name="git_db"
                        value={formData.git_db}
                        onChange={handleChange}
                        className={inputClass}
                        placeholder="ANUEC_DB"
                      />
                    </div>
                  </div>
                </div>
              </ModalSection>
            </div>

            <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-100 bg-slate-50 flex-shrink-0">
              <button
                type="button"
                onClick={handleClose}
                disabled={loading}
                className="px-4 py-2 text-sm font-semibold text-slate-600 hover:text-slate-800 border border-slate-200 rounded-xl hover:bg-white transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || !formData.title.trim() || !formData.description.trim()}
                className="px-5 py-2 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-xl transition-colors inline-flex items-center gap-2 disabled:opacity-50 min-w-[130px] justify-center"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving…
                  </>
                ) : (
                  'Update Project'
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
