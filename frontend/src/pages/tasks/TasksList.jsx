// [Old commented-out version removed — see git history]

import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { tasksAPI, projectsAPI, subtasksAPI, bugsAPI, authAPI } from '../../services/api';
import {
  Plus, Filter, Search, ChevronRight, Clock,
  CheckCircle, AlertCircle, Bug, Edit2, FolderOpen,
  ListChecks, Zap, X, User as UserIcon, Upload as UploadIcon, Trash2
} from 'lucide-react';
import toast from "react-hot-toast";
import TaskForm from './TaskForm';
import { validateSearch } from '../../services/searchValidation';
import { normalizeTenantRole } from '../../utils/roleDisplay';
import { canTenantUserDelete } from '../../utils/permissions';

import Avatar from '../../components/tickets/Avatar';
import PriorityIcon from '../../components/tickets/PriorityIcon';
const TasksList = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [people, setPeople] = useState([]);

  useEffect(() => {
    authAPI.getUsers().then((res) => setPeople(res.data || [])).catch(() => {});
  }, []);
  const [loading, setLoading] = useState(true);

  const [showTaskForm, setShowTaskForm] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  const [pageSize] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const sheetInputRef = useRef(null);
  const [sheetCtx, setSheetCtx] = useState({ taskId: null, projectId: null });

  const [mySubtasks, setMySubtasks] = useState([]);
  const [searchText, setSearchText] = useState('');

  const [filters, setFilters] = useState({
    status: '',
    project_id: '',
    type: '',
  });

  useEffect(() => {
    if (user) { fetchMySubtasks(); }
  }, [user]);

  useEffect(() => {
    fetchData();
  }, [filters]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const taskParams = { ...filters, skip: 0, limit: pageSize };
      const [tasksRes, projectsRes] = await Promise.all([
        tasksAPI.getAll(taskParams),
        projectsAPI.getAll(),
      ]);
      const resData = tasksRes.data;
      let pageTasks = [];
      let total = 0;
      if (Array.isArray(resData)) {
        pageTasks = resData;
        total = resData.length;
      } else if (resData && typeof resData === 'object') {
        pageTasks = resData.tasks || [];
        total = resData.count ?? pageTasks.length;
      }
      setTasks(pageTasks);
      setTotalCount(total);
      setHasMore(pageTasks.length < total);
      setProjects(projectsRes.data || []);
    } catch (error) {
      console.error('Error fetching tasks:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadMore = async () => {
    try {
      setLoadingMore(true);
      const params = { ...filters, skip: Array.isArray(tasks) ? tasks.length : 0, limit: pageSize };
      const res = await tasksAPI.getAll(params);
      const resData = res.data;
      let newTasks = [];
      let total = totalCount;
      if (Array.isArray(resData)) {
        newTasks = resData;
        total = resData.length;
      } else if (resData && typeof resData === 'object') {
        newTasks = resData.tasks || [];
        total = resData.count ?? totalCount;
      }
      setTotalCount(total);
      setTasks(prev => {
        const prevSafe = Array.isArray(prev) ? prev : [];
        const combined = [...prevSafe, ...newTasks];
        setHasMore(combined.length < total);
        return combined;
      });
    } catch (err) {
      console.error('Error loading more tasks:', err);
      toast.error('Failed to load more tasks');
    } finally {
      setLoadingMore(false);
    }
  };

  const fetchMySubtasks = async () => {
    try {
      const res = await subtasksAPI.getMy();
      setMySubtasks(res.data || []);
    } catch (err) {
      console.error('Error fetching my subtasks:', err);
      setMySubtasks([]);
    }
  };

  const openEditModal = (task) => {
    setEditingTask(task);
    setShowTaskForm(true);
  };

  const handleTaskFormSuccess = () => {
    setShowTaskForm(false);
    setEditingTask(null);
    fetchData();
  };

  const handleTaskFormCancel = () => {
    setShowTaskForm(false);
    setEditingTask(null);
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
      fetchData();
    } catch (err) {
      console.error('Upload bug sheet failed:', err);
      toast.error('Failed to upload bug sheet');
    } finally {
      e.target.value = '';
    }
  };

  const STATUS_CONFIG = {
    todo:               { icon: <Clock className="h-4 w-4 text-slate-400" />,    label: 'To Do',              badge: 'bg-slate-100 text-slate-600 border-slate-200' },
    in_progress:        { icon: <Clock className="h-4 w-4 text-blue-500" />,     label: 'In Progress',        badge: 'bg-blue-50 text-blue-700 border-blue-200' },
    ready_for_testing:  { icon: <AlertCircle className="h-4 w-4 text-amber-500" />, label: 'Ready for Testing', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
    testing:            { icon: <AlertCircle className="h-4 w-4 text-orange-500" />, label: 'Testing',          badge: 'bg-orange-50 text-orange-700 border-orange-200' },
    testing_failed:     { icon: <AlertCircle className="h-4 w-4 text-rose-600" />, label: 'Testing Failed',   badge: 'bg-rose-50 text-rose-700 border-rose-200' },
    deployment:         { icon: <Zap className="h-4 w-4 text-violet-500" />,     label: 'Deployment',         badge: 'bg-violet-50 text-violet-700 border-violet-200' },
    bug_reported:       { icon: <Bug className="h-4 w-4 text-rose-500" />,       label: 'Bug Reported',       badge: 'bg-rose-50 text-rose-700 border-rose-200' },
    completed:          { icon: <CheckCircle className="h-4 w-4 text-emerald-500" />, label: 'Completed',      badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  };

  const getStatusIcon = (status) => STATUS_CONFIG[status]?.icon || <Clock className="h-4 w-4 text-slate-400" />;
  const formatStatus = (status) => STATUS_CONFIG[status]?.label || status?.split('_').map(s => s[0].toUpperCase() + s.slice(1)).join(' ') || '—';
  const getStatusBadge = (status) => STATUS_CONFIG[status]?.badge || 'bg-slate-100 text-slate-600 border-slate-200';

  const handleSearchChange = (e) => {
    const result = validateSearch(e.target.value);
    if (!result.ok) { toast.error(result.error); return; }
    setSearchText(result.value);
  };

  const handleFilterChange = (e) =>
    setFilters({ ...filters, [e.target.name]: e.target.value });

  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const filteredTasks = safeTasks.filter((task) => {
    if (!searchText) return true;
    const q = searchText.toLowerCase();
    return task.title?.toLowerCase().includes(q) || task.description?.toLowerCase().includes(q);
  });

  const getProjectName = (projectId) => {
    if (!projectId) return null;
    return projects.find(p => p.id === projectId)?.title || 'Unknown Project';
  };

  const roleSlug = normalizeTenantRole(user?.role);
  const canCreateOrEditTask = [
    'developer',
    'scrum_master',
    'PROJECT_MANAGER',
    'COMPANY_ADMIN',
    'product_owner',
    'tester',
  ].includes(roleSlug);

  const handleDeleteTask = async (task) => {
    const canDelete =
      canTenantUserDelete(user) &&
      (roleSlug === 'PROJECT_MANAGER' ||
        roleSlug === 'COMPANY_ADMIN' ||
        (roleSlug === 'developer' && task.created_by === user.id));
    if (!canDelete) { toast.error("You don't have permission to delete this task."); return; }
    if (!window.confirm(`Delete task "${task.title}"? This cannot be undone.`)) return;
    try {
      await tasksAPI.delete(task.id);
      toast.success('Task deleted');
      fetchData();
    } catch (err) {
      console.error('Delete task failed:', err);
      toast.error(err?.response?.data?.detail || 'Failed to delete task');
    }
  };

  if (loading)
    return (
      <div className="flex flex-col items-center justify-center h-80 gap-3">
        <div className="h-8 w-8 border-3 border-brand-600/30 border-t-brand-600 rounded-full animate-spin" />
        <p className="text-sm text-slate-500 font-medium">Loading tasks…</p>
      </div>
    );

  return (
    <div className="flex flex-col min-h-full bg-white">

      {/* ── COMPACT TOP BAR ── */}
      <div className="bg-white pb-4 flex items-center justify-between gap-4 sticky -top-5 z-10 overflow-x-auto scrollbar-hide">
        {/* Left Side: Title */}
        <div className="flex items-center gap-3 shrink-0">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Tasks</h1>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-tighter">
              Manage items: {filteredTasks.length}
            </p>
          </div>
        </div>

        {/* Right Side: Filters + Actions */}
        <div className="flex items-center gap-2">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              value={searchText}
              onChange={handleSearchChange}
              placeholder="Search..."
              className="pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs font-bold bg-slate-50 focus:outline-none focus:border-brand-600 focus:bg-white transition-all w-32"
            />
          </div>

          {/* Project filter */}
          <div className="relative flex items-center">
            <select
              name="project_id"
              value={filters.project_id}
              onChange={handleFilterChange}
              className="text-[11px] font-bold border border-slate-200 rounded-lg pl-2 pr-6 py-1.5 bg-slate-50 focus:outline-none focus:border-brand-600 transition-all text-slate-700 appearance-none min-w-[120px]"
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
            <ChevronRight className="w-3 h-3 absolute right-2 text-slate-400 pointer-events-none rotate-90" />
          </div>

          {/* Status filter */}
          <div className="relative flex items-center">
            <select
              name="status"
              value={filters.status}
              onChange={handleFilterChange}
              className="text-[11px] font-bold border border-slate-200 rounded-lg pl-2 pr-6 py-1.5 bg-slate-50 focus:outline-none focus:border-brand-600 transition-all text-slate-700 appearance-none min-w-[110px]"
            >
              <option value="">All Status</option>
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="ready_for_testing">Ready for Testing</option>
              <option value="testing">Testing</option>
              <option value="testing_failed">Testing Failed</option>
              <option value="deployment">Deployment</option>
              <option value="bug_reported">Bug Reported</option>
              <option value="completed">Completed</option>
            </select>
            <ChevronRight className="w-3 h-3 absolute right-2 text-slate-400 pointer-events-none rotate-90" />
          </div>

          {(filters.status || filters.project_id || searchText) && (
            <button
              onClick={() => { setFilters({ status: '', project_id: '', type: '' }); setSearchText(''); }}
              className="p-1.5 text-slate-400 hover:text-brand-600 transition-colors rounded-lg bg-slate-50 hover:bg-red-50 border border-slate-100"
              title="Clear Filters"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          <div className="h-6 w-px bg-slate-200 mx-1" />

          {/* New Task Button */}
          {canCreateOrEditTask && (
            <Link
              to="/tasks/new"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white text-xs font-black rounded-lg shadow-md transition-all whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" /> New Task
            </Link>
          )}
        </div>
      </div>

      {/* ── BODY ── */}
      <div className="py-4 space-y-4">

        {/* My Subtasks */}
        {(user?.role === 'developer' || user?.role === 'tester') && mySubtasks.length > 0 && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
              <div className="h-6 w-6 rounded-md bg-brand-500 flex items-center justify-center">
                <ListChecks className="h-3.5 w-3.5 text-white" />
              </div>
              <span className="font-semibold text-slate-800 text-sm">My Subtasks</span>
              <span className="text-xs bg-brand-50 text-brand-600 px-2 py-0.5 rounded-full font-medium">{mySubtasks.length}</span>
            </div>
            <ul className="divide-y divide-slate-100">
              {mySubtasks.map((st) => (
                <li key={st.id} className="px-4 py-2.5 flex items-center justify-between hover:bg-slate-50 transition-colors">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{st.title}</p>
                    <p className="text-xs text-slate-400">Subtask of Task #{st.parent_task_id}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => navigate(`/tasks/${st.parent_task_id}`)}
                      className="text-xs px-3 py-1 bg-brand-50 text-brand-700 rounded-lg font-semibold hover:bg-brand-100 transition-colors"
                    >
                      Go to Task
                    </button>
                    <span className={`text-xs px-2 py-0.5 rounded-md font-semibold border ${st.completed ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
                      {st.completed ? '✓ Done' : 'Pending'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Task List */}
        {filteredTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-32 text-center">
            <div className="h-16 w-16 rounded-2xl bg-brand-600/10 flex items-center justify-center mb-4">
              <ListChecks className="w-8 h-8 text-brand-600" />
            </div>
            <h3 className="font-bold text-slate-800 text-lg mb-1">No tasks found</h3>
            <p className="text-slate-500 text-sm mb-6 max-w-xs">Try adjusting your filters or create a new task.</p>
            {canCreateOrEditTask && (
              <Link
                to="/tasks/new"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-600 text-white font-semibold rounded-xl text-sm hover:bg-brand-700 transition-colors"
              >
                <Plus className="w-4 h-4" /> Create Task
              </Link>
            )}
          </div>
        ) : (
          <>
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              {/* Column headers */}
              <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 grid grid-cols-[1fr_130px_140px_60px_70px_90px] gap-4">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Task</span>
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Project</span>
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Status</span>
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Priority</span>
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Assignee</span>
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider text-right">Actions</span>
              </div>

              <div className="divide-y divide-slate-100">
                {filteredTasks.map((task) => (
                  <div
                    key={task.id}
                    className="group grid grid-cols-[1fr_130px_140px_60px_70px_90px] gap-4 px-4 py-3 hover:bg-slate-50 transition-colors duration-100 border-l-2 border-l-transparent hover:border-l-slate-300"
                  >
                    {/* Title + desc */}
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="shrink-0">{getStatusIcon(task.status)}</div>
                      <div className="min-w-0">
                        <Link
                          to={`/tasks/${task.id}`}
                          state={{ from: '/tasks', fromLabel: 'Tasks' }}
                          className="text-sm font-semibold text-slate-800 hover:text-brand-600 transition-colors truncate block"
                        >
                          {task.key && <span className="font-mono text-xs text-slate-400 mr-2">{task.key}</span>}
                          {task.title}
                        </Link>
                        {task.labels?.length > 0 && (
                          <p className="text-[11px] font-bold text-brand-600 truncate">{task.labels.join(' · ')}</p>
                        )}
                        {task.description && (
                          <p className="text-xs text-slate-400 truncate mt-0.5">
                            {task.description.slice(0, 80)}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Project */}
                    <div className="flex items-center min-w-0">
                      {task.project_id ? (
                        <span className="text-xs text-slate-600 truncate font-medium flex items-center gap-1">
                          <FolderOpen className="w-3 h-3 shrink-0 text-slate-400" />
                          {getProjectName(task.project_id)}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </div>

                    {/* Status badge */}
                    <div className="flex items-center">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-md border whitespace-nowrap ${getStatusBadge(task.status)}`}>
                        {formatStatus(task.status)}
                      </span>
                    </div>

                    <div className="flex items-center"><PriorityIcon priority={task.priority} /></div>
                    <div className="flex items-center"><Avatar name={people.find((p) => p.id === task.assigned_to)?.name} /></div>

                    {/* Actions */}
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Link
                        to={`/tasks/${task.id}`}
                        state={{ from: '/tasks', fromLabel: 'Tasks' }}
                        className="p-1.5 rounded-md text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                        title="View"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                      {canCreateOrEditTask && (
                        <button
                            onClick={() => openEditModal(task)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                      )}
                      {canTenantUserDelete(user) &&
                        (roleSlug === 'PROJECT_MANAGER' ||
                          roleSlug === 'COMPANY_ADMIN' ||
                          (roleSlug === 'developer' && task.created_by === user.id)) && (
                          <button
                            onClick={() => handleDeleteTask(task)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Load more */}
            {hasMore && filteredTasks.length > 0 && (
              <div className="flex justify-center py-2">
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

      {/* Hidden file input */}
      <input
        ref={sheetInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={onSheetSelected}
      />

      {showTaskForm && (
        <TaskForm
          task={editingTask}
          onSuccess={handleTaskFormSuccess}
          onCancel={handleTaskFormCancel}
        />
      )}
    </div>
  );
};

export default TasksList;