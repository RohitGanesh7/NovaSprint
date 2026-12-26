import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { projectsAPI, tasksAPI, bugsAPI } from '../../services/api';
import {
  Briefcase,
  CheckCircle,
  Clock,
  AlertCircle,
  Activity,
  ListChecks,
  Bug,
  LayoutPanelLeft,
  TrendingUp,
  Zap,
  Wrench,
} from 'lucide-react';
import { formatRoleLabel } from '../../utils/roleDisplay';
import FeatureGuide from '../../components/features/FeatureGuide';

const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    totalProjects: 0,
    totalTasks: 0,
    completedTasks: 0,
    pendingTasks: 0,
    testingTasks: 0,
    bugTasks: 0,
  });
  const [recentTasks, setRecentTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchDashboardData = async () => {
    try {
      const isDeveloper = user?.role === 'developer';
      const isManagerRole = ['COMPANY_ADMIN', 'scrum_master', 'PROJECT_MANAGER', 'product_owner', 'tester'].includes(user?.role);

      const tasksCall = isDeveloper ? tasksAPI.getMyTasks() : (isManagerRole ? tasksAPI.getAll() : tasksAPI.getMyTasks());

      const [projectsResult, tasksResult, bugStatsResult] = await Promise.allSettled([
        projectsAPI.getAll(),
        tasksCall,
        bugsAPI.getDashboardStats(),
      ]);

      const projects = projectsResult.status === 'fulfilled' ? (projectsResult.value?.data || []) : [];

      const rawTasks = tasksResult.status === 'fulfilled' ? (tasksResult.value?.data ?? []) : [];
      let tasks;
      if (Array.isArray(rawTasks)) {
        tasks = rawTasks;
      } else if (Array.isArray(rawTasks.tasks)) {
        tasks = rawTasks.tasks;
      } else if (Array.isArray(rawTasks.items)) {
        tasks = rawTasks.items;
      } else if (Array.isArray(rawTasks.data)) {
        tasks = rawTasks.data;
      } else {
        tasks = [];
      }

      const bugStats = bugStatsResult.status === 'fulfilled' ? (bugStatsResult.value?.data || {}) : {};

      const getStatus = (t) =>
        typeof t.status === 'string' ? t.status : t.status?.value;

      const completedTasks = tasks.filter(
        (t) => ['completed', 'production'].includes(String(getStatus(t)).toLowerCase())
      ).length;

      const testingTasks = tasks.filter((t) => {
        const s = getStatus(t);
        return s === 'ready_for_testing' || s === 'testing';
      }).length;

      const pendingTasks = tasks.filter((t) => {
        const s = getStatus(t);
        return s === 'todo' || s === 'in_progress';
      }).length;

      // For developers, derive project count from their tasks if projects API returns 0
      let totalProjects = projects.length;
      if (isDeveloper && totalProjects === 0 && tasks.length > 0) {
        const uniqueProjectIds = new Set(tasks.map(t => t.project_id).filter(Boolean));
        totalProjects = uniqueProjectIds.size;
      }

      setStats({
        totalProjects,
        totalTasks: tasks.length,
        completedTasks,
        pendingTasks,
        testingTasks,
        bugTasks: bugStats.open_bugs || 0,
      });

      setRecentTasks(tasks.slice(0, 5));
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    const badges = {
      todo: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200/70',
      in_progress: 'bg-blue-50 text-blue-700 ring-1 ring-blue-100/70',
      ready_for_testing: 'bg-amber-50 text-amber-700 ring-1 ring-amber-100/70',
      testing: 'bg-orange-50 text-orange-700 ring-1 ring-orange-100/70',
      bug_reported: 'bg-rose-50 text-rose-700 ring-1 ring-rose-100/70',
      completed: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100/70',
    };
    return badges[status] || 'bg-slate-100 text-slate-700';
  };

  const formatStatus = (status) =>
    status
      ? status
          .split('_')
          .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
          .join(' ')
      : '';

  const completionPercent =
    stats.totalTasks > 0
      ? Math.round((stats.completedTasks / stats.totalTasks) * 100)
      : 0;

  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center h-96">
        <div className="relative">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-slate-200"></div>
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-t-brand-600 absolute top-0 left-0"></div>
        </div>
        <p className="mt-4 text-slate-600 font-medium">Loading dashboard...</p>
      </div>
    );
  }

  // 🆕 Determine bug card title and description based on role
  const getBugCardProps = () => {
    if (user?.role === 'developer') {
      return {
        title: 'Bugs to Fix',
        description: 'Assigned to you',
        icon: Wrench,
      };
    } else if (user?.role === 'tester') {
      return {
        title: 'Testing Queue (Bugs)',
        description: 'Bugs to test',
        icon: Bug,
      };
    } else {
      // Admin and others
      return {
        title: 'Bug Reports',
        description: 'Reported issues',
        icon: Bug,
      };
    }
  };

  const bugCardProps = getBugCardProps();

  return (
    <div className="space-y-5 pb-8 max-w-7xl mx-auto">
      {/* Enhanced Hero / heading */}
      <div className="relative">
        
        <div className="relative flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-slate-900">
                  Welcome back, {user?.name || 'there'} 👋
                </h1>
              </div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-tight">
                Live Performance & Activity Overview
              </p>
            </div>
          </div>
          <button
            onClick={fetchDashboardData}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-black uppercase text-slate-500 shadow-sm hover:shadow border border-slate-200 hover:border-slate-300 transition-all tracking-tight"
          >
            <LayoutPanelLeft className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      <FeatureGuide />

      {/* Enhanced Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          icon={Briefcase}
          title="Total Projects"
          value={stats.totalProjects}
          description="All active projects"
          color="red"
          gradient="bg-brand-600"
        />
        <StatCard
          icon={Clock}
          title="Pending Tasks"
          value={stats.pendingTasks}
          description="To do / In progress"
          color="amber"
          gradient="bg-amber-500"
        />
        <StatCard
          icon={AlertCircle}
          title="Testing Queue"
          value={stats.testingTasks}
          description="Awaiting QA"
          color="violet"
          gradient="bg-violet-500"
        />
        <StatCard
          icon={CheckCircle}
          title="Completed"
          value={stats.completedTasks}
          description="Done and dusted"
          color="emerald"
          gradient="bg-emerald-500"
        />
        {/* 🆕 Dynamic Bug Card based on role */}
        {user?.role === 'developer' || user?.role === 'tester' || user?.role === 'COMPANY_ADMIN' || user?.role === 'scrum_master' || user?.role === 'PROJECT_MANAGER' || user?.role === 'product_owner' ? (
          <StatCard
            icon={bugCardProps.icon}
            title={bugCardProps.title}
            value={stats.bugTasks}
            description={bugCardProps.description}
            color="rose"
            gradient="bg-rose-500"
          />
        ) : (
          <StatCard
            icon={ListChecks}
            title="Total Tasks"
            value={stats.totalTasks}
            description="Everything assigned"
            color="slate"
            gradient="bg-slate-500"
          />
        )}
      </div>

      {/* Enhanced Body grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Enhanced Recent tasks */}
        <div className="xl:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-200/60 overflow-hidden">
          <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100 bg-slate-50/50">
            <div className="flex items-center gap-3">
              <div className="p-1.5 bg-red-50 text-brand-600 rounded-lg">
                <TrendingUp className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Recent Tasks</h3>
                <p className="text-xs text-slate-500">
                  Your last {recentTasks?.length || 0} assigned tasks
                </p>
              </div>
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {recentTasks.length > 0 ? (
              recentTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50 transition-colors group"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 truncate flex items-center gap-2 mb-1">
                      {task.title}
                      {task.priority && (
                        <span
                          className={`inline-flex items-center rounded-lg px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
                            task.priority === 'high'
                              ? 'bg-rose-100 text-rose-700 ring-1 ring-rose-200'
                              : task.priority === 'medium'
                              ? 'bg-amber-100 text-amber-700 ring-1 ring-amber-200'
                              : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
                          }`}
                        >
                          {task.priority}
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500 flex items-center gap-2">
                      <span className="font-mono font-semibold text-slate-400">#{task.id}</span>
                      <span className="text-slate-300">•</span>
                      <span>{task.project?.title || 'Unassigned project'}</span>
                    </p>
                  </div>
                  <span
                    className={`shrink-0 px-4 py-2 rounded-xl text-[11px] font-bold ${getStatusBadge(
                      task.status
                    )}`}
                  >
                    {formatStatus(task.status)}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center py-16">
                <div className="inline-flex p-4 bg-slate-100 rounded-2xl mb-4">
                  <ListChecks className="h-12 w-12 text-slate-400" />
                </div>
                <p className="text-slate-600 font-medium mb-1">No tasks assigned yet</p>
                <p className="text-sm text-slate-500">New tasks will appear here</p>
              </div>
            )}
          </div>
        </div>

        {/* Enhanced Completion / overview */}
        <div className="space-y-5">
          <div className="relative rounded-lg border border-slate-200 p-5 text-slate-900">
            
            <div className="relative">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="h-4 w-4 text-slate-500" />
                <h3 className="text-xs font-bold  tracking-wide text-slate-900">Task Completion</h3>
              </div>
              <div className="flex items-baseline gap-2 mb-4">
                <p className="text-2xl font-bold">{completionPercent}%</p>
                <span className="text-xs font-medium opacity-80">of {stats.totalTasks} tasks</span>
              </div>
              <div className="mb-5 h-2 w-full rounded-full bg-slate-100 overflow-hidden shadow-inner">
                <div
                  className="h-full bg-brand-600 rounded-full transition-all duration-700 shadow-lg"
                  style={{ width: `${completionPercent}%` }}
                ></div>
              </div>
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 rounded">
                  <span className="w-2 h-2 bg-emerald-300 rounded-full"></span>
                  {stats.completedTasks} done
                </span>
                <span className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 rounded">
                  <span className="w-2 h-2 bg-amber-300 rounded-full"></span>
                  {stats.pendingTasks} pending
                </span>
                <span className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 rounded">
                  <span className="w-2 h-2 bg-violet-300 rounded-full"></span>
                  {stats.testingTasks} in QA
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200/60 p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
              <div className="w-1 h-4 bg-brand-600 rounded-full"></div>
              Status Breakdown
            </h3>
            <ul className="space-y-4 text-sm">
              <BreakdownItem
                label="To Do / In Progress"
                value={stats.pendingTasks}
                color="bg-amber-500"
              />
              <BreakdownItem
                label="Testing"
                value={stats.testingTasks}
                color="bg-violet-500"
              />
              <BreakdownItem
                label={bugCardProps.title}
                value={stats.bugTasks}
                color="bg-rose-500"
              />
              <BreakdownItem
                label="Completed"
                value={stats.completedTasks}
                color="bg-emerald-500"
              />
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ icon: Icon, title, value, description, color = 'slate', gradient }) => {
  const colorMap = {
    red: 'bg-red-50 text-brand-600 border-red-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100',
    violet: 'bg-violet-50 text-violet-600 border-violet-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    rose: 'bg-rose-50 text-rose-600 border-rose-100',
    slate: 'bg-slate-50 text-slate-600 border-slate-100',
  };

  return (
    <div className="relative overflow-hidden rounded-xl bg-white shadow-sm hover:shadow border border-slate-200 transition-all group">
      <div className="p-4 flex items-center gap-3">
        <div className={`shrink-0 inline-flex rounded-lg p-2.5 ${colorMap[color]} transition-transform`}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-0.5 truncate">
            {title}
          </p>
          <div className="flex items-baseline gap-2">
            <p className="text-2xl font-black text-slate-900">{value}</p>
            {description && (
              <p className="text-[11px] text-slate-400 font-medium truncate hidden sm:block">{description}</p>
            )}
          </div>
        </div>
      </div>
      <div className={`absolute bottom-0 left-0 right-0 h-0.5 ${gradient} opacity-50`}></div>
    </div>
  );
};

const BreakdownItem = ({ label, value, color }) => (
  <li className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/50 border border-transparent hover:border-slate-200 hover:bg-white transition-all group">
    <div className="flex items-center gap-2.5">
      <span className={`h-2.5 w-2.5 rounded-md ${color} transition-transform`}></span>
      <span className="text-xs text-slate-600 font-medium">{label}</span>
    </div>
    <span className="font-bold text-slate-900 text-sm">{value}</span>
  </li>
);

export default Dashboard;