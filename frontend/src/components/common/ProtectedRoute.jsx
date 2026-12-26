import React, { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import Sidebar from "./Sidebar";
import Header from "./Header";

import { GitBranch, Sparkles,
  Home,
  Briefcase,
  CheckSquare,
  FileText,
  Users,
  UserPlus,
  Target,
  Layers,
  Bug,
  BarChart,
  Folder,
  Box,
  Shield,
  Building2,
  AlertTriangle,
  LogIn, MessageSquare, CreditCard, GanttChartSquare, CalendarDays, Upload } from "lucide-react";
import BillingBanner from "../billing/BillingBanner";

const ProtectedRoute = ({ children }) => {
  const { user, logout, loggingOut, kickedOut, dismissKickedOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);

  if (!user) return <Navigate to="/login" replace />;

  const isSuper = !!user?.is_super_admin || user?.role === "SUPER_ADMIN";

  if (
    isSuper &&
    location.pathname !== "/profile" &&
    !location.pathname.startsWith("/super-admin")
  ) {
    return <Navigate to="/super-admin" replace />;
  }

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const tenantNavigation = [
    {
      name: "Chat",
      href: "/chat",
      icon: MessageSquare,
      show: ["COMPANY_ADMIN", "product_owner", "scrum_master", "PROJECT_MANAGER", "developer", "tester"].includes(user?.role),
    },
    {
      name: "Dashboard",
      href: "/dashboard",
      icon: Home,
      show: ["COMPANY_ADMIN", "product_owner", "scrum_master", "PROJECT_MANAGER", "developer", "tester"].includes(user?.role),
    },
    {
      name: "Projects",
      href: "/projects",
      icon: Briefcase,
      show: ["COMPANY_ADMIN", "product_owner", "scrum_master", "PROJECT_MANAGER", "developer", "tester"].includes(user?.role),
    },
    {
      name: "Epics",
      href: "/epics",
      icon: Folder,
      show: ["COMPANY_ADMIN", "product_owner", "scrum_master", "PROJECT_MANAGER", "developer", "tester"].includes(user?.role),
    },
    {
      name: "Features",
      href: "/features",
      icon: Box,
      show: ["COMPANY_ADMIN", "product_owner", "scrum_master", "PROJECT_MANAGER", "developer", "tester"].includes(user?.role),
    },
    {
      name: "User Stories",
      href: "/user-stories",
      icon: Target,
      show: ["COMPANY_ADMIN", "product_owner", "scrum_master", "PROJECT_MANAGER", "developer", "tester"].includes(user?.role),
    },
    {
      name: "Tasks",
      href: "/tasks",
      icon: CheckSquare,
      show: ["COMPANY_ADMIN", "product_owner", "scrum_master", "PROJECT_MANAGER", "developer", "tester", "client"].includes(user?.role),
    },
    {
      name: "Timeline",
      href: "/timeline",
      icon: GanttChartSquare,
      show: ["COMPANY_ADMIN", "product_owner", "scrum_master", "PROJECT_MANAGER", "developer", "tester", "client"].includes(user?.role),
    },
    {
      name: "Calendar",
      href: "/calendar",
      icon: CalendarDays,
      show: ["COMPANY_ADMIN", "product_owner", "scrum_master", "PROJECT_MANAGER", "developer", "tester", "client"].includes(user?.role),
    },
    {
      name: "Sprints",
      href: "/sprints",
      icon: Target,
      show: ["COMPANY_ADMIN", "product_owner", "scrum_master", "PROJECT_MANAGER", "developer", "tester", "client"].includes(user?.role),
    },
    {
      name: "Sprint Backlog",
      href: "/backlog",
      icon: Layers,
      show: ["COMPANY_ADMIN", "product_owner", "scrum_master", "PROJECT_MANAGER", "developer", "tester"].includes(user?.role),
    },
    {
      name: "Bugs",
      href: "/bugs",
      icon: Bug,
      show: ["COMPANY_ADMIN", "product_owner", "scrum_master", "PROJECT_MANAGER", "developer", "tester"].includes(user?.role),
    },
    {
      name: "Reports",
      href: "/reports",
      icon: BarChart,
      show: ["COMPANY_ADMIN", "product_owner", "scrum_master", "PROJECT_MANAGER", "developer", "tester"].includes(user?.role),
    },
    {
      name: "Users",
      href: "/users",
      icon: Users,
      show: ["COMPANY_ADMIN", "product_owner", "scrum_master", "PROJECT_MANAGER", "developer", "tester"].includes(user?.role),
    },
    {
      name: "Repositories",
      href: "/repositories",
      icon: GitBranch,
      show: user?.role === "COMPANY_ADMIN",
    },
    {
      name: "Import",
      href: "/import",
      icon: Upload,
      show: ["COMPANY_ADMIN", "PROJECT_MANAGER", "scrum_master"].includes(user?.role),
    },
    {
      name: "AI settings",
      href: "/settings/ai",
      icon: Sparkles,
      show: user?.role === "COMPANY_ADMIN",
    },
    {
      name: "Billing",
      href: "/billing",
      icon: CreditCard,
      show: user?.role === "COMPANY_ADMIN",
    },
    {
      name: "Admin Guide",
      href: "/admin-guide",
      icon: FileText,
      show: user?.role === "COMPANY_ADMIN",
    },
    {
      name: "Client Dashboard",
      href: "/client-dashboard",
      icon: Home,
      show: user?.role === "client",
    },
  ];

  const superNavigation = [
    { name: "Dashboard", href: "/super-admin", icon: Shield, show: true },
    { name: "Organizations", href: "/super-admin/organizations", icon: Building2, show: true },
    { name: "Create Company", href: "/super-admin/create-company", icon: UserPlus, show: true },
    { name: "AI settings", href: "/super-admin/ai-settings", icon: Sparkles, show: true },
    { name: "Billing", href: "/super-admin/billing", icon: CreditCard, show: true },
  ];

  const navigation = isSuper ? superNavigation : tenantNavigation;
  const isActive = (path) =>
    location.pathname === path || (path !== "/super-admin" && location.pathname.startsWith(`${path}/`));

  return (
    <div className="flex min-h-screen bg-white">
      <Sidebar
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        user={user}
        navigation={navigation}
        isActive={isActive}
      />

      <div className="flex-1 flex flex-col transition-all duration-300 overflow-hidden">
        <div className={`${collapsed ? "ml-14" : "ml-60"} transition-all duration-300 flex flex-col h-screen`}>
          <Header onLogout={handleLogout} loggingOut={loggingOut} />
          {!isSuper && <BillingBanner />}
          <div className="flex-1 overflow-y-auto overflow-x-hidden px-6 py-5">
            {children}
          </div>
        </div>
      </div>

      {kickedOut && (
        <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-8 text-center border border-amber-200">
            <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-amber-100 flex items-center justify-center">
              <AlertTriangle className="h-8 w-8 text-amber-500" />
            </div>
            <h2 className="text-xl font-black text-slate-900 mb-2">Session Ended</h2>
            <p className="text-sm text-slate-600 mb-6 leading-relaxed">
              Your account was signed in from another device or browser. This session has been ended for security.
            </p>
            <button
              onClick={dismissKickedOut}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm transition-colors shadow-lg"
            >
              <LogIn className="h-4 w-4" />
              Sign in again
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProtectedRoute;
