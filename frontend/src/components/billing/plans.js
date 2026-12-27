// What each plan includes. The server enforces the same in backend/services/billing.py.
export const planList = ({ free_users: users = 10, free_projects: projects = 2, price_inr: basic, premium_price_inr: premium } = {}) => [
  {
    id: 'free', name: 'Free', price: 0, line: 'For small teams getting started',
    features: [`Up to ${users} users`, `${projects} projects`, 'Boards, sprints and backlog', 'Timeline and calendar', 'Tickets and bug tracking', 'Import from Jira or Excel'],
  },
  {
    id: 'basic', name: 'Basic', price: basic, line: 'For growing teams',
    features: ['Everything in Free', 'As many users and projects as you need', 'Team chat', 'Client access', 'Bug report downloads'],
  },
  {
    id: 'premium', name: 'Premium', price: premium, line: 'With AI doing the first pass',
    features: ['Everything in Basic', 'AI labels and related tickets', 'AI Fix: draft pull requests checked by your tests', 'AI reading of requirement documents', 'Use your own AI key if you like'],
  },
];

export const priceText = (price) => (price === 0 ? '₹0' : price ? `₹${price}` : 'Contact us');
