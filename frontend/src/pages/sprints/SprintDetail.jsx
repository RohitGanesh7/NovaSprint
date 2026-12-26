import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { sprintsAPI, tasksAPI } from '../../services/api';
import toast from 'react-hot-toast';
import { 
  ArrowLeft, Calendar, Target, CheckCircle, Clock, 
  Play, CheckSquare, Edit, AlertCircle, TrendingUp,
  ListTodo, Bug, Users, TrendingDown, Zap, Sparkles
} from 'lucide-react';

const TASKS_PAGE_SIZE = 5;
const BUGS_PAGE_SIZE = 5;

const SprintDetails = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [sprint, setSprint] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('tasks');

  // ✅ tasks pagination
  const [tasks, setTasks] = useState([]);
  const [tasksTotal, setTasksTotal] = useState(0);
  const [tasksHasMore, setTasksHasMore] = useState(false);
  const [tasksLoadingMore, setTasksLoadingMore] = useState(false);

  // ✅ bugs pagination
  const [bugs, setBugs] = useState([]);
  const [bugsTotal, setBugsTotal] = useState(0);
  const [bugsHasMore, setBugsHasMore] = useState(false);
  const [bugsLoadingMore, setBugsLoadingMore] = useState(false);

  // ========== TIME CALCULATION UTILITIES ==========
  
  // Calculate planned end date based on created_at + estimated_hours
  const calculatePlannedEndDate = (createdAt, estimatedHours) => {
    if (!createdAt || !estimatedHours) return null;
    const startDate = new Date(createdAt);
    const endDate = new Date(startDate.getTime() + estimatedHours * 60 * 60 * 1000);
    return endDate;
  };

  // Calculate actual hours taken from created_at to completed_at
  const calculateActualHours = (createdAt, completedAt) => {
    if (!createdAt || !completedAt) return null;
    const start = new Date(createdAt);
    const end = new Date(completedAt);
    const diffMs = end - start;
    return Math.round(diffMs / (1000 * 60 * 60)); // Convert to hours
  };

  // Format time difference in a human-readable way
  const formatTimeDifference = (hours) => {
    if (!hours && hours !== 0) return '';
    const days = Math.floor(hours / 24);
    const remainingHours = hours % 24;
    
    if (days > 0) {
      return `${days}d ${remainingHours}h`;
    }
    return `${remainingHours}h`;
  };

  // Get extra time taken (positive) or time saved (negative)
  const getExtraTime = (estimatedHours, actualHours) => {
    if (!estimatedHours || !actualHours) return null;
    return actualHours - estimatedHours;
  };

  // Format date for display
  const formatDate = (date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  useEffect(() => {
    fetchSprintData();
  }, [id]);

  const fetchSprintData = async () => {
    try {
      setLoading(true);

      const [sprintRes, statsRes] = await Promise.all([
        sprintsAPI.getOne(id),
        sprintsAPI.getStats(id),
      ]);

      setSprint(sprintRes.data);
      setStats(statsRes.data);

      // initial page for tasks & bugs
      await loadInitialTasks();
      await loadInitialBugs();
    } catch (error) {
      console.error('Error fetching sprint data:', error);
      toast.error('Failed to load sprint data');
    } finally {
      setLoading(false);
    }
  };

  // ---------- TASKS PAGINATION ----------
  const loadInitialTasks = async () => {
    try {
      const res = await sprintsAPI.getTasks(id, {
        skip: 0,
        limit: TASKS_PAGE_SIZE,
      });

      const data = res.data || {};
      const items = data.tasks || [];
      const total = data.count ?? items.length;
      console.log('Initial tasks loaded:', items, res.data);
      setTasks(items);
      setTasksTotal(total);
      setTasksHasMore(items.length < total);
    } catch (err) {
      console.error('Error loading tasks:', err);
      toast.error('Failed to load sprint tasks');
      setTasks([]);
      setTasksTotal(0);
      setTasksHasMore(false);
    }
  };

  const loadMoreTasks = async () => {
    try {
      setTasksLoadingMore(true);
      const res = await sprintsAPI.getTasks(id, {
        skip: tasks.length,
        limit: TASKS_PAGE_SIZE,
      });

      const data = res.data || {};
      const newItems = data.tasks || [];
      const total = data.count ?? tasksTotal;

      setTasksTotal(total);
      setTasks(prev => {
        const combined = [...prev, ...newItems];
        setTasksHasMore(combined.length < total);
        return combined;
      });
    } catch (err) {
      console.error('Error loading more tasks:', err);
      toast.error('Failed to load more tasks');
    } finally {
      setTasksLoadingMore(false);
    }
  };

  // ---------- BUGS PAGINATION ----------
  const loadInitialBugs = async () => {
    try {
      const res = await sprintsAPI.getBugs(id, {
        skip: 0,
        limit: BUGS_PAGE_SIZE,
      });

      const data = res.data || {};
      const items = data.bugs || [];
      const total = data.count ?? items.length;

      setBugs(items);
      setBugsTotal(total);
      setBugsHasMore(items.length < total);
    } catch (err) {
      console.error('Error loading bugs:', err);
      toast.error('Failed to load sprint bugs');
      setBugs([]);
      setBugsTotal(0);
      setBugsHasMore(false);
    }
  };

  const loadMoreBugs = async () => {
    try {
      setBugsLoadingMore(true);
      const res = await sprintsAPI.getBugs(id, {
        skip: bugs.length,
        limit: BUGS_PAGE_SIZE,
      });

      const data = res.data || {};
      const newItems = data.bugs || [];
      const total = data.count ?? bugsTotal;

      setBugsTotal(total);
      setBugs(prev => {
        const combined = [...prev, ...newItems];
        setBugsHasMore(combined.length < total);
        return combined;
      });
    } catch (err) {
      console.error('Error loading more bugs:', err);
      toast.error('Failed to load more bugs');
    } finally {
      setBugsLoadingMore(false);
    }
  };

  const handleStartSprint = async () => {
    try {
      await sprintsAPI.start(id);
      toast.success('🚀 Sprint started successfully!');
      fetchSprintData();
    } catch (error) {
      console.error('Error starting sprint:', error);
      toast.error(error.response?.data?.detail || 'Failed to start sprint');
    }
  };

  const handleCompleteSprint = async () => {
    try {
      const result = await sprintsAPI.complete(id);
      const incompleteCount = result.data?.incomplete_tasks_count || 0;

      if (incompleteCount > 0) {
        toast.success(`🎉 Sprint completed! ${incompleteCount} incomplete tasks moved to backlog.`);
      } else {
        toast.success('🎉 Sprint completed successfully!');
      }

      fetchSprintData();
    } catch (error) {
      console.error('Error completing sprint:', error);
      toast.error(error.response?.data?.detail || 'Failed to complete sprint');
    }
  };

  const getStatusColor = (status) => {
    switch(status) {
      case 'planned':
      case 'planning':
        return 'bg-slate-500 text-white shadow-lg';
      case 'active':
        return 'bg-brand-600 text-white shadow-lg';
      case 'completed':
        return 'bg-emerald-500 text-white shadow-lg';
      default:
        return 'bg-slate-500 text-white shadow-lg';
    }
  };

  const getTaskStatusColor = (status) => {
    const colors = {
      'todo': 'bg-slate-100 text-slate-800 ring-1 ring-slate-200',
      'in_progress': 'bg-blue-100 text-blue-800 ring-1 ring-blue-200',
      'ready_for_testing': 'bg-yellow-100 text-yellow-800 ring-1 ring-yellow-200',
      'testing': 'bg-purple-100 text-purple-800 ring-1 ring-purple-200',
      'completed': 'bg-green-100 text-green-800 ring-1 ring-green-200',
    };
    return colors[status] || 'bg-slate-100 text-slate-800';
  };

  const getPriorityColor = (priority) => {
    const colors = {
      'low': 'text-slate-600 bg-slate-50 border-slate-200',
      'medium': 'text-yellow-700 bg-yellow-50 border-yellow-200',
      'high': 'text-orange-700 bg-orange-50 border-orange-200',
      'critical': 'text-red-700 bg-red-50 border-red-200',
    };
    return colors[priority] || 'text-slate-600';
  };

  const calculateProgress = () => {
  // Use combined totals (tasks + bugs) if available, fallback to tasks only
  if (!stats) return 0;
  
  const totalItems = stats.total_items || stats.total_tasks || 0;
  const completedItems = stats.completed_items || stats.completed_tasks || 0;
  
  if (totalItems === 0) return 0;
  return Math.round((completedItems / totalItems) * 100);
};
  const isAdmin = user?.role === 'COMPANY_ADMIN' || user?.role === 'scrum_master' || user?.role === 'PROJECT_MANAGER';

  if (loading) {
    return (
      <div className="flex flex-col min-h-full bg-white">
        <div className="flex flex-col items-center justify-center flex-1 gap-3">
          <div className="h-8 w-8 border-3 border-brand-600/30 border-t-brand-600 rounded-full animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Loading sprint…</p>
        </div>
      </div>
    );
  }

  if (!sprint) {
    return (
      <div className="flex flex-col min-h-full bg-white">
        <div className="bg-white pb-4">
          <Link
            to="/sprints"
            className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-brand-600"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Sprints
          </Link>
        </div>
        <div className="flex flex-col items-center justify-center flex-1 p-8 text-center">
          <div className="inline-flex p-4 bg-amber-50 rounded-2xl mb-4 border border-amber-100">
            <AlertCircle className="h-10 w-10 text-amber-600" />
          </div>
          <p className="text-lg font-black text-slate-900">Sprint not found</p>
          <Link to="/sprints" className="mt-4 text-sm font-bold text-brand-600 hover:underline">
            Return to sprints
          </Link>
        </div>
      </div>
    );
  }

  const progress = calculateProgress();

  return (
    <div className="flex flex-col min-h-full bg-white">
      {/* Sticky top — status + Board/Burndown on the right */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-2.5 sticky -top-5 z-10">
        <div className="flex flex-wrap items-start justify-between gap-3 min-w-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Link
              to="/sprints"
              className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300 transition-all shrink-0"
              title="Back to Sprints"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-tighter">Sprint detail</p>
              <h1 className="text-2xl font-bold text-slate-900 truncate">{sprint.name}</h1>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2 shrink-0">
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-black uppercase tracking-tight ${getStatusColor(sprint.status)}`}
            >
              {sprint.status}
            </span>
            <div className="flex flex-wrap justify-end gap-2">
              <Link
                to={`/sprints/${sprint.id}/board`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white text-xs font-black rounded-lg shadow-sm transition-all"
              >
                <Target className="h-3.5 w-3.5" />
                Board
              </Link>
              <Link
                to={`/sprints/${sprint.id}/burndown`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-black rounded-lg shadow-sm transition-all"
              >
                <TrendingDown className="h-3.5 w-3.5" />
                Burndown
              </Link>
            </div>
          </div>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-slate-100">
            {(sprint.status === 'planned' || sprint.status === 'planning') && (
              <button
                type="button"
                onClick={handleStartSprint}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-lg shadow-sm transition-all"
              >
                <Play className="h-3.5 w-3.5" />
                Start sprint
              </button>
            )}
            {sprint.status === 'active' && (
              <button
                type="button"
                onClick={handleCompleteSprint}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-lg shadow-sm transition-all"
              >
                <CheckCircle className="h-3.5 w-3.5" />
                Complete
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate(`/sprints/${sprint.id}/edit`)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-black rounded-lg transition-all"
            >
              <Edit className="h-3.5 w-3.5" />
              Edit
            </button>
          </div>
        )}
      </div>

      <div className="py-4 max-w-7xl mx-auto w-full space-y-5 pb-10 flex-1">
        <div className="relative sm:p-5">
          <div className="relative space-y-4">
            {(sprint.goal || sprint.description) && (
              <div className="space-y-2 max-w-3xl">
                {sprint.goal && (
                  <p className="text-sm font-bold text-slate-800 leading-relaxed">{sprint.goal}</p>
                )}
                {sprint.description && (
                  <p className="text-sm text-slate-600 leading-relaxed">{sprint.description}</p>
                )}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/80 border border-emerald-100 text-emerald-800">
                <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                {new Date(sprint.start_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
              <span className="text-slate-300">→</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/80 border border-rose-100 text-rose-800">
                <Calendar className="h-3.5 w-3.5 text-rose-600" />
                {new Date(sprint.end_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/60 overflow-hidden">
          <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100 bg-slate-50/50">
            <div className="flex items-center gap-2 min-w-0">
              <div className="p-2 rounded-lg bg-brand-600 shadow-sm shrink-0">
                <TrendingUp className="h-4 w-4 text-white" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-black text-slate-900  tracking-tight">Sprint progress</h2>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-tighter truncate">
                  Tasks + bugs
                </p>
              </div>
            </div>
            <span className="text-2xl font-black text-brand-600 shrink-0 ml-2">{progress}%</span>
          </div>
          <div className="p-5">
            <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden mb-4">
              <div
                className="bg-brand-600 h-3 rounded-full transition-all duration-700"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
              <span>{(stats?.completed_items || stats?.completed_tasks || 0)} completed</span>
              <span>{(stats?.total_items || stats?.total_tasks || 0)} total</span>
            </div>
            <div className="flex items-center justify-center gap-3 text-[11px] font-bold text-slate-400 mt-3 pt-3 border-t border-slate-100">
              <span>{stats?.total_tasks || 0} tasks</span>
              <span className="text-slate-200">·</span>
              <span>{stats?.total_bugs || 0} bugs</span>
            </div>
          </div>
        </div>

      {/* Tabs */}
      <div>
        <nav className="flex border-b border-slate-200">
          <button
            onClick={() => setActiveTab('tasks')}
            className={`-mb-px py-2.5 px-4 text-sm font-medium flex items-center gap-2 border-b border-b-[2px] ${
              activeTab === 'tasks'
                ? 'border-brand-600 text-brand-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <ListTodo className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
            <span className="truncate">Tasks ({tasksTotal})</span>
          </button>
          <button
            onClick={() => setActiveTab('bugs')}
            className={`-mb-px py-2.5 px-4 text-sm font-medium flex items-center gap-2 border-b border-b-[2px] ${
              activeTab === 'bugs'
                ? 'border-brand-600 text-brand-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Bug className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
            <span className="truncate">Bugs ({bugsTotal})</span>
          </button>
          <button
            onClick={() => setActiveTab('stats')}
            className={`-mb-px py-2.5 px-4 text-sm font-medium flex items-center gap-2 border-b border-b-[2px] ${
              activeTab === 'stats'
                ? 'border-brand-600 text-brand-700'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <TrendingUp className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
            <span className="truncate">Stats</span>
          </button>
        </nav>

        {/* Tab Content */}
        <div className="p-4 sm:p-6">
          {activeTab === 'tasks' && (
            <div className="space-y-4">
              {tasks.length === 0 ? (
                <div className="text-center py-16">
                  <div className="inline-flex p-5 bg-slate-100 rounded-3xl mb-4">
                    <ListTodo className="h-16 w-16 text-slate-400" />
                  </div>
                  <h3 className="text-xl font-semibold text-slate-900 mb-2">No tasks in this sprint</h3>
                  <p className="text-slate-600">Tasks will appear here when they are assigned to this sprint.</p>
                </div>
              ) : (
                tasks.map((task) => {
                  const plannedEndDate = calculatePlannedEndDate(task.created_at, task.estimated_hours);
                  const isCompleted = ['completed', 'production'].includes(task.status);
                  const actualHours = isCompleted ? calculateActualHours(task.created_at, task.completed_at) : calculateActualHours(task.created_at, new Date());
                  const extraTime = isCompleted ? getExtraTime(task.estimated_hours, actualHours) : null;

                  return (
                    <div
                      key={task.id}
                      className="bg-white shadow-sm hover:shadow-md rounded-xl p-4 border border-slate-200/80 hover:border-slate-300 transition-all"
                    >
                      {/* Line 1: Title, Status, Priority */}
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <Link
                            to={`/tasks/${task.id}`}
                            state={{ 
                              from: `/sprints/${sprint.id}`,
                              fromLabel: `${sprint.name}`
                            }}
                            className="text-sm font-semibold text-slate-900 hover:text-brand-600 transition-colors truncate"
                          >
                            {task.title}
                          </Link>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold uppercase ${getTaskStatusColor(task.status)}`}>
                            {task.status.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold border ${getPriorityColor(task.priority)}`}>
                            {task.priority.toUpperCase()}
                          </span>
                          {task.assigned_user && (
                            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-brand-50 border border-brand-100 rounded-lg">
                              <Users className="h-4 w-4 text-brand-600" />
                              <span className="text-xs font-semibold text-brand-700">{task.assigned_user.name}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Line 2: Time Tracking - All Inline */}
                      <div className="flex items-center gap-2 text-xs flex-wrap">
                        <span className="text-blue-600 font-semibold">Started:</span>
                        <span className="text-slate-700">{formatDate(task.created_at)}</span>
                        <span className="text-slate-300">•</span>
                        <span className="text-orange-600 font-semibold">Planned:</span>
                        <span className="text-slate-700">{plannedEndDate ? formatDate(plannedEndDate) : 'N/A'} ({task.estimated_hours}h)</span>
                        {isCompleted && task.completed_at ? (
                          <>
                            <span className="text-slate-300">•</span>
                            <span className="text-green-600 font-semibold">Completed:</span>
                            <span className="text-slate-700">{formatDate(task.completed_at)} ({actualHours}h)</span>
                            <span className="text-slate-300">•</span>
                            {extraTime > 0 ? (
                              <span className="font-bold text-red-600">+{formatTimeDifference(extraTime)} over</span>
                            ) : extraTime < 0 ? (
                              <span className="font-bold text-green-600">{formatTimeDifference(Math.abs(extraTime))} under</span>
                            ) : (
                              <span className="font-bold text-blue-600">On time</span>
                            )}
                          </>
                        ) : (
                          <>
                            <span className="text-slate-300">•</span>
                            <span className="font-bold text-orange-600">
                              In Progress: {formatTimeDifference(actualHours)}
                              {task.estimated_hours && actualHours > task.estimated_hours && (
                                <span className="text-red-600"> (+{formatTimeDifference(actualHours - task.estimated_hours)} over)</span>
                              )}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              {tasksHasMore && (
                <div className="flex justify-center mt-4">
                  <button
                    onClick={loadMoreTasks}
                    disabled={tasksLoadingMore}
                    className="px-6 py-3 bg-white border border-slate-200 rounded-xl text-sm font-bold hover:bg-slate-50 shadow-sm disabled:opacity-60 inline-flex items-center gap-2"
                  >
                    {tasksLoadingMore ? (
                      <>
                        <span className="h-4 w-4 border-2 border-slate-300 border-t-transparent rounded-full animate-spin" />
                        Loading...
                      </>
                    ) : (
                      <>See more tasks</>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'bugs' && (
            <div className="space-y-4">
              {bugs.length === 0 ? (
                <div className="text-center py-16">
                  <div className="inline-flex p-5 bg-red-50 rounded-3xl mb-4">
                    <Bug className="h-16 w-16 text-red-400" />
                  </div>
                  <h3 className="text-xl font-semibold text-slate-900 mb-2">
                    No bugs in this sprint
                  </h3>
                  <p className="text-slate-600">
                    Bugs will appear here when they are added to this sprint.
                  </p>
                </div>
              ) : (
                bugs.map((bug) => {
                  // Calculate time taken or time in progress
                  const isCompleted = bug.bug_workflow_status === 'completed';
                  const endDate = isCompleted ? bug.completed_at : new Date();
                  const timeTaken = calculateActualHours(bug.bug_reported_date, endDate);
                  const daysInProgress = Math.floor(timeTaken / 24);
                  const hoursInProgress = timeTaken % 24;

                  return (
                    <div
                      key={bug.id}
                      className="bg-white shadow-sm hover:shadow-md rounded-xl p-4 border border-amber-100/80 hover:border-amber-200 transition-all"
                    >
                      {/* Line 1: Title, Status, Priority, Severity */}
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <h3 className="text-sm font-semibold text-slate-900 truncate">{bug.title}</h3>
                          <span className="text-xs font-bold text-slate-600 uppercase px-2 py-0.5 bg-white rounded border border-amber-300">
                            {bug.bug_workflow_status}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold text-red-700 bg-red-50 border border-red-200">
                            {bug.priority.toUpperCase()}
                          </span>
                          {/* <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold text-orange-700 bg-orange-50 border border-orange-200">
                            {bug.severity.toUpperCase()}
                          </span> */}
                          {bug.in_progress_by_name && (
                            <div className="inline-flex items-center gap-1 px-2 py-0.5 bg-brand-50 border border-brand-200 rounded">
                              <Users className="h-3 w-3 text-brand-600" />
                              <span className="text-xs font-medium text-brand-700">{bug.in_progress_by_name}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Line 2: Time Tracking - All Inline */}
                      <div className="flex items-center gap-2 text-xs flex-wrap">
                        <span className="text-red-600 font-semibold">Reported:</span>
                        <span className="text-slate-700">{formatDate(bug.bug_reported_date)}</span>
                        
                        {isCompleted ? (
                          <>
                            <span className="text-slate-300">•</span>
                            <span className="text-green-600 font-semibold">Completed:</span>
                            <span className="text-slate-700">{formatDate(bug.completed_at)}</span>
                            <span className="text-slate-300">•</span>
                            <span className="font-bold text-blue-600">
                              Took {daysInProgress > 0 ? `${daysInProgress}d ${hoursInProgress}h` : `${hoursInProgress}h`}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="text-slate-300">•</span>
                            <span className="font-bold text-orange-600">
                              In Progress({bug.status}): {daysInProgress > 0 ? `${daysInProgress}d ${hoursInProgress}h` : `${hoursInProgress}h`} (Not completed yet)
                            </span>
                          </>
                        )}
                        
                        {bug.reported_by_name && (
                          <>
                            <span className="text-slate-300">•</span>
                            <span className="text-purple-600 font-semibold">By:</span>
                            <span className="text-slate-700">{bug.reported_by_name}</span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              {bugsHasMore && (
                <div className="flex justify-center mt-4">
                  <button
                    onClick={loadMoreBugs}
                    disabled={bugsLoadingMore}
                    className="px-6 py-3 bg-white border border-slate-200 rounded-xl text-sm font-bold hover:bg-slate-50 shadow-sm disabled:opacity-60 inline-flex items-center gap-2"
                  >
                    {bugsLoadingMore ? (
                      <>
                        <span className="h-4 w-4 border-2 border-slate-300 border-t-transparent rounded-full animate-spin" />
                        Loading...
                      </>
                    ) : (
                      <>See more bugs</>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'stats' && stats && (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {/* Stats Cards */}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-3 bg-slate-100 rounded-xl">
                    <ListTodo className="h-6 w-6 text-slate-600" />
                  </div>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total</p>
                </div>
                <p className="text-2xl font-bold text-slate-900">{stats.total_tasks}</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-3 bg-emerald-100 rounded-xl">
                    <CheckCircle className="h-6 w-6 text-emerald-600" />
                  </div>
                  <p className="text-xs font-bold text-emerald-600 uppercase tracking-wider">Completed</p>
                </div>
                <p className="text-2xl font-bold text-emerald-700">{stats.completed_tasks}</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-3 bg-blue-100 rounded-xl">
                    <Clock className="h-6 w-6 text-blue-600" />
                  </div>
                  <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">In Progress</p>
                </div>
                <p className="text-2xl font-bold text-blue-700">{stats.in_progress_tasks}</p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-3 bg-purple-100 rounded-xl">
                    <Target className="h-6 w-6 text-purple-600" />
                  </div>
                  <p className="text-xs font-bold text-purple-600 uppercase tracking-wider">Testing</p>
                </div>
                <p className="text-2xl font-bold text-purple-700">{stats.testing_tasks}</p>
              </div>

              {/* Task Types Breakdown */}
              <div className="sm:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
                <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-brand-600" />
                  Task Types
                </h3>
                <div className="space-y-3">
                  {Object.entries(stats.task_types || {}).map(([type, count]) => (
                    <div key={type} className="flex items-center justify-between p-3 bg-white rounded-xl border border-slate-100">
                      <span className="text-sm font-bold text-slate-700 capitalize">
                        {type.replace('_', ' ')}
                      </span>
                      <span className="text-lg font-black text-slate-900">{count}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Status Breakdown */}
              <div className="sm:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
                <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                  <Zap className="h-5 w-5 text-brand-600" />
                  Status Breakdown
                </h3>
                <div className="space-y-3">
                  {Object.entries(stats.task_statuses || {}).map(([status, count]) => (
                    <div key={status} className="flex items-center justify-between p-3 bg-white rounded-xl border border-slate-100">
                      <span className={`inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold ${getTaskStatusColor(status)}`}>
                        {status.replace('_', ' ')}
                      </span>
                      <span className="text-lg font-black text-slate-900">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
};

export default SprintDetails;