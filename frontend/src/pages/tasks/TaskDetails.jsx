import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { tasksAPI, projectsAPI, authAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { normalizeTenantRole } from '../../utils/roleDisplay';
import { ArrowLeft, Edit2, MessageCircle } from 'lucide-react';
import Avatar from '../../components/tickets/Avatar';
import PriorityIcon from '../../components/tickets/PriorityIcon';
import SubTasks from '../../components/common/SubTasks';
import TaskComments from '../../components/tasks/TaskComments';
import TicketPanel from '../../components/tickets/TicketPanel';

const TaskDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const fromPath = location.state?.from || '/tasks';
  const fromLabel = location.state?.fromLabel || 'Tasks';

  const [task, setTask] = useState(null);
  const [project, setProject] = useState(null);
  const [assignedUser, setAssignedUser] = useState(null);
  const [laneUser, setLaneUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const editorRoles = new Set([
    'developer',
    'scrum_master',
    'PROJECT_MANAGER',
    'product_owner',
    'COMPANY_ADMIN',
    'tester',
  ]);
  const canEditTask = editorRoles.has(normalizeTenantRole(user?.role));

  // ========== TIME CALCULATION UTILITIES ==========
  const calculatePlannedEndDate = (createdAt, estimatedHours) => {
    if (!createdAt || !estimatedHours) return null;
    const startDate = new Date(createdAt);
    const endDate = new Date(startDate.getTime() + estimatedHours * 60 * 60 * 1000);
    return endDate;
  };

  const calculateActualHours = (createdAt, completedAt) => {
    if (!createdAt || !completedAt) return null;
    const start = new Date(createdAt);
    const end = new Date(completedAt);
    const diffMs = end - start;
    return Math.round(diffMs / (1000 * 60 * 60));
  };

  const formatTimeDifference = (hours) => {
    if (!hours && hours !== 0) return '';
    const days = Math.floor(hours / 24);
    const remainingHours = hours % 24;
    
    if (days > 0) {
      return `${days}d ${remainingHours}h`;
    }
    return `${remainingHours}h`;
  };

  const getExtraTime = (estimatedHours, actualHours) => {
    if (!estimatedHours || !actualHours) return null;
    return actualHours - estimatedHours;
  };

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
    setLoading(true);
    fetchTask();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const fetchTask = async () => {
    try {
      const res = await tasksAPI.getOne(id);
      setTask(res.data);

      if (res.data.project_id) {
        const projectRes = await projectsAPI.getOne(res.data.project_id);
        setProject(projectRes.data);
      }

      const usersRes = await authAPI.getUsers();
      const userList = usersRes.data || [];
      if (res.data.assigned_to) {
        const au = userList.find((u) => u.id === res.data.assigned_to);
        setAssignedUser(au || null);
      } else {
        setAssignedUser(null);
      }

      const laneUid = res.data.assigned_to || res.data.created_by;
      setLaneUser(laneUid ? userList.find((u) => u.id === laneUid) || null : null);
    } catch (err) {
      console.error('Error fetching task details:', err);
    } finally {
      setLoading(false);
    }
  };

  const getStatusStyle = (status) => {
    if (status === 'completed' || status === 'production') return 'bg-emerald-100 text-emerald-800';
    if (status === 'bug_reported' || status === 'testing_failed') return 'bg-red-100 text-red-800';
    if (status === 'todo') return 'bg-slate-200 text-slate-700';
    return 'bg-brand-100 text-brand-800';
  };

  if (loading) {
    return (
      <div className="flex flex-col min-h-full bg-white">
        <div className="flex flex-col items-center justify-center flex-1 gap-3">
          <div className="h-8 w-8 border-3 border-brand-600/30 border-t-brand-600 rounded-full animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Loading task…</p>
        </div>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="flex flex-col min-h-full bg-white">
        <div className="bg-white pb-4">
          <button
            type="button"
            onClick={() => navigate(fromPath)}
            className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-brand-600"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to {fromLabel}
          </button>
        </div>
        <div className="flex flex-col items-center justify-center flex-1 p-8 text-center">
          <div className="inline-flex p-4 bg-red-50 rounded-2xl mb-4 border border-red-100">
            <MessageCircle className="h-10 w-10 text-red-600" />
          </div>
          <p className="text-lg font-black text-slate-900">Task not found</p>
          <p className="text-sm text-slate-500 mt-2">It may have been removed or you don&apos;t have access.</p>
        </div>
      </div>
    );
  }

  // Calculate time tracking data
  const isCompleted = ['completed', 'production'].includes(task.status);
  const plannedEndDate = calculatePlannedEndDate(task.created_at, task.estimated_hours);
  const actualHours = isCompleted && task.completed_at 
    ? calculateActualHours(task.created_at, task.completed_at)
    : calculateActualHours(task.created_at, new Date());
  const extraTime = isCompleted && task.completed_at 
    ? getExtraTime(task.estimated_hours, actualHours) 
    : null;

  const row = 'grid grid-cols-[7rem_1fr] items-center gap-2 py-1.5 text-sm';
  const overBy = !isCompleted && task.estimated_hours && actualHours > task.estimated_hours ? actualHours - task.estimated_hours : null;

  const details = (
    <div className="rounded border border-slate-200">
      <h2 className="border-b border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-900">Details</h2>
      <dl className="px-4 py-2">
        <div className={row}>
          <dt className="text-slate-500">Assigned</dt>
          <dd className="flex items-center gap-2 min-w-0">
            <Avatar name={assignedUser?.name} />
            <span className="truncate">{assignedUser ? assignedUser.name : 'Unassigned'}</span>
          </dd>
        </div>
        <div className={row}>
          <dt className="text-slate-500">Type</dt>
          <dd className="capitalize">{(task.type || '').replace(/_/g, ' ')}</dd>
        </div>
        <div className={row}>
          <dt className="text-slate-500">Priority</dt>
          <dd className="flex items-center gap-1.5 capitalize"><PriorityIcon priority={task.priority} />{task.priority}</dd>
        </div>
        <div className={row}>
          <dt className="text-slate-500">Estimate</dt>
          <dd>{task.estimated_hours ? `${task.estimated_hours}h` : 'Not set'}</dd>
        </div>
        {project && (
          <div className={row}>
            <dt className="text-slate-500">Project</dt>
            <dd className="truncate">{project?.name || project?.title}</dd>
          </div>
        )}
        <div className={row}>
          <dt className="text-slate-500">Started</dt>
          <dd>{formatDate(task.created_at)}</dd>
        </div>
        <div className={row}>
          <dt className="text-slate-500">Planned end</dt>
          <dd>{plannedEndDate ? formatDate(plannedEndDate) : 'Not set'}</dd>
        </div>
        <div className={row}>
          <dt className="text-slate-500">{isCompleted && task.completed_at ? 'Completed' : 'Time so far'}</dt>
          <dd>{isCompleted && task.completed_at ? `${formatDate(task.completed_at)} (${actualHours}h)` : `${actualHours}h`}</dd>
        </div>
      </dl>
      {extraTime !== null && (
        <p className={`border-t border-slate-200 px-4 py-2 text-sm ${extraTime > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
          {extraTime > 0 ? `Took ${formatTimeDifference(extraTime)} over estimate`
            : extraTime < 0 ? `Completed ${formatTimeDifference(Math.abs(extraTime))} under estimate`
            : 'Completed on time'}
        </p>
      )}
      {overBy && (
        <p className="border-t border-slate-200 px-4 py-2 text-sm text-red-600">Over estimate by {formatTimeDifference(overBy)}</p>
      )}
    </div>
  );

  const description = (
    <>
      <section>
        <h2 className="mb-1 text-sm font-bold text-slate-900">Description</h2>
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
          {task.description || <span className="text-slate-400">No description</span>}
        </p>
      </section>
      <SubTasks
        parentTaskId={id}
        onUpdate={fetchTask}
        parentLaneRole={laneUser ? normalizeTenantRole(laneUser.role) : null}
      />
    </>
  );

  const comments = <TaskComments taskId={id} user={user} />;

  return (
    <div className="max-w-7xl mx-auto w-full pb-10">
      <div className="flex items-center gap-1.5 text-sm text-slate-500">
        <button type="button" onClick={() => navigate(fromPath)} className="hover:underline" title={`Back to ${fromLabel}`}>
          {fromLabel}
        </button>
        {project && (<><span>/</span><span>{project?.name || project?.title}</span></>)}
        <span>/</span>
        <span>{task.key || `#${task.id}`}</span>
      </div>
      <div className="mt-2 mb-5 flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">{task.title}</h1>
        <div className="flex items-center gap-2">
          <span className={`rounded px-2 py-1 text-xs font-bold uppercase ${getStatusStyle(task.status)}`}>
            {task.status.replace(/_/g, ' ')}
          </span>
          {canEditTask && (
            <Link to={`/tasks/${id}/edit`} className="inline-flex items-center gap-1.5 rounded bg-brand-600 hover:bg-brand-700 px-3 py-1.5 text-sm font-medium text-white">
              <Edit2 className="h-3.5 w-3.5" />
              Edit
            </Link>
          )}
        </div>
      </div>

      {task.key ? (
        <TicketPanel key={task.key} ticketKey={task.key} onAssigned={fetchTask} details={details} after={comments}>
          {description}
        </TicketPanel>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0 space-y-6">{description}{comments}</div>
          <aside>{details}</aside>
        </div>
      )}
    </div>
  );
};

export default TaskDetails;
