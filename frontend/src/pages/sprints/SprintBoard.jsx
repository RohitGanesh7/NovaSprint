import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { sprintsAPI, tasksAPI, ticketsAPI } from '../../services/api';
import toast from 'react-hot-toast';
import { AlertCircle, CheckCircle, PlayCircle, ListTodo, Eye, Lock, AlertTriangle, Zap, Bug, Filter, Trash2, Rocket, Loader2, Check } from 'lucide-react';
import BugDetailsModal from '../bugs/Bugdetailsmodal';
import Avatar from '../../components/tickets/Avatar';
import CardAgent from '../../components/tickets/CardAgent';
import PriorityIcon from '../../components/tickets/PriorityIcon';
const PAGE_SIZE = 10;

const SprintBoard = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const [sprint, setSprint] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [draggedTask, setDraggedTask] = useState(null);
  const [showTip, setShowTip] = useState(true);
  const [deletingItem, setDeletingItem] = useState(null);

  const [taskSkip, setTaskSkip] = useState(0);
  const [bugSkip, setBugSkip] = useState(0);
  const [taskTotal, setTaskTotal] = useState(0);
  const [bugTotal, setBugTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedBug, setSelectedBug] = useState(null);
  const [agents, setAgents] = useState({});
  const [canRunAgent, setCanRunAgent] = useState(false);
  const [startingAgent, setStartingAgent] = useState(null);
  const [movingTaskId, setMovingTaskId] = useState(null);
  const [movingToStatus, setMovingToStatus] = useState(null);
  
  // Filters
  const [filters, setFilters] = useState({
    assignedUser: '',
    status: '',
    label: ''
  });
  
  // Dynamic columns based on role
  const getColumns = () => {
    const baseColumns = [
      { id: 'todo', title: 'To Do', icon: ListTodo, color: 'bg-slate-500' },
      { id: 'in_progress', title: 'In Progress', icon: PlayCircle, color: 'bg-blue-500' },
    ];

    const deploymentCol = { id: 'deployment', title: 'Deployment', icon: Zap, color: 'bg-violet-500' };
    const testingFailedCol = { id: 'testing_failed', title: 'Testing Failed', icon: AlertTriangle, color: 'bg-red-500' };
    const productionCol = { id: 'production', title: 'Production', icon: Rocket, color: 'bg-green-500' };
    
    // Developer view
    if (user?.role === 'developer') {
      return [
        ...baseColumns,
        testingFailedCol,
        deploymentCol,
        { id: 'ready_for_testing', title: 'Ready for Testing', icon: AlertCircle, color: 'bg-amber-500' },
        { id: 'testing', title: 'Testing', icon: Eye, color: 'bg-purple-500' },
        { id: 'completed', title: 'Completed', icon: CheckCircle, color: 'bg-emerald-500' },
        productionCol
      ];
    }
    
    // Tester/Admin view
    return [
      ...baseColumns,
      testingFailedCol,
      deploymentCol,
      { id: 'ready_for_testing', title: 'Ready for Testing', icon: AlertCircle, color: 'bg-amber-500' },
      { id: 'testing', title: 'Testing', icon: Eye, color: 'bg-purple-500' },
      { id: 'completed', title: 'Completed', icon: CheckCircle, color: 'bg-emerald-500' },
      productionCol
    ];
  };

  const columns = getColumns();

  useEffect(() => {
    fetchSprintData();
  }, [id]);

  const handleBugClick = (bug) => {
    setSelectedBug(bug);
  };
  
  // Auto-hide tip
  useEffect(() => {
    if (sprint && sprint.status === 'active') {
      const interval = setInterval(() => {
        setShowTip(prev => !prev);
      }, 5000);
      
      return () => clearInterval(interval);
    }
  }, [sprint]);

  const canDragDrop = () => {
    if (user?.role === 'COMPANY_ADMIN' || user?.role === 'scrum_master' || user?.role === 'PROJECT_MANAGER') return true;
    if ((user?.role === 'developer' || user?.role === 'tester') && sprint?.status === 'active') return true;
    return false;
  };

  const isSprintLocked = () => {
    return sprint?.status !== 'active';
  };

  const canDeleteItems = () => {
    return (
      user?.role === 'COMPANY_ADMIN' ||
      user?.role === 'scrum_master' ||
      user?.role === 'PROJECT_MANAGER'
    );
  };

  const handleDragStart = (e, task) => {
    if (!canDragDrop()) {
      e.preventDefault();
      return;
    }
    setDraggedTask(task);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e) => {
    if (!canDragDrop()) {
      e.dataTransfer.dropEffect = 'none';
      return;
    }
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  // quiet: refresh in place, keeping as many cards as are already loaded
  const fetchSprintData = async ({ quiet = false } = {}) => {
    try {
      if (!quiet) setLoading(true);
      const taskLimit = quiet ? Math.max(PAGE_SIZE, taskSkip) : PAGE_SIZE;
      const bugLimit = quiet ? Math.max(PAGE_SIZE, bugSkip) : PAGE_SIZE;

      const [sprintRes, tasksRes, bugsRes] = await Promise.all([
        sprintsAPI.getOne(id),
        sprintsAPI.getTasks(id, { skip: 0, limit: taskLimit }),
        sprintsAPI.getBugs(id, { skip: 0, limit: bugLimit }),
      ]);
      setSprint(sprintRes.data);
      sprintsAPI.getAgents(id).then((res) => setAgents(res.data)).catch(() => {});
      sprintsAPI.getAgentReady(id).then((res) => setCanRunAgent(res.data.can_run)).catch(() => {});
      const taskPayload = tasksRes.data || {};
      const bugPayload = bugsRes.data || {};

      const rawTasks = taskPayload.tasks || [];
      const rawBugs = bugPayload.bugs || [];
      
      const totalTasks = taskPayload.count ?? rawTasks.length;
      const totalBugs = bugPayload.count ?? rawBugs.length;

      setTaskTotal(totalTasks);
      setBugTotal(totalBugs);
      setTaskSkip(rawTasks.length);
      setBugSkip(rawBugs.length);
      setHasMore(
        rawTasks.length < totalTasks || rawBugs.length < totalBugs
      );

      // 🆕 Map tasks with team_testers
      const tasksWithUniqueId = rawTasks.map(task => ({ 
        ...task,
        unique_id: `task-${task.id}`,
        item_type: 'task',
        original_id: task.id,
        assigned_to_name: task.assigned_user?.name || null,
        team_testers: task.team_testers || [],  // 🆕 ADD TEAM TESTERS
      }));
      
      // 🆕 Map bugs with team_testers
      const bugsWithUniqueId = rawBugs
        .filter(bug => bug.sprint_id)
        .map(bug => {
          const assignedName = bug.in_progress_by_name || null;

          return {
            ...bug,
            unique_id: `bug-${bug.id}`,
            item_type: 'bug',
            original_id: bug.id,
            type: 'bug',
            status: bug.status,
            bug_workflow_status: bug.bug_workflow_status,
            assigned_to_name: assignedName,
            reported_by_name: bug.reported_by_name || null,
            story_points: null,
            estimated_hours: null,
            priority: bug.priority || 'medium',
            title: bug.title,
            description: bug.description || '',
            team_testers: bug.team_testers || [],  // 🆕 ADD TEAM TESTERS
          };
        });
      
      setTasks([...tasksWithUniqueId, ...bugsWithUniqueId]);
    } catch (error) {
      console.error('Error fetching sprint data:', error);
      if (!quiet) toast.error('Failed to load sprint data');
    } finally {
      setLoading(false);
    }
  };

  // Live board: check every few seconds and reload only when something changed.
  const refreshRef = useRef(null);
  refreshRef.current = () => fetchSprintData({ quiet: true });
  const busyRef = useRef(false);
  busyRef.current = Boolean(draggedTask || movingTaskId || loadingMore || loading);

  useEffect(() => {
    let version = null;
    let stopped = false;
    let timer;
    const check = async () => {
      if (!document.hidden) {
        try {
          // The first reading is taken as the board loads, so no change slips past.
          const res = await sprintsAPI.getVersion(id);
          if (!stopped && version === null) {
            version = res.data.version;
          } else if (!stopped && res.data.version !== version && !busyRef.current) {
            await refreshRef.current();
            version = res.data.version;
          }
        } catch (error) {
          // Offline or signed out: try again on the next tick.
        }
      }
      if (!stopped) timer = setTimeout(check, 4000);
    };
    check();
    return () => { stopped = true; clearTimeout(timer); };
  }, [id]);

  const changeAgent = async (key, request, fallback) => {
    setStartingAgent(key);
    try {
      const res = await request(key);
      setAgents((previous) => ({ ...previous, [key]: res.data.agent }));
    } catch (error) {
      toast.error(error.response?.data?.detail || fallback);
    } finally {
      setStartingAgent(null);
    }
  };

  const loadMore = async () => {
    try {
      setLoadingMore(true);

      const [tasksRes, bugsRes] = await Promise.all([
        taskSkip < taskTotal
          ? sprintsAPI.getTasks(id, { skip: taskSkip, limit: PAGE_SIZE })
          : Promise.resolve({ data: { tasks: [], count: taskTotal } }),
        bugSkip < bugTotal
          ? sprintsAPI.getBugs(id, { skip: bugSkip, limit: PAGE_SIZE })
          : Promise.resolve({ data: { bugs: [], count: bugTotal } }),
      ]);

      const taskPayload = tasksRes.data || {};
      const bugPayload = bugsRes.data || {};

      const newTasksRaw = taskPayload.tasks || [];
      const newBugsRaw = bugPayload.bugs || [];

      const newTasks = newTasksRaw.map(task => ({
        ...task,
        unique_id: `task-${task.id}`,
        item_type: 'task',
        original_id: task.id,
        assigned_to_name: task.assigned_user?.name || null,
        team_testers: task.team_testers || [],  // 🆕 ADD TEAM TESTERS
      }));

      const newBugs = newBugsRaw
        .filter(bug => bug.sprint_id)
        .map(bug => ({
          ...bug,
          unique_id: `bug-${bug.id}`,
          item_type: 'bug',
          original_id: bug.id,
          type: 'bug',
          status: bug.status,
          bug_workflow_status: bug.bug_workflow_status,
          assigned_to_name: bug.in_progress_by_name || null,
          story_points: null,
          estimated_hours: null,
          priority: bug.priority || 'medium',
          title: bug.title,
          description: bug.description || '',
          team_testers: bug.team_testers || [],  // 🆕 ADD TEAM TESTERS
        }));

      setTasks(prev => [...prev, ...newTasks, ...newBugs]);

      const newTaskSkip = taskSkip + newTasksRaw.length;
      const newBugSkip = bugSkip + newBugsRaw.length;

      setTaskSkip(newTaskSkip);
      setBugSkip(newBugSkip);

      setHasMore(
        newTaskSkip < taskTotal || newBugSkip < bugTotal
      );
    } catch (err) {
      console.error('Error loading more board items:', err);
      toast.error('Failed to load more items');
    } finally {
      setLoadingMore(false);
    }
  };

  const handleDrop = async (e, newStatus) => {
    e.preventDefault();
    
    if (!canDragDrop()) {
      toast.error('Sprint must be active to move tasks');
      setDraggedTask(null);
      return;
    }
    
    if (!draggedTask || draggedTask.status === newStatus) {
      setDraggedTask(null);
      return;
    }

    if (user?.role === 'developer' && newStatus === 'testing') {
      toast.error('Only testers and admins can move tasks to Testing');
      setDraggedTask(null);
      return;
    }

    if (user?.role === 'developer' && newStatus === 'testing_failed') {
      toast.error('Only testers and admins can move tasks to Testing Failed');
      setDraggedTask(null);
      return;
    }

    if (user?.role === 'developer' && newStatus === 'production') {
      toast.error('Only testers and admins can move tasks to Production');
      setDraggedTask(null);
      return;
    }

    if (user?.role === 'developer' && newStatus === 'completed') {
      toast.error('Only testers and admins can move tasks to Completed');
      setDraggedTask(null);
      return;
    }

    const TESTER_ALLOWED_STATUSES = ['testing', 'testing_failed', 'completed', 'production'];
    if (user?.role === 'tester' && !TESTER_ALLOWED_STATUSES.includes(newStatus)) {
      toast.error('Testers can only move items to Testing, Testing Failed, Completed, or Production');
      setDraggedTask(null);
      return;
    }
    
    if (newStatus === 'testing_failed' && user?.role !== 'tester' && user?.role !== 'COMPANY_ADMIN') {
      toast.error('Only testers can move tasks to Testing Failed');
      setDraggedTask(null);
      return;
    }
    
    if (newStatus === 'production' && user?.role !== 'tester' && user?.role !== 'COMPANY_ADMIN' && user?.role !== 'scrum_master' && user?.role !== 'PROJECT_MANAGER') {
      toast.error('Only testers, admins, scrum masters, or project managers can move items to Production');
      setDraggedTask(null);
      return;
    }
    
    try {
      const isBug = draggedTask.item_type === 'bug';
      const actualId = draggedTask.original_id || draggedTask.id;
      setMovingTaskId(draggedTask.unique_id);
      setMovingToStatus(newStatus);
      
      if (isBug) {
        await sprintsAPI.updateBugInSprint(id, actualId, { status: newStatus });
      } else {
        await tasksAPI.update(actualId, { status: newStatus });
      }
      
      setTasks(prevTasks =>
        prevTasks.map(task =>
          task.unique_id === draggedTask.unique_id
            ? { ...task, status: newStatus } 
            : task
        )
      );
      
      const itemType = isBug ? 'Bug' : 'Task';
      toast.success(`${itemType} moved to ${newStatus.replace(/_/g, ' ')}`);
    } catch (error) {
      console.error('Error updating status:', error);
      const errorMsg = error.response?.data?.detail || 'Failed to update status';
      toast.error(errorMsg);
    } finally {
      setDraggedTask(null);
      setMovingTaskId(null);
      setMovingToStatus(null);
    }
  };

  const [confirmDelete, setConfirmDelete] = useState(null);

  const handleDeleteItem = (item) => {
    setConfirmDelete(item);
  };

  const confirmRemove = async () => {
    const item = confirmDelete;
    const itemType = item.item_type === 'bug' ? 'Bug' : 'Task';
    const actualId = item.original_id || item.id;

    try {
      if (item.item_type === 'bug') {
        await sprintsAPI.removeBug(id, actualId);
      } else {
        await sprintsAPI.removeTask(id, actualId);
      }

      setTasks(prev => prev.filter(t => t.unique_id !== item.unique_id));

      toast.success(`${itemType} removed successfully`);
    } catch (err) {
      toast.error("Failed to remove item.");
    } finally {
      setConfirmDelete(null);
    }
  };

  const getTasksByStatus = (status) => {
    let filtered = tasks.filter(task => task.status === status);
    
    if (filters.assignedUser) {
      filtered = filtered.filter(task => 
        task.assigned_to_name?.toLowerCase().includes(filters.assignedUser.toLowerCase())
      );
    }

    if (filters.status) {
      filtered = filtered.filter(task => task.status === filters.status);
    }

    if (filters.label) {
      filtered = filtered.filter(task => task.labels?.includes(filters.label));
    }
    
    return filtered;
  };

  const getUniqueUsers = () => {
    const users = new Set();
    
    tasks.forEach(task => {
      if (task.assigned_to_name) {
        users.add(task.assigned_to_name);
      }
      
      if (task.item_type === 'bug' && task.reported_by_name) {
        users.add(task.reported_by_name);
      }
    });
    
    return Array.from(users).sort();
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const clearFilters = () => {
    setFilters({ assignedUser: '', status: '', label: '' });
  };

  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center py-16 gap-3">
        <div className="h-8 w-8 border-2 border-brand-600/30 border-t-brand-600 rounded-full animate-spin" />
        <p className="text-sm text-slate-500 font-medium">Loading sprint board…</p>
      </div>
    );
  };

  if (!sprint) {
    return (
      <div className="text-center py-12">
        <AlertCircle className="mx-auto h-12 w-12 text-slate-400" />
        <h3 className="mt-2 text-sm font-medium text-slate-900">Sprint not found</h3>
        <div className="mt-6">
          <Link to="/sprints" className="text-brand-600 hover:text-brand-700 font-semibold">
            ← Back to Sprints
          </Link>
        </div>
      </div>
    );
  }

  const isDragEnabled = canDragDrop();
  const sprintLocked = isSprintLocked();
  const bugCount = tasks.filter((item) => item.item_type === 'bug').length;
  const points = tasks.reduce((sum, item) => sum + (item.story_points || 0), 0);
  const filtered = filters.assignedUser || filters.status || filters.label;
  const scrollStyles = '[scrollbar-width:thin]';
  const select = 'h-8 rounded border border-slate-200 bg-white px-2 text-sm text-slate-700 hover:bg-slate-50';

  return (
    <div className="flex flex-col gap-3 w-full">
      {confirmDelete && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-sm">
            <p className="font-bold mb-4">Remove "{confirmDelete.title}" from sprint?</p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setConfirmDelete(null)} className="px-3 py-1.5 rounded text-sm hover:bg-slate-100">Cancel</button>
              <button onClick={confirmRemove} className="px-3 py-1.5 rounded text-sm bg-red-600 hover:bg-red-700 text-white">Yes, Remove</button>
            </div>
          </div>
        </div>
      )}

      {selectedBug && <BugDetailsModal bug={selectedBug} onClose={() => setSelectedBug(null)} />}

      <header>
        <div className="flex items-center gap-1.5 text-sm text-slate-500">
          <Link to="/sprints" className="hover:underline">Sprints</Link>
          <span>/</span>
          <Link to={`/sprints/${id}`} className="hover:underline" title="Back to Details">{sprint.name}</Link>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-slate-900">{sprint.name} board</h1>
          <span className={`rounded px-1.5 py-0.5 text-[11px] font-bold uppercase ${sprint.status === 'active' ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-600'}`}>
            {sprint.status}
          </span>
          {sprintLocked && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700">
              <Lock className="h-3.5 w-3.5" /> Board locked
            </span>
          )}
        </div>
        <p className="mt-0.5 text-sm text-slate-500">
          {new Date(sprint.start_date).toLocaleDateString()} to {new Date(sprint.end_date).toLocaleDateString()}
          {' · '}{tasks.length - bugCount} tasks, {bugCount} bugs, {points} story points
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <select name="assignedUser" aria-label="Filter by person" value={filters.assignedUser} onChange={handleFilterChange} className={select}>
          <option value="">All Users</option>
          {getUniqueUsers().map((userName) => <option key={userName} value={userName}>{userName}</option>)}
        </select>
        <select name="label" aria-label="Filter by label" value={filters.label} onChange={handleFilterChange} className={select}>
          <option value="">All Labels</option>
          {[...new Set(tasks.flatMap((task) => task.labels || []))].sort().map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
        <select name="status" aria-label="Filter by status" value={filters.status} onChange={handleFilterChange} className={select}>
          <option value="">All Statuses</option>
          {columns.map((col) => <option key={col.id} value={col.id}>{col.title}</option>)}
        </select>
        {filtered && (
          <button onClick={clearFilters} className="h-8 px-2 rounded text-sm text-slate-600 hover:bg-slate-100">Clear filters</button>
        )}
      </div>

      <div className={`overflow-x-auto pb-2 ${scrollStyles}`}>
        <div className="flex gap-3 items-stretch" style={{ width: 'max-content', minWidth: '100%' }}>
          {columns
            .filter((column) => !filters.status || column.id === filters.status)
            .map((column) => {
              const columnTasks = getTasksByStatus(column.id);

              // Hide testing_failed column for developers if empty
              if (column.id === 'testing_failed' && user?.role === 'developer' && columnTasks.length === 0) return null;
              const isMovingTargetColumn = movingToStatus === column.id;
              const columnPoints = columnTasks.reduce((sum, item) => sum + (item.story_points || 0), 0);

              return (
                <div
                  key={column.id}
                  className={`flex w-64 shrink-0 flex-col rounded-lg bg-slate-100 ${isMovingTargetColumn ? 'ring-2 ring-brand-300' : ''}`}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, column.id)}
                >
                  <div className="flex items-center gap-2 px-3 py-2.5">
                    <h3 className="text-xs font-bold uppercase text-slate-600 truncate">{column.title}</h3>
                    <span className="rounded-full bg-slate-200 px-2 text-xs font-bold text-slate-700">{columnTasks.length}</span>
                    {isMovingTargetColumn && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-500" />}
                    {columnPoints > 0 && <span className="ml-auto text-xs text-slate-500">{columnPoints} SP</span>}
                  </div>

                  <div className={`min-h-[20rem] max-h-[calc(100vh-18rem)] flex-1 space-y-1.5 overflow-y-auto px-1.5 pb-2 ${scrollStyles}`}>
                    {columnTasks.map((task) => (
                      <div
                        key={task.unique_id}
                        draggable={isDragEnabled}
                        onDragStart={(e) => handleDragStart(e, task)}
                        className={`group rounded bg-white p-3 shadow-sm hover:bg-slate-50 ${isDragEnabled ? 'cursor-grab' : 'cursor-default'} ${
                          deletingItem === task.unique_id || movingTaskId === task.unique_id ? 'opacity-50 pointer-events-none' : ''
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {task.item_type === 'bug' ? (
                            <button type="button" onClick={() => handleBugClick(task)} className="flex-1 text-left text-sm text-slate-900 leading-snug line-clamp-3 hover:underline">
                              {task.title}
                            </button>
                          ) : (
                            <Link
                              to={`/tasks/${task.original_id}`}
                              state={{ from: `/sprints/${id}/board`, fromLabel: `${sprint.name} Board` }}
                              className="flex-1 text-sm text-slate-900 leading-snug line-clamp-3 hover:underline"
                            >
                              {task.title}
                            </Link>
                          )}
                          {canDeleteItems() && (
                            <button
                              onClick={() => handleDeleteItem(task)}
                              disabled={deletingItem === task.unique_id}
                              className="rounded p-1 text-slate-400 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-slate-200 hover:text-red-600"
                              title={`Remove ${task.item_type === 'bug' ? 'bug' : 'task'} from sprint`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>

                        {task.labels?.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {task.labels.map((name) => (
                              <span key={name} className="rounded border border-slate-200 bg-slate-50 px-1.5 text-[11px] font-bold uppercase text-slate-600">{name}</span>
                            ))}
                          </div>
                        )}

                        {task.item_type === 'task' && task.team_testers?.length > 0 && (
                          <p className="mt-2 truncate text-xs text-slate-500">
                            Tester{task.team_testers.length > 1 ? 's' : ''}: {task.team_testers.map((t) => t.name).join(', ')}
                          </p>
                        )}
                        {task.item_type === 'bug' && task.reported_by_name && (
                          <p className="mt-2 truncate text-xs text-slate-500">Tester: {task.reported_by_name}</p>
                        )}

                        <div className="mt-3 flex items-center gap-2">
                          {task.item_type === 'bug' ? (
                            <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-red-500" title="Bug"><Bug className="h-3 w-3 text-white" /></span>
                          ) : (
                            <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-blue-500" title={task.type || 'Task'}><Check className="h-3 w-3 text-white" /></span>
                          )}
                          <span className="text-xs font-medium text-slate-500">{task.key || `#${task.original_id}`}</span>
                          <div className="ml-auto flex items-center gap-1.5">
                            {task.estimated_hours ? <span className="text-xs text-slate-500">{task.estimated_hours}h</span> : null}
                            <PriorityIcon priority={task.priority} />
                            {task.story_points ? (
                              <span className="rounded-full bg-slate-200 px-1.5 text-xs font-bold text-slate-700" title="Story points">{task.story_points}</span>
                            ) : null}
                            <Avatar name={task.assigned_to_name} />
                          </div>
                        </div>
                        {task.key && (
                          <CardAgent ticketKey={task.key} agent={agents[task.key]} canRun={canRunAgent} busy={startingAgent === task.key}
                            onStart={() => changeAgent(task.key, ticketsAPI.startAgent, 'AI Fix could not start')}
                            onStop={() => changeAgent(task.key, ticketsAPI.stopAgent, 'AI Fix could not be stopped')} />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      {hasMore && (
        <div className="flex justify-center">
          <button onClick={loadMore} disabled={loadingMore} className="rounded bg-slate-100 hover:bg-slate-200 px-3 py-1.5 text-sm font-medium disabled:opacity-60">
            {loadingMore ? 'Loading...' : 'See more items'}
          </button>
        </div>
      )}
    </div>
  );
};

export default SprintBoard;
