// ✅ src/App.jsx
import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import ProtectedRoute from "./components/common/ProtectedRoute";
import { Toaster } from 'react-hot-toast';

// Auth Pages
import Login from "./pages/auth/Login";
import ResetPassword from "./pages/auth/ResetPassword";

// Dashboard Pages
import Dashboard from "./pages/dashboard/Dashboard";
import ClientDashboard from "./pages/dashboard/ClientDashboard";
import DevBugs from "./pages/dashboard/DevBugs";

// Task Pages
import TasksList from "./pages/tasks/TasksList";
import TaskCreate from "./pages/tasks/TaskCreate";
import TaskEdit from "./pages/tasks/TaskEdit";
import TaskDetails from "./pages/tasks/TaskDetails";

// Project Pages
import Projects from "./pages/projects/Projects";
import ProjectForm from "./pages/projects/ProjectForm";
import ProfilePage from "./pages/projects/ProfilePage";

// Epic & Feature Pages
import Epics from "./pages/epics/Epics";
import Features from "./pages/Features";
import Backlog from "./pages/Backlog";
import UserStories from "./pages/user/UserStories";

// Sprint Pages
import Sprints from "./pages/sprints/Sprints";
import SprintForm from "./pages/sprints/SprintForm";
import SprintDetail from "./pages/sprints/SprintDetail";
import SprintBoard from "./pages/sprints/SprintBoard";
import SprintBurndown from "./pages/sprints/SprintBurndown";
import SprintPlanning from "./pages/sprints/SprintPlanning";

// Bug Pages
import BugsList from "./pages/bugs/BugsList";
import TesterBugs from "./pages/bugs/TesterBugs";
import TicketPage from "./pages/tickets/TicketPage";
import Repositories from "./pages/repositories/Repositories";
import AISettings from "./pages/super-admin/AISettings";

// Feedback Pages
// import ClientFeedback from "./pages/feedback/ClientFeedback";
// import ClientFeedbacks from "./pages/feedback/ClientFeedbacks";

// Other Pages
import Reports from "./pages/reports/Reports";
import Users from "./pages/user/Users";
import AdminGuide from "./pages/admin/AdminGuide";
import SuperAdminDashboard from "./pages/super-admin/SuperAdminDashboard";
import CreateCompany from "./pages/super-admin/CreateCompany";
import Organizations from "./pages/super-admin/Organizations";
import Chat from './pages/chat/Chat';
import Home from './pages/home/Home';
import Signup from './pages/billing/Signup';
import ConfirmSignup from './pages/billing/ConfirmSignup';
import Billing from './pages/billing/Billing';
import CompanyAI from "./pages/settings/CompanyAI";
import Timeline from "./pages/planning/Timeline";
import Calendar from "./pages/planning/Calendar";
import ImportTickets from "./pages/import/ImportTickets";
import UpgradeGate from './components/billing/UpgradeGate';
import BillingSettings from './pages/super-admin/BillingSettings';

function App() {
  return (
    <Router>
      <AuthProvider>
        {/* <ThemeProvider> */}
          <Toaster position="top-right" />

          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Navigate to="/signup" replace />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/confirm-signup" element={<ConfirmSignup />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            {/* Protected */}
            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  {/* <Layout> */}
                    <Routes>
                      <Route path="/chat" element={<UpgradeGate feature="chat" title="Team chat" plan="Basic"><Chat /></UpgradeGate>} />
                      <Route path="/billing" element={<Billing />} />
                      <Route path="/super-admin/billing" element={<BillingSettings />} />
                      <Route path="/dashboard" element={<Dashboard />} />
                      <Route path="/import" element={<ImportTickets />} />
                      <Route path="/timeline" element={<Timeline />} />
                      <Route path="/calendar" element={<Calendar />} />
                      <Route path="/settings/ai" element={<UpgradeGate feature="ai" title="AI" plan="Premium"><CompanyAI /></UpgradeGate>} />
                      <Route path="/users" element={<Users />} />
                      <Route path="/profile" element={<ProfilePage />} />

                      <Route path="/epics" element={<Epics />} />
                      <Route path="/features" element={<Features />} />
                      <Route path="/user-stories" element={<UserStories />} />
                      
                      <Route path="/backlog" element={<Backlog />} />

                      <Route path="/tasks" element={<TasksList />} />
                      <Route path="/tasks/new" element={<TaskCreate />} />
                      <Route path="/tasks/:id/edit" element={<TaskEdit />} />
                      <Route path="/tasks/:id" element={<TaskDetails />} />
                      
                      <Route path="/projects" element={<Projects />} />
                      <Route path="/projects/new" element={<ProjectForm />} />

                      <Route path="/sprints" element={<Sprints />} />
                      <Route path="/sprints/new" element={<SprintForm />} />
                      <Route path="/sprints/:id/edit" element={<SprintForm />} />
                      <Route path="/sprints/:id/board" element={<SprintBoard />} />
                      <Route path="/sprints/:id/burndown" element={<SprintBurndown />} />
                      <Route path="/sprints/:id" element={<SprintDetail />} />
                      <Route path="/sprint-planning/:sprintId" element={<SprintPlanning />} />

                      <Route path="/tickets/:ticketKey" element={<TicketPage />} />
                      <Route path="/repositories" element={<UpgradeGate feature="ai" title="The AI coding agent" plan="Premium"><Repositories /></UpgradeGate>} />
                      <Route path="/bugs/dev" element={<DevBugs />} />
                      <Route path="/bugs/tester" element={<TesterBugs />} />

                      <Route path="/reports" element={<Reports />} />
                      <Route path="/admin-guide" element={<AdminGuide />} />
                      <Route path="/client-dashboard" element={<ClientDashboard />} />
                      {/* <Route path="/client-feedback" element={<ClientFeedback />} />
                      <Route path="/feedbacks" element={<ClientFeedbacks />} /> */}

                      <Route path="/super-admin" element={<SuperAdminDashboard />} />
                      <Route path="/super-admin/organizations" element={<Organizations />} />
                      <Route path="/super-admin/create-company" element={<CreateCompany />} />
                      <Route path="/super-admin/ai-settings" element={<AISettings />} />

                      <Route path="/bugs" element={<BugsList />} />

                      <Route path="/" element={<Navigate to="/dashboard" replace />} />
                    </Routes>
                  {/* </Layout> */}
                </ProtectedRoute>
              }
            />
          </Routes>
        {/* </ThemeProvider> */}
      </AuthProvider>
    </Router>
  );
}

export default App;