import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { projectsAPI, bugsAPI } from '../../services/api';
import {
  FolderOpen,
  ChevronDown,
  ChevronRight,
  Upload as UploadIcon,
  Bug,
  Plus,
  X,
  Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { normalizeTenantRole } from '../../utils/roleDisplay';
import { canOperateQaBugs } from '../../utils/permissions';

const BugsList = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [expandedProjects, setExpandedProjects] = useState({});
  const [loading, setLoading] = useState(true);
  const [sheetCtx, setSheetCtx] = useState({ taskId: null, projectId: null });
  
  // 🔧 Bug modal states
  const [showBugModal, setShowBugModal] = useState(false);
  const [bugProjectId, setBugProjectId] = useState(null);
  const [bugForm, setBugForm] = useState({
    bug_title: '',
    module_name: '',
    severity: 'medium',
    priority: 'medium',
    steps_to_reproduce: '',
    expected_result: '',
    actual_result: '',
    attachmentFile: null,
  });
  const [bugErrors, setBugErrors] = useState({});
  const [bugSubmitting, setBugSubmitting] = useState(false);

  const sheetInputRef = useRef(null);

  useEffect(() => {
    fetchProjects();
  }, []);

  const fetchProjects = async () => {
    try {
      const res = await projectsAPI.getAll();
      setProjects(res.data);
      const initExpand = {};
      res.data.forEach((p) => (initExpand[p.id] = true));
      setExpandedProjects(initExpand);
    } catch (err) {
      console.error('Error fetching projects:', err);
    } finally {
      setLoading(false);
    }
  };

  const toggleProject = (projectId) => {
    setExpandedProjects((prev) => ({
      ...prev,
      [projectId]: !prev[projectId],
    }));
  };

  const roleSlug = normalizeTenantRole(user?.role);
  const isQaBugOperator = canOperateQaBugs(user);

  const navigateTesterBugs = (projectId) =>
    navigate(`/bugs/tester?project_id=${projectId}`);

  const openAddBug = (projectId) => {
    setBugProjectId(projectId);
    setShowBugModal(true);
  };

  const openUploadSheet = (projectId) => {
    setSheetCtx({ taskId: null, projectId });
    sheetInputRef.current?.click();
  };

  const onSheetSelected = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('file', file);
      if (sheetCtx.taskId) fd.append('task_id', String(sheetCtx.taskId));
      if (sheetCtx.projectId) fd.append('project_id', String(sheetCtx.projectId));

      await bugsAPI.uploadSheet(fd);
      toast.success('Bug sheet uploaded successfully!');
    } catch (err) {
      console.error('Upload bug sheet failed:', err);
      toast.error('Failed to upload bug sheet');
    } finally {
      e.target.value = '';
    }
  };
  // 🧠 Validation + Submit Bug
  const validateBugForm = () => {
    const e = {};
    if (!bugForm.bug_title.trim()) e.bug_title = 'Title is required';
    if (!bugForm.module_name.trim()) e.module_name = 'Module name is required';
    if (!bugForm.steps_to_reproduce.trim()) e.steps_to_reproduce = 'Steps are required';
    if (!bugForm.expected_result.trim()) e.expected_result = 'Expected result is required';
    if (!bugForm.actual_result.trim()) e.actual_result = 'Actual result is required';
    if (!bugForm.severity) e.severity = 'Severity is required';
    if (!bugForm.priority) e.priority = 'Priority is required';
    setBugErrors(e);
    return Object.keys(e).length === 0;
  };

  const submitBugReport = async () => {
    if (!validateBugForm()) return;
    if (bugSubmitting) return;

    try {
      if (!bugProjectId) {
        toast.error("Please select a project before adding a bug");
        return;
      }

      setBugSubmitting(true);

      const fd = new FormData();
      fd.append("bug_title", bugForm.bug_title);
      fd.append("module_name", bugForm.module_name);
      fd.append("severity", bugForm.severity);
      fd.append("priority", bugForm.priority);
      fd.append("steps_to_reproduce", bugForm.steps_to_reproduce);
      fd.append("expected_result", bugForm.expected_result);
      fd.append("actual_result", bugForm.actual_result);
      fd.append("project_id", String(bugProjectId));

      if (bugForm.attachmentFile)
        fd.append("attachment", bugForm.attachmentFile);

      await bugsAPI.create(fd);

      toast.success("Bug reported successfully!");

      setShowBugModal(false);
      setBugForm({
        bug_title: "",
        module_name: "",
        severity: "medium",
        priority: "medium",
        steps_to_reproduce: "",
        expected_result: "",
        actual_result: "",
        attachmentFile: null,
      });
      setBugErrors({});
    } catch (error) {
      console.error("Error submitting bug:", error);
      if (error.response?.status === 422) {
        toast.error("Missing required fields — make sure project and all details are filled.");
      } else {
        toast.error("Failed to submit bug");
      }
    } finally {
      setBugSubmitting(false);
    }
  };


  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-80 gap-3">
        <div className="h-8 w-8 border-3 border-brand-600/30 border-t-brand-600 rounded-full animate-spin" />
        <p className="text-sm text-slate-500 font-medium">Loading projects…</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-full bg-white">

      {/* ── COMPACT TOP BAR ── */}
      <div className="bg-white pb-4 flex items-center gap-3 sticky -top-5 z-10">
        <div className="flex items-center gap-2 shrink-0">
          <div className="h-7 w-7 rounded-lg bg-brand-600 flex items-center justify-center">
            <Bug className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="font-bold text-slate-900 text-base">Bug Management</span>
          <span className="text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full font-medium">
            {projects.length} projects
          </span>
        </div>
      </div>

      {/* Bug permission matrix (role order matches spec) */}
      {/* <div className="px-6 max-w-3xl">
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden mb-2">
          <div className="px-4 py-2.5 bg-slate-800 text-white text-[11px] font-bold uppercase tracking-wider">
            Bug access by role
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="text-left px-4 py-2 font-semibold text-slate-600 w-[40%]">Role</th>
                <th className="text-left px-4 py-2 font-semibold text-slate-600">Bugs</th>
              </tr>
            </thead>
            <tbody>
              {BUG_PERMISSION_MATRIX_ROWS.map((row) => (
                <tr key={row.roleLabel} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-2.5 font-semibold text-slate-800">{row.roleLabel}</td>
                  <td className="px-4 py-2.5 text-slate-600">{row.permissions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div> */}

      {/* ── BODY ── */}
      <div className="p-6">

        {/* Project list */}
        {projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-32 text-center">
            <div className="h-16 w-16 rounded-2xl bg-brand-600/10 flex items-center justify-center mb-4">
              <Bug className="w-8 h-8 text-brand-600" />
            </div>
            <h3 className="font-bold text-slate-800 text-lg mb-1">No projects found</h3>
            <p className="text-slate-500 text-sm">No projects are available yet.</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Column headers */}
            <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 grid grid-cols-[1fr_auto] gap-4">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Project</span>
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider text-right">Actions</span>
            </div>

            <div className="divide-y divide-slate-100">
              {projects.map((project) => (
                <div key={project.id} className="group px-4 py-3 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors border-l-2 border-l-transparent hover:border-l-brand-600">
                  {/* Project info */}
                  <div
                    className="flex items-center gap-3 cursor-pointer min-w-0"
                    onClick={() => toggleProject(project.id)}
                  >
                    <div className="h-7 w-7 rounded-lg bg-brand-600/10 flex items-center justify-center shrink-0">
                      <FolderOpen className="h-3.5 w-3.5 text-brand-600" />
                    </div>
                    <span className="text-sm font-semibold text-slate-800 truncate">{project.title}</span>
                    <span className="text-[11px] text-slate-400">
                      {expandedProjects[project.id] ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                    </span>
                  </div>

                  {/* View: admin / PO / PM / SM; QA ops: tester only; Developer: dev board */}
                  <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                    {(roleSlug === 'COMPANY_ADMIN' ||
                      roleSlug === 'product_owner' ||
                      roleSlug === 'PROJECT_MANAGER' ||
                      roleSlug === 'scrum_master') && (
                      <button
                        type="button"
                        onClick={() => navigateTesterBugs(project.id)}
                        className="text-xs px-3 py-1.5 bg-brand-50 text-brand-700 rounded-lg font-semibold hover:bg-brand-100 border border-brand-200 transition-colors"
                      >
                        View All
                      </button>
                    )}

                    {isQaBugOperator && (
                      <>
                        <button
                          type="button"
                          onClick={() => openAddBug(project.id)}
                          className="inline-flex items-center gap-1 text-xs px-3 py-1.5 bg-rose-50 text-rose-700 rounded-lg font-semibold hover:bg-rose-100 border border-rose-200 transition-colors"
                        >
                          <Plus className="h-3 w-3" /> Add Bug
                        </button>
                        <button
                          type="button"
                          onClick={() => navigateTesterBugs(project.id)}
                          className="text-xs px-3 py-1.5 bg-brand-50 text-brand-700 rounded-lg font-semibold hover:bg-brand-100 border border-brand-200 transition-colors"
                        >
                          View All
                        </button>
                        <button
                          type="button"
                          onClick={() => openUploadSheet(project.id)}
                          className="inline-flex items-center gap-1 text-xs px-3 py-1.5 bg-white text-slate-600 rounded-lg font-semibold border border-slate-200 hover:bg-slate-50 transition-colors"
                        >
                          <UploadIcon className="h-3 w-3" /> Upload
                        </button>
                      </>
                    )}

                    {roleSlug === 'developer' && (
                      <button
                        type="button"
                        onClick={() => navigate(`/bugs/dev?project_id=${project.id}`)}
                        className="text-xs px-3 py-1.5 bg-rose-50 text-rose-700 rounded-lg font-semibold hover:bg-rose-100 border border-rose-200 transition-colors"
                      >
                        View & Fix Bugs
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Hidden Upload Input */}
      <input
        ref={sheetInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => onSheetSelected(e)}
      />

      {/* Bug Report Modal */}
      {showBugModal && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4 overflow-y-auto overscroll-y-contain">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-slate-200 flex flex-col overflow-hidden max-h-[min(90vh,52rem)] my-auto">
            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-lg bg-rose-500 flex items-center justify-center">
                  <Bug className="h-3.5 w-3.5 text-white" />
                </div>
                <h3 className="font-bold text-slate-900">Report Bug</h3>
              </div>
              <button
                type="button"
                onClick={() => !bugSubmitting && setShowBugModal(false)}
                disabled={bugSubmitting}
                className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-40"
              >
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            {/* Modal body */}
            <div className="overflow-y-auto overscroll-contain px-6 py-4 flex-1 min-h-0 space-y-4">
              {[
                { name: 'bug_title', label: 'Title *', placeholder: 'Short bug title' },
                { name: 'module_name', label: 'Module Name *', placeholder: 'e.g., Login, Dashboard' },
              ].map((f) => (
                <div key={f.name}>
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5">{f.label}</label>
                  <input
                    value={bugForm[f.name]}
                    onChange={(e) => setBugForm({ ...bugForm, [f.name]: e.target.value })}
                    placeholder={f.placeholder}
                    className={`w-full border rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-brand-600 bg-slate-50 focus:bg-white transition-colors ${
                      bugErrors[f.name] ? 'border-rose-300' : 'border-slate-200'
                    }`}
                  />
                  {bugErrors[f.name] && <p className="text-xs text-rose-600 mt-1">{bugErrors[f.name]}</p>}
                </div>
              ))}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5">Severity *</label>
                  <select
                    value={bugForm.severity}
                    onChange={(e) => setBugForm({ ...bugForm, severity: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-brand-600 bg-slate-50"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5">Priority *</label>
                  <select
                    value={bugForm.priority}
                    onChange={(e) => setBugForm({ ...bugForm, priority: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-brand-600 bg-slate-50"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>

              {['steps_to_reproduce', 'expected_result', 'actual_result'].map((f) => (
                <div key={f}>
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5 capitalize">
                    {f.replaceAll('_', ' ')} *
                  </label>
                  <textarea
                    value={bugForm[f]}
                    onChange={(e) => setBugForm({ ...bugForm, [f]: e.target.value })}
                    rows={3}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-brand-600 bg-slate-50 focus:bg-white resize-none transition-colors"
                  />
                </div>
              ))}

              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5">Attachment (optional)</label>
                <input
                  type="file"
                  accept="image/*,.mp4,.mov,.webm"
                  onChange={(e) => setBugForm({ ...bugForm, attachmentFile: e.target.files?.[0] || null })}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm bg-slate-50"
                />
              </div>
            </div>

            {/* Modal footer */}
            <div className="flex justify-end gap-2 px-6 py-4 border-t border-slate-100 shrink-0 bg-slate-50/50">
              <button
                type="button"
                onClick={() => !bugSubmitting && setShowBugModal(false)}
                disabled={bugSubmitting}
                className="px-4 py-2 text-sm font-semibold text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitBugReport}
                disabled={
                  bugSubmitting ||
                  !bugForm.bug_title ||
                  !bugForm.module_name ||
                  !bugForm.steps_to_reproduce ||
                  !bugForm.expected_result ||
                  !bugForm.actual_result
                }
                className="px-5 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2 min-w-[9rem]"
              >
                {bugSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                    Submitting…
                  </>
                ) : (
                  <>
                    <Bug className="h-3.5 w-3.5 shrink-0" /> Submit Bug
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BugsList;