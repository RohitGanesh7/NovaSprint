import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { sprintsAPI, projectsAPI } from '../../services/api';
import {
  Plus, Calendar, Target, CheckCircle, Clock,
  Play, CheckSquare, Edit, Trash2, AlertCircle, Filter, ChevronRight, LayoutGrid, X
} from 'lucide-react';
import SprintForm from './SprintForm';
import { normalizeTenantRole } from '../../utils/roleDisplay';

const STATUS_CONFIG = {
  planning:  { label: 'Planning',  badge: 'bg-slate-100 text-slate-600 border-slate-200',   icon: <Clock className="h-3 w-3" /> },
  active:    { label: 'Active',    badge: 'bg-brand-600/10 text-brand-600 border-brand-600/20', icon: <Play className="h-3 w-3" /> },
  completed: { label: 'Completed', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: <CheckCircle className="h-3 w-3" /> },
};

const PROJECT_COLORS = [
  '#0C66E4','#6366f1','#0ea5e9','#10b981','#f59e0b','#ec4899','#8b5cf6','#14b8a6',
];
const getProjectColor = (id) => {
  if (!id) return PROJECT_COLORS[0];
  const num = typeof id === 'string' ? id.charCodeAt(0) + id.charCodeAt(id.length - 1) : Number(id);
  return PROJECT_COLORS[num % PROJECT_COLORS.length];
};

const Sprints = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [sprints, setSprints] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingSprint, setEditingSprint] = useState(null);
  const [filter, setFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState('');

  const [pageSize] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line
  }, [filter, projectFilter]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const sprintParams = {
        ...(filter !== 'all' ? { status: filter } : {}),
        ...(projectFilter ? { project_id: projectFilter } : {}),
        skip: 0, limit: pageSize,
      };
      const [sprintsRes, projectsRes] = await Promise.all([
        sprintsAPI.getAll(sprintParams),
        projectsAPI.getAll()
      ]);
      const data = sprintsRes.data;
      let pageSprints = [];
      let total = 0;
      if (Array.isArray(data)) { pageSprints = data; total = data.length; }
      else if (data && typeof data === 'object') { pageSprints = data.sprints || []; total = data.count ?? pageSprints.length; }
      setSprints(pageSprints);
      setTotalCount(total);
      setHasMore(pageSprints.length < total);
      setProjects(projectsRes.data || []);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadMore = async () => {
    try {
      setLoadingMore(true);
      const params = {
        ...(filter !== 'all' ? { status: filter } : {}),
        ...(projectFilter ? { project_id: projectFilter } : {}),
        skip: sprints.length, limit: pageSize,
      };
      const res = await sprintsAPI.getAll(params);
      const data = res.data;
      let newSprints = [];
      let total = totalCount;
      if (Array.isArray(data)) { newSprints = data; total = data.length; }
      else if (data && typeof data === 'object') { newSprints = data.sprints || []; total = data.count ?? totalCount; }
      setTotalCount(total);
      setSprints(prev => {
        const combined = [...(Array.isArray(prev) ? prev : []), ...newSprints];
        setHasMore(combined.length < total);
        return combined;
      });
    } catch (err) {
      console.error('Error loading more sprints:', err);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleCreateEdit = (newSprintId) => {
    fetchData();
    setShowForm(false);
    setEditingSprint(null);
    if (newSprintId) {
      navigate(`/sprints/${newSprintId}`);
    }
  };
  const handleEdit = (sprint) => { setEditingSprint(sprint); setShowForm(true); };
  const handleDelete = async (id) => {
    if (!window.confirm('Delete this sprint?')) return;
    try { await sprintsAPI.delete(id); fetchData(); }
    catch (e) { console.error(e); alert('Failed to delete sprint'); }
  };
  const handleStartSprint = async (id) => {
    if (!window.confirm('Start this sprint?')) return;
    try { await sprintsAPI.start(id); fetchData(); }
    catch (e) { console.error(e); alert('Failed to start sprint'); }
  };
  const handleCompleteSprint = async (id) => {
    if (!window.confirm('Complete this sprint?')) return;
    try { await sprintsAPI.complete(id); fetchData(); }
    catch (e) { console.error(e); alert('Failed to complete sprint'); }
  };

  const getProjectName = (id) => projects.find(p => p.id === id)?.title || '—';
  const calculateProgress = (sprint) => {
    if (!sprint.total_tasks || sprint.total_tasks === 0) return 0;
    return Math.round((sprint.completed_tasks / sprint.total_tasks) * 100);
  };

  const roleSlug = normalizeTenantRole(user?.role);
  // Align with backend: create/update/start/complete use get_admin_and_scrum_master_user (+ PO on create).
  const canManageSprints = [
    'scrum_master', 'PROJECT_MANAGER', 'product_owner', 'COMPANY_ADMIN',
  ].includes(roleSlug);
  // Backend: require_sprint_delete_access — Company Admin or Product Owner only.
  const canDeleteSprint = ['product_owner', 'COMPANY_ADMIN'].includes(roleSlug);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-80 gap-3">
        <div className="h-8 w-8 border-3 border-brand-600/30 border-t-brand-600 rounded-full animate-spin" />
        <p className="text-sm text-slate-500 font-medium">Loading sprints…</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-full bg-white">

      {/* ── COMPACT TOP BAR ── */}
      <div className="bg-white pb-4 flex items-center justify-between gap-4 sticky -top-5 z-10 overflow-x-auto scrollbar-hide">
        {/* Left Side: Title */}
        <div className="flex items-center gap-3 shrink-0">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Sprints</h1>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-tighter">
              Total Managed: {totalCount}
            </p>
          </div>
        </div>

        {/* Right Side: Filters + Actions */}
        <div className="flex items-center gap-2">
          {/* Status tabs */}
          <div className="flex items-center bg-slate-50 p-1 rounded-lg border border-slate-100 gap-1 mr-2">
            {['all', 'planning', 'active', 'completed'].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1 rounded-md text-[11px] font-black uppercase transition-all ${
                  filter === f
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {/* Project filter */}
          <div className="relative flex items-center">
            <select
              className="text-[11px] font-bold border border-slate-200 rounded-lg pl-2 pr-6 py-1.5 bg-slate-50 focus:outline-none focus:border-brand-600 transition-all text-slate-700 appearance-none min-w-[120px]"
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
            <ChevronRight className="w-3 h-3 absolute right-2 text-slate-400 pointer-events-none rotate-90" />
          </div>

          {(projectFilter || filter !== 'all') && (
            <button
              onClick={() => { setProjectFilter(''); setFilter('all'); }}
              className="p-1.5 text-slate-400 hover:text-brand-600 transition-colors rounded-lg bg-slate-50 hover:bg-red-50 border border-slate-100"
              title="Clear Filters"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          <div className="h-6 w-px bg-slate-200 mx-1" />

          {/* New Sprint */}
          {canManageSprints && (
            <button
              onClick={() => { setEditingSprint(null); setShowForm(true); }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white text-xs font-black rounded-lg shadow-md transition-all whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" /> New Sprint
            </button>
          )}
        </div>
      </div>

      {/* ── BODY ── */}
      <div className="py-4">

        {/* Sprint Form Modal */}
        {showForm && (
          <SprintForm
            sprint={editingSprint}
            projects={projects}
            onSuccess={handleCreateEdit}
            onCancel={() => { setShowForm(false); setEditingSprint(null); }}
          />
        )}

        {/* Empty state */}
        {sprints.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-32 text-center">
            <div className="h-16 w-16 rounded-2xl bg-brand-600/10 flex items-center justify-center mb-4">
              <LayoutGrid className="w-8 h-8 text-brand-600" />
            </div>
            <h3 className="font-bold text-slate-800 text-lg mb-1">No sprints found</h3>
            <p className="text-slate-500 text-sm mb-6 max-w-xs">
              {projectFilter
                ? 'No sprints for the selected filters.'
                : canManageSprints ? 'Create your first sprint to get started.' : 'No sprints available yet.'}
            </p>
            {(projectFilter || filter !== 'all') && (
              <button
                onClick={() => { setProjectFilter(''); setFilter('all'); }}
                className="text-sm font-semibold text-brand-600 hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Sprint Cards Grid — compact 2-col */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
              {sprints.map((sprint) => {
                const progress = calculateProgress(sprint);
                const cfg = STATUS_CONFIG[sprint.status] || STATUS_CONFIG.planning;
                const color = getProjectColor(sprint.project_id);

                return (
                  <div
                    key={sprint.id}
                    className="group bg-white border border-slate-200 rounded-xl hover:border-slate-300 hover:shadow-md transition-all duration-150 overflow-hidden flex flex-col border-l-4"
                    style={{ borderLeftColor: color }}
                  >
                    {/* Card body */}
                    <div className="p-4 flex-1">
                      {/* Top row: sprint # + name + status */}
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            {sprint.sprint_number && (
                              <span className="text-[11px] font-bold text-slate-400 uppercase">
                                #{sprint.sprint_number}
                              </span>
                            )}
                          </div>
                          <Link
                            to={`/sprints/${sprint.id}`}
                            className="text-sm font-bold text-slate-900 hover:text-brand-600 transition-colors truncate block leading-snug"
                          >
                            {sprint.name}
                          </Link>
                          <p className="text-xs text-slate-400 mt-0.5 truncate">{getProjectName(sprint.project_id)}</p>
                        </div>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold uppercase border whitespace-nowrap shrink-0 ${cfg.badge}`}>
                          {cfg.icon}
                          {cfg.label}
                        </span>
                      </div>

                      {/* Goal */}
                      {sprint.goal && (
                        <p className="text-xs text-slate-500 line-clamp-2 mb-3 leading-relaxed">
                          {sprint.goal}
                        </p>
                      )}

                      {/* Progress bar */}
                      <div className="mb-3">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Progress</span>
                          <span className="text-xs font-bold text-slate-700">{progress}%</span>
                        </div>
                        <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="h-1.5 rounded-full transition-all duration-500"
                            style={{ width: `${progress}%`, backgroundColor: progress === 100 ? '#10b981' : '#0C66E4' }}
                          />
                        </div>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-[11px] text-slate-400">{sprint.completed_tasks} done</span>
                          <span className="text-[11px] text-slate-400">{sprint.total_tasks} total</span>
                        </div>
                      </div>

                      {/* Dates */}
                      <div className="flex items-center gap-2 text-[11px] text-slate-500">
                        <Calendar className="h-3 w-3 text-slate-400 shrink-0" />
                        <span>{new Date(sprint.start_date).toLocaleDateString()}</span>
                        <span className="text-slate-300">→</span>
                        <span>{new Date(sprint.end_date).toLocaleDateString()}</span>
                      </div>
                    </div>

                    {/* Card footer */}
                    <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <Link
                          to={`/sprints/${sprint.id}`}
                          className="text-xs font-semibold text-brand-600 hover:text-brand-700 transition-colors flex items-center gap-0.5"
                        >
                          Details <ChevronRight className="w-3 h-3" />
                        </Link>
                        <Link
                          to={`/sprints/${sprint.id}/board`}
                          className="px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-600 text-[11px] font-black uppercase rounded-lg border border-blue-200 transition-all shadow-sm hover:shadow flex items-center gap-1"
                        >
                          <LayoutGrid className="w-3 h-3" /> Board
                        </Link>
                      </div>

                      {canManageSprints && (
                        <div className="flex items-center gap-1">
                          {sprint.status === 'planning' && (
                            <button
                              onClick={() => handleStartSprint(sprint.id)}
                              className="px-3 py-1 bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-black uppercase rounded-lg shadow-sm hover:shadow transition-all flex items-center gap-1"
                              title="Start Sprint"
                            >
                              <Play className="h-3 w-3" /> Start
                            </button>
                          )}
                          {sprint.status === 'active' && (
                            <button
                              onClick={() => handleCompleteSprint(sprint.id)}
                              className="px-3 py-1 bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-black uppercase rounded-lg shadow-sm hover:shadow transition-all flex items-center gap-1"
                              title="Complete Sprint"
                            >
                              <CheckSquare className="h-3 w-3" /> Complete
                            </button>
                          )}
                          <button
                            onClick={() => handleEdit(sprint)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                            title="Edit"
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </button>
                          {canDeleteSprint && (
                          <button
                            onClick={() => handleDelete(sprint.id)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                            title="Delete sprint"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Load more */}
            {hasMore && (
              <div className="flex justify-center mt-4">
                <button
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="text-sm font-medium text-slate-500 hover:text-brand-600 inline-flex items-center gap-2 disabled:opacity-50 transition-colors"
                >
                  {loadingMore ? (
                    <><span className="h-3.5 w-3.5 border-2 border-slate-300 border-t-brand-600 rounded-full animate-spin" /> Loading…</>
                  ) : 'Load more'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Sprints;