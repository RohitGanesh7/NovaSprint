import React from "react";
import { Link } from "react-router-dom";
import { LifeBuoy, PanelLeftClose, PanelLeftOpen, Zap } from "lucide-react";
import EnquiryButton from "../support/EnquiryButton";
import { BRAND } from "../../brand";
import usePlan, { PLAN_NAMES } from "../billing/usePlan";
import { PlanTag } from "../billing/Locked";

const NEEDS = { "/chat": "chat", "/repositories": "ai", "/settings/ai": "ai" };

// Where each menu entry appears. Anything not listed goes under the last heading.
const GROUPS = [
  { title: null, hrefs: ["/dashboard", "/chat", "/client-dashboard", "/super-admin", "/super-admin/organizations", "/super-admin/create-company", "/super-admin/ai-settings", "/super-admin/billing"] },
  { title: "Planning", hrefs: ["/projects", "/epics", "/features", "/user-stories", "/backlog"] },
  { title: "Delivery", hrefs: ["/timeline", "/calendar", "/sprints", "/tasks", "/bugs", "/reports"] },
  { title: "Administration", hrefs: null },
];

const Sidebar = ({ collapsed, setCollapsed, user, navigation, isActive }) => {
  const { has } = usePlan();
  const visible = navigation.filter((item) => item.show);
  const listed = GROUPS.flatMap((group) => group.hrefs || []);
  const workspace = user?.is_super_admin || user?.role === "SUPER_ADMIN" ? "Platform" : user?.tenant_name?.trim() || "Workspace";

  return (
    <aside className={`${collapsed ? "w-14" : "w-60"} fixed top-0 bottom-0 z-30 flex flex-col bg-slate-50 border-r border-slate-200`}>
      <div className={`flex items-center h-14 px-3 border-b border-slate-200 ${collapsed ? "justify-center" : "justify-between"}`}>
        {!collapsed && (
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-8 w-8 shrink-0 rounded bg-brand-600 flex items-center justify-center">
              <Zap className="h-4 w-4 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 leading-tight">{BRAND}</p>
              <p className="text-xs text-slate-500 truncate">{workspace}</p>
            </div>
          </div>
        )}
        <button
          type="button"
          className="p-1.5 rounded text-slate-500 hover:bg-slate-200"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? "Expand menu" : "Collapse menu"}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto scrollbar-hide px-2 py-3">
        {GROUPS.map((group, index) => {
          const items = visible.filter((item) =>
            group.hrefs ? group.hrefs.includes(item.href) : !listed.includes(item.href)
          );
          if (group.hrefs) items.sort((a, b) => group.hrefs.indexOf(a.href) - group.hrefs.indexOf(b.href));
          if (!items.length) return null;
          return (
            <div key={group.title || index} className="mb-4">
              {group.title && !collapsed && (
                <p className="px-2 mb-1 text-[11px] font-bold uppercase text-slate-500">{group.title}</p>
              )}
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <li key={item.name}>
                      <Link
                        to={item.href}
                        title={collapsed ? item.name : undefined}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center gap-3 h-8 rounded px-2 text-sm font-medium ${collapsed ? "justify-center" : ""} ${
                          active ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        <item.icon className="h-4 w-4 shrink-0" />
                        {!collapsed && <span className="truncate">{item.name}</span>}
                        {!collapsed && NEEDS[item.href] && !has(NEEDS[item.href]) && (
                          <span className="ml-auto"><PlanTag plan={PLAN_NAMES[NEEDS[item.href]]} /></span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-2">
        <EnquiryButton
          title="24/7 Help"
          className={`flex h-9 w-full items-center gap-3 rounded px-2 text-sm font-bold text-brand-700 hover:bg-brand-50 ${collapsed ? "justify-center" : ""}`}
        >
          <LifeBuoy className="h-4 w-4 shrink-0" />
          {!collapsed && "24/7 Help"}
        </EnquiryButton>
      </div>
    </aside>
  );
};

export default Sidebar;
