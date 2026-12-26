// pages/Epics.jsx
import React, { useState, useEffect } from "react";
import { epicsAPI, projectsAPI } from "../../services/api";
import { useAuth } from "../../contexts/AuthContext";
import toast from "react-hot-toast";
import {
  Target,
  Plus,
  X,
  Pencil,
  Trash2,
  Search,
  ChevronRight,
  BookOpen,
  LayoutList,
  Loader2,
} from "lucide-react";
import { validateSearch } from "../../services/searchValidation";

// Deterministic color based on project id
const PROJECT_COLORS = [
  "#0C66E4","#6366f1","#0ea5e9","#10b981","#f59e0b","#ec4899","#8b5cf6","#14b8a6",
];
const getProjectColor = (id) => {
  if (!id) return PROJECT_COLORS[0];
  const num = typeof id === "string" ? id.charCodeAt(0) + id.charCodeAt(id.length - 1) : Number(id);
  return PROJECT_COLORS[num % PROJECT_COLORS.length];
};

const Epics = () => {
  const { user } = useAuth();
  const canWrite = ['PROJECT_MANAGER', 'product_owner', 'scrum_master'].includes(user?.role);
  const canDelete = ['PROJECT_MANAGER', 'product_owner', 'COMPANY_ADMIN'].includes(user?.role);

  const [projects, setProjects] = useState([]);
  const [epics, setEpics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingEpic, setEditingEpic] = useState(null);
  const [selectedEpic, setSelectedEpic] = useState(null); // right-panel

  const [projectFilter, setProjectFilter] = useState("");
  const [epicSearch, setEpicSearch] = useState("");

  const [pageSize] = useState(20);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingEpicId, setDeletingEpicId] = useState(null);

  const [formData, setFormData] = useState({ project_id: "", name: "", description: "" });

  useEffect(() => { loadData(); }, [projectFilter]); // eslint-disable-line

  // Keep right panel in sync after updates
  useEffect(() => {
    if (selectedEpic) {
      const updated = epics.find(e => e.id === selectedEpic.id);
      if (updated) setSelectedEpic(updated);
    }
  }, [epics]); // eslint-disable-line

  const handleEpicFilterChange = (e) => {
    const result = validateSearch(e.target.value);
    if (!result.ok) { toast.error(result.error); return; }
    setEpicSearch(result.value);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [projectRes, epicRes] = await Promise.all([
        projectsAPI.getAll(),
        epicsAPI.getAll({ skip: 0, limit: pageSize, ...(projectFilter ? { project_id: projectFilter } : {}) }),
      ]);
      setProjects(projectRes.data || []);
      const epicsData = epicRes.data || [];
      setEpics(epicsData);
      setHasMore(epicsData.length === pageSize);
    } catch {
      toast.error("Error fetching epics");
    } finally {
      setLoading(false);
    }
  };

  const loadMoreEpics = async () => {
    try {
      setLoadingMore(true);
      const res = await epicsAPI.getAll({ skip: epics.length, limit: pageSize, ...(projectFilter ? { project_id: projectFilter } : {}) });
      const newEpics = res.data || [];
      setEpics((prev) => [...prev, ...newEpics]);
      setHasMore(newEpics.length === pageSize);
    } catch { toast.error("Error fetching more epics"); }
    finally { setLoadingMore(false); }
  };

  const filteredEpics = epics.filter(epic => {
    if (epicSearch && !epic.name.toLowerCase().includes(epicSearch.toLowerCase())) return false;
    return true;
  });

  const getProjectName = (id) => projects.find(p => p.id === id)?.title || "—";

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    try {
      setSubmitting(true);
      if (editingEpic) {
        await epicsAPI.update(editingEpic.id, formData);
        toast.success("Epic updated!");
      } else {
        await epicsAPI.create(formData);
        toast.success("Epic created!");
      }
      setShowForm(false);
      setEditingEpic(null);
      setFormData({ project_id: "", name: "", description: "" });
      await loadData();
    } catch {
      toast.error("Failed to save epic");
    } finally {
      setSubmitting(false);
    }
  };

  const deleteEpic = async (id) => {
    if (!window.confirm("Delete this epic?")) return;
    if (deletingEpicId != null) return;
    setDeletingEpicId(id);
    try {
      await epicsAPI.delete(id);
      toast.success("Epic deleted");
      if (selectedEpic?.id === id) setSelectedEpic(null);
      loadData();
    } catch {
      toast.error("Failed to delete epic");
    } finally {
      setDeletingEpicId(null);
    }
  };

  const openEditForm = (epic) => {
    setEditingEpic(epic);
    setFormData({ project_id: epic.project_id, name: epic.name, description: epic.description || "", priority: epic.priority });
    setShowForm(true);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-80 gap-3">
        <div className="h-8 w-8 border-3 border-brand-600/30 border-t-brand-600 rounded-full animate-spin" />
        <p className="text-sm text-slate-500 font-medium">Loading epics…</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-full bg-white">
      {/* ── TOP BAR ── */}
      <div className="bg-white pb-4 flex items-center justify-between gap-4 sticky -top-5 z-10">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">Epics</h1>
          </div>
          <span className="text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full font-medium">
            {filteredEpics.length}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-1 max-w-xl">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search epics…"
              value={epicSearch}
              onChange={handleEpicFilterChange}
              className="w-full pl-8 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:outline-none focus:border-brand-600 focus:bg-white transition-colors"
            />
          </div>
          {/* Project filter */}
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-slate-50 focus:outline-none focus:border-brand-600 focus:bg-white transition-colors text-slate-700"
          >
            <option value="">All Projects</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </div>

        {canWrite && (
          <button
            onClick={() => { setEditingEpic(null); setFormData({ project_id: "", name: "", description: "" }); setShowForm(true); }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold rounded-lg transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" /> New Epic
          </button>
        )}
      </div>

      {/* ── MAIN AREA ── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ── LIST ── */}
        <div className={`flex-1 overflow-y-auto transition-all duration-300 ${selectedEpic ? "mr-[340px]" : ""}`}>
          {filteredEpics.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-32 text-center px-6">
              <div className="h-16 w-16 rounded-2xl bg-brand-600/10 flex items-center justify-center mb-4">
                <LayoutList className="w-8 h-8 text-brand-600" />
              </div>
              <h3 className="font-bold text-slate-800 text-lg mb-1">No epics found</h3>
              <p className="text-slate-500 text-sm mb-6 max-w-xs">Create your first epic to organize your features into meaningful goals.</p>
              {canWrite && (
                <button
                  onClick={() => { setEditingEpic(null); setShowForm(true); }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-600 text-white font-semibold rounded-xl text-sm hover:bg-brand-700 transition-colors"
                >
                  <Plus className="w-4 h-4" /> Create Epic
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Table Header */}
              <div className="px-6 py-2 bg-slate-50 border-b border-slate-200 grid grid-cols-[1fr_200px_80px] gap-4">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Epic</span>
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Project</span>
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider text-right">Actions</span>
              </div>

              {/* Rows */}
              <div className="divide-y divide-slate-100 bg-white">
                {filteredEpics.map((epic) => {
                  const color = getProjectColor(epic.project_id);
                  const isSelected = selectedEpic?.id === epic.id;
                  return (
                    <div
                      key={epic.id}
                      onClick={() => setSelectedEpic(isSelected ? null : epic)}
                      className={`group grid grid-cols-[1fr_200px_80px] gap-4 px-6 py-3 cursor-pointer transition-colors duration-150 border-l-2 ${
                        isSelected
                          ? "bg-orange-50/60 border-l-brand-600"
                          : "border-l-transparent hover:bg-slate-50 hover:border-l-slate-300"
                      }`}
                    >
                      {/* Epic name + desc */}
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="h-6 w-6 rounded-md flex items-center justify-center shrink-0"
                          style={{ backgroundColor: color + "1a", color }}
                        >
                          <Target className="w-3 h-3" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-800 truncate group-hover:text-brand-600 transition-colors">
                            {epic.name}
                          </p>
                          {epic.description && (
                            <p className="text-xs text-slate-400 truncate mt-0.5">{epic.description}</p>
                          )}
                        </div>
                      </div>

                      {/* Project */}
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: color }}
                        />
                        <span className="text-xs text-slate-600 truncate font-medium">
                          {getProjectName(epic.project_id)}
                        </span>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                        {canWrite && (
                          <button
                            onClick={() => openEditForm(epic)}
                            disabled={deletingEpicId != null}
                            className="p-1.5 rounded-md text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors disabled:opacity-40 disabled:pointer-events-none"
                            title="Edit"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => deleteEpic(epic.id)}
                            disabled={deletingEpicId != null}
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors disabled:opacity-40 disabled:pointer-events-none inline-flex items-center justify-center min-w-[26px]"
                            title="Delete"
                          >
                            {deletingEpicId === epic.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-red-500" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                        <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
                      </div>
                    </div>
                  );
                })}
              </div>

              {hasMore && (
                <div className="flex justify-center py-4 bg-white border-t border-slate-100">
                  <button
                    onClick={loadMoreEpics}
                    disabled={loadingMore}
                    className="text-sm font-medium text-slate-500 hover:text-brand-600 inline-flex items-center gap-2 disabled:opacity-50 transition-colors"
                  >
                    {loadingMore ? (
                      <><span className="h-3.5 w-3.5 border-2 border-slate-300 border-t-brand-600 rounded-full animate-spin" /> Loading…</>
                    ) : "Load more"}
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* ── RIGHT DETAIL PANEL ── */}
        {selectedEpic && (
          <div className="fixed right-0 top-0 h-full w-[340px] bg-white border-l border-slate-200 shadow-2xl flex flex-col z-20 animate-slide-in-right">
            {/* Panel header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div
                  className="h-7 w-7 rounded-lg flex items-center justify-center"
                  style={{ backgroundColor: getProjectColor(selectedEpic.project_id) + "20", color: getProjectColor(selectedEpic.project_id) }}
                >
                  <Target className="w-3.5 h-3.5" />
                </div>
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Epic</span>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => !deletingEpicId && setSelectedEpic(null)} disabled={!!deletingEpicId} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-40 disabled:pointer-events-none">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Panel body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900 leading-snug">{selectedEpic.name}</h2>
              </div>

              {/* Meta */}
              <div className="bg-slate-50 rounded-xl divide-y divide-slate-100 border border-slate-100">
                <div className="flex items-center justify-between px-4 py-3">
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Project</span>
                  <div className="flex items-center gap-1.5">
                    <div className="h-2 w-2 rounded-full" style={{ backgroundColor: getProjectColor(selectedEpic.project_id) }} />
                    <span className="text-sm font-semibold text-slate-700">{getProjectName(selectedEpic.project_id)}</span>
                  </div>
                </div>
              </div>

              {/* Description */}
              {selectedEpic.description ? (
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" /> Description
                  </p>
                  <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">{selectedEpic.description}</p>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-slate-400 text-sm">
                  <BookOpen className="w-4 h-4" />
                  <span>No description</span>
                </div>
              )}
            </div>

            {/* Panel footer */}
            {(canWrite || canDelete) && (
              <div className="px-5 py-4 border-t border-slate-100 flex gap-3">
                {canDelete && (
                  <button
                    onClick={() => deleteEpic(selectedEpic.id)}
                    disabled={deletingEpicId != null}
                    className="flex-1 py-2 border border-slate-200 text-slate-600 hover:bg-red-50 hover:text-red-600 hover:border-red-100 text-sm font-semibold rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {deletingEpicId === selectedEpic.id ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        Deleting…
                      </>
                    ) : (
                      <>
                        <Trash2 className="w-4 h-4 shrink-0" /> Delete
                      </>
                    )}
                  </button>
                )}
                {canWrite && (
                  <button
                    onClick={() => openEditForm(selectedEpic)}
                    disabled={deletingEpicId != null}
                    className="flex-[2] py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Pencil className="w-4 h-4" /> Edit Epic
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── FORM MODAL ── */}
      {showForm && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 rounded-lg bg-brand-600 flex items-center justify-center">
                  <Target className="w-3.5 h-3.5 text-white" />
                </div>
                <h2 className="font-bold text-slate-900">{editingEpic ? "Edit Epic" : "New Epic"}</h2>
              </div>
              <button onClick={() => setShowForm(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5">Project *</label>
                <select
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-brand-600 bg-slate-50 focus:bg-white transition-colors"
                  required
                  value={formData.project_id}
                  onChange={(e) => setFormData({ ...formData, project_id: e.target.value })}
                >
                  <option value="">Select a project…</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5">Epic Name *</label>
                <input
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-brand-600 bg-slate-50 focus:bg-white transition-colors"
                  placeholder="e.g. User Authentication"
                  value={formData.name}
                  required
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5">Description</label>
                <textarea
                  rows={3}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-brand-600 bg-slate-50 focus:bg-white transition-colors resize-none"
                  placeholder="What is this epic about?"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              <div className="flex gap-2 justify-end pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm font-semibold text-slate-600 hover:text-slate-800 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-xl transition-colors inline-flex items-center gap-2 disabled:opacity-50"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingEpic ? "Update Epic" : "Create Epic"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Slide-in animation */}
      <style>{`
        @keyframes slide-in-right {
          from { transform: translateX(100%); opacity: 0; }
          to   { transform: translateX(0);    opacity: 1; }
        }
        .animate-slide-in-right { animation: slide-in-right 0.22s cubic-bezier(.4,0,.2,1) both; }
      `}</style>
    </div>
  );
};

export default Epics;