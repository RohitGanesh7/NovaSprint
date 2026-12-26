import React, { useState, useEffect } from 'react';
import { projectsAPI, authAPI, teamsAPI } from '../../services/api';
import { toast } from 'react-hot-toast';
import { FolderPlus, X, Loader2, GitBranch } from 'lucide-react';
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

export default function ProjectCreateModal({ open, onClose, onCreated }) {
  const [clients, setClients] = useState([]);
  const [teams, setTeams] = useState([]);
  const [teamsLoading, setTeamsLoading] = useState(false);
  const [teamIds, setTeamIds] = useState([]);
  const [files, setFiles] = useState(EMPTY_FILES);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  const [openSections, setOpenSections] = useState({
    setup: true,
    team: false,
    requirements: false,
    analysis: false,
    design: false,
    environment: false,
  });

  useEffect(() => {
    if (!open) return;
    const fetchClients = async () => {
      try {
        const res = await authAPI.getClients();
        setClients(res.data || []);
      } catch (error) {
        console.error('Error fetching clients:', error);
      }
    };
    fetchClients();
  }, [open]);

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
    if (!open) return;
    loadTeams();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (open && openSections.team) loadTeams();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, openSections.team]);

  const resetForm = () => {
    setFormData(EMPTY_FORM);
    setTeamIds([]);
    setFiles(EMPTY_FILES);
    setOpenSections({
      setup: true,
      team: false,
      requirements: false,
      analysis: false,
      design: false,
      environment: false,
    });
  };

  const handleClose = () => {
    if (loading) return;
    resetForm();
    onClose();
  };

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleTeam = (id) => {
    const n = Number(id);
    setTeamIds((prev) =>
      prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]
    );
  };

  const handleTeamCreated = async (team) => {
    const n = Number(team?.id);
    if (n) {
      setTeams((prev) => {
        if (prev.some((t) => Number(t.id) === n)) return prev;
        return [...prev, team].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      });
      setTeamIds((prev) => (prev.includes(n) ? prev : [...prev, n]));
    }
    await loadTeams();
    setOpenSections((prev) => ({ ...prev, team: true }));
    toast.success(`Team "${team.name}" added — click Create to save the project`);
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
    setLoading(true);
    try {
      const payload = {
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

      const res = await projectsAPI.create(payload);
      const projectId = res.data?.id;

      if (hasSetupFiles && projectId) {
        const fd = new FormData();
        for (const [key, file] of Object.entries(files)) {
          if (file) fd.append(key, file);
        }
        await projectsAPI.uploadSetupFiles(projectId, fd);
      }

      toast.success('Project created successfully!');
      onCreated?.(res.data);
      resetForm();
      onClose();
    } catch (error) {
      console.error(error);
      toast.error('Failed to create project');
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  const inputClass =
    'w-full border border-slate-200 rounded-xl p-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600';
  const labelClass = 'block text-xs font-bold text-slate-700 mb-1';

  return (
    <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-brand-600 rounded-lg">
              <FolderPlus className="h-4 w-4 text-white" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">New Project</h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={loading}
            className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-40"
          >
            <X className="h-5 w-5 text-slate-400" />
          </button>
        </div>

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
                  placeholder="e.g. ANUERPCRM"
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
                  placeholder="Project goals and scope…"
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
                loading={teamsLoading}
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
                onChange={handleFileChange}
              />
              <FileField
                label="Questions file"
                name="analysis_questions_file"
                file={files.analysis_questions_file}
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
                onChange={handleFileChange}
              />
              <FileField
                label="File 2"
                name="design_file2"
                file={files.design_file2}
                onChange={handleFileChange}
              />
              <FileField
                label="DB ERD"
                name="design_db_erd_file"
                file={files.design_db_erd_file}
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
                  Creating…
                </>
              ) : (
                'Create Project'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
