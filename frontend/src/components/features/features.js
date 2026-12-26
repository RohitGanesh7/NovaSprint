import { BarChart3, Bot, Briefcase, Bug, CalendarDays, CheckSquare, GanttChartSquare, Kanban, Layers, MessageSquare, Sparkles, Users } from 'lucide-react';

// needs: the name of a plan feature (see backend/services/billing.py); no needs means every plan.
export const FEATURES = [
  { icon: Briefcase, title: 'Projects', text: 'Set up a project and choose who works on it.', to: '/projects' },
  { icon: Layers, title: 'Backlog and stories', text: 'Collect epics, features and user stories.', to: '/user-stories' },
  { icon: Kanban, title: 'Sprint boards', text: 'Plan a sprint and drag cards as work moves.', to: '/sprints' },
  { icon: GanttChartSquare, title: 'Timeline', text: 'See sprints and tickets laid out over the weeks.', to: '/timeline' },
  { icon: CalendarDays, title: 'Calendar', text: 'See what is due each day of the month.', to: '/calendar' },
  { icon: CheckSquare, title: 'Tickets', text: 'Assign, label, link and comment on tasks.', to: '/tasks' },
  { icon: Bug, title: 'Bug tracking', text: 'Report bugs with screenshots and follow the fix.', to: '/bugs' },
  { icon: BarChart3, title: 'Reports', text: 'See bug numbers. Download them on Basic and up.', to: '/reports' },
  { icon: MessageSquare, title: 'Team chat', text: 'Channels, direct messages and ticket previews.', to: '/chat', needs: 'chat', plan: 'Basic' },
  { icon: Users, title: 'Client access', text: 'Let clients follow their own projects.', to: '/users', needs: 'clients', plan: 'Basic' },
  { icon: Sparkles, title: 'AI ticket sorting', text: 'Open a ticket to get suggested labels and links.', to: '/tasks', needs: 'ai', plan: 'Premium' },
  { icon: Bot, title: 'AI coding agent', text: 'It drafts a pull request for your team to review.', to: '/repositories', adminOnly: true, needs: 'ai', plan: 'Premium' },
];
