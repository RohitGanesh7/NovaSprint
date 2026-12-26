// src/pages/admin/AdminGuide.jsx
import React from "react";
import { useAuth } from "../../contexts/AuthContext";
import {
  BookOpen,
  ShieldCheck,
  Zap,
  Target,
  ListChecks,
  Layers,
  CheckSquare,
  Bug,
  FileText,
  ChevronRight,
  Info,
  Box,
  Folder,
  ArrowRight,
  Layout,
  MousePointer2,
  Trophy,
} from "lucide-react";
import { Link } from "react-router-dom";
import { BRAND } from "../../brand";

const StepCard = ({ number, icon: Icon, title, pill, children, color = "red" }) => {
  const colorMap = {
    red: "bg-brand-600 text-white",
    blue: "bg-blue-600 text-white",
    slate: "bg-slate-900 text-white",
    amber: "bg-amber-500 text-white",
    emerald: "bg-emerald-500 text-white",
  };

  return (
    <div className="group relative bg-white rounded-3xl border border-slate-100 shadow-sm transition-all duration-300 p-8 overflow-hidden">
      <div className="absolute top-0 right-0 p-6 opacity-[0.03] transition-transform duration-500">
        <Icon size={120} />
      </div>
      
      <div className="relative flex flex-col h-full">
        <div className="flex items-center justify-between mb-6">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm ${colorMap[color]}`}>
            <Icon className="h-6 w-6" />
          </div>
          <span className="text-2xl font-bold text-slate-100 group-hover:text-slate-200 transition-colors">
            {number}
          </span>
        </div>

        <div className="flex items-center gap-2 mb-3">
          <h3 className="text-xl font-extrabold text-slate-900 tracking-tight">{title}</h3>
          {pill && (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-slate-100 text-slate-500 uppercase tracking-widest border border-slate-200">
              {pill}
            </span>
          )}
        </div>

        <div className="text-slate-600 text-sm leading-relaxed mb-6 flex-1">
          {children}
        </div>

        <div className="pt-6 border-t border-slate-50 mt-auto">
          <div className="flex items-center text-brand-600 text-xs font-bold gap-1 group-hover:translate-x-1 transition-transform">
            Learn more about {title.toLowerCase()} <ArrowRight className="h-3 w-3" />
          </div>
        </div>
      </div>
    </div>
  );
};

const RoleTip = ({ role, children }) => (
  <div className="flex items-start gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-100">
    <div className="mt-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-black text-slate-500 uppercase tracking-tighter shadow-sm">
      {role}
    </div>
    <p className="text-xs text-slate-500 leading-normal italic">
      {children}
    </p>
  </div>
);

const AdminGuide = () => {
  const { user } = useAuth();

  return (
    <div className="max-w-[1400px] mx-auto space-y-12 pb-20">
      {/* Hero Section */}
      <div className="relative overflow-hidden bg-slate-900 rounded-[40px] shadow-2xl p-12 text-white">
        <div className="absolute top-0 right-0 w-1/2 h-full bg-brand-600/20 pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-brand-600/10 rounded-full blur-[120px]" />
        
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-2xl bg-brand-600 px-4 py-2 shadow-sm mb-8">
            <BookOpen className="h-4 w-4 text-white" />
            <span className="text-xs font-black text-white uppercase tracking-[0.2em]">
              Master Guide
            </span>
          </div>
          
          <h1 className="text-2xl font-bold text-white mb-4">
            How to Master <br />
            <span className="text-brand-300">
              {BRAND}.
            </span>
          </h1>
          
          <p className="text-lg text-slate-400 font-medium leading-relaxed mb-10 max-w-2xl">
            Welcome to the definitive guide for your agile journey. From the first project setup to the final report, 
            here is how we turn complex ideas into high-quality software.
          </p>

          <div className="flex flex-wrap gap-4">
            <Link
              to="/projects"
              className="flex items-center gap-2 bg-white text-slate-900 px-6 py-4 rounded-2xl font-black text-sm transition-transform"
            >
              <Zap className="h-4 w-4" /> Start Now
            </Link>
            <Link
              to="/dashboard"
              className="flex items-center gap-2 bg-slate-800 text-white px-6 py-4 rounded-2xl font-black text-sm hover:bg-slate-700 transition-all"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      </div>

      {/* The Workflow Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        <StepCard number="01" icon={ShieldCheck} title="Project Initiation" pill="Setup" color="slate">
          The container for everything. Admins create projects and assign team members. 
          Without a project, no work can exist in the system.
          <div className="mt-4">
            <RoleTip role="Admin">Ensure correct client assignment for billing and reporting.</RoleTip>
          </div>
        </StepCard>

        <StepCard number="02" icon={Folder} title="Epics & Hierarchy" pill="Architecture" color="blue">
          Big initiatives. Break projects into <strong>Epics</strong> (e.g., Auth System) and 
          <strong>Features</strong> (e.g., Social Login). This provides the structural skeleton.
        </StepCard>

        <StepCard number="03" icon={Target} title="Product Backlog" pill="Discovery" color="amber">
          Create <strong>User Stories</strong> inside the backlog. Link them to Epics/Features. 
          Stories must be <strong>Approved</strong> by a lead before they can be scheduled.
        </StepCard>

        <StepCard number="04" icon={ListChecks} title="Sprint Planning" pill="Action" color="red">
          Create a <strong>Sprint</strong> and move Approved Stories into the <strong>Sprint Backlog</strong>. 
          This defines the work committed for the next 1-2 weeks.
        </StepCard>

        <StepCard number="05" icon={CheckSquare} title="Daily Tasking" pill="Execution" color="emerald">
          Developers break Stories into <strong>Tasks</strong>. Tasks move from 
          <em>To-Do</em> → <em>In Progress</em> → <em>Ready for Testing</em>.
          <div className="mt-4">
            <RoleTip role="Dev">Use subtasks for complex tasks to track progress precisely.</RoleTip>
          </div>
        </StepCard>

        <StepCard number="06" icon={Bug} title="Quality Assurance" pill="Loop" color="red">
          Testers report <strong>Bugs</strong> against tasks. Bugs are now managed in a 
          high-density flat view for immediate visibility across projects.
        </StepCard>

        <StepCard number="07" icon={ShieldCheck} title="Bug Verification" pill="Review" color="blue">
          Devs mark bugs as <em>Fixed</em>. Testers then <strong>Verify</strong> (Close) 
          or <strong>Reopen</strong>. No bug goes ignored.
        </StepCard>

        <StepCard number="08" icon={FileText} title="Reporting & Analytics" pill="Insights" color="slate">
          Project-wide summaries. Track bug status, severity, and priority. 
          Export results to Excel for stakeholder meetings.
        </StepCard>

        <div className="bg-brand-600 rounded-3xl p-8 text-white flex flex-col justify-center items-center text-center shadow-2xl">
          <Trophy className="h-12 w-12 mb-4" />
          <h3 className="text-2xl font-black mb-2">Ready to lead?</h3>
          <p className="text-white/80 text-sm mb-6">
            Follow this path and your team will deliver with 2x the clarity and 0x the confusion.
          </p>
          <button className="bg-white text-brand-600 px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-transform">
            Launch Project
          </button>
        </div>
      </div>

      {/* Detailed Flow Explanation */}
      <div className="bg-white rounded-[40px] border border-slate-100 p-12 shadow-sm">
        <div className="flex items-center gap-4 mb-10">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 flex items-center justify-center text-white">
            <Zap className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-3xl font-black text-slate-900 tracking-tight">The Golden Flow</h2>
            <p className="text-slate-500 font-medium">Visualizing the path from Idea to Deployment</p>
          </div>
        </div>

        <div className="relative">
          <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-slate-100 hidden md:block" />
          
          <div className="space-y-12">
            {[
              { 
                icon: Layout, 
                title: "Setup Hierarchy", 
                desc: "Admin defines the Project, then adds Epics and Features. This creates the 'Map' of the work.",
                roles: ["Admin", "PM"]
              },
              { 
                icon: MousePointer2, 
                title: "Backlog & Approval", 
                desc: "User Stories are added. Only stories with 'Approved' status can move to a Sprint. This prevents scope creep.",
                roles: ["Product Owner", "Admin"]
              },
              { 
                icon: Layers, 
                title: "Sprint Execution", 
                desc: "Stories move to Sprint. Devs create Tasks. Progress is tracked via the Kanban board.",
                roles: ["Scrum Master", "Developer"]
              },
              { 
                icon: Bug, 
                title: "Feedback Cycle", 
                desc: "Bugs are raised and resolved. High-density tables allow testers to manage hundreds of bugs efficiently.",
                roles: ["Tester", "Developer"]
              }
            ].map((item, idx) => (
              <div key={idx} className="relative flex items-start gap-8 group">
                <div className="relative z-10 w-12 h-12 rounded-2xl bg-white border-4 border-slate-100 flex items-center justify-center text-slate-400 group-hover:border-brand-600 group-hover:text-brand-600 transition-all">
                  <item.icon className="h-5 w-5" />
                </div>
                <div className="flex-1 pt-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h4 className="text-lg font-extrabold text-slate-900">{item.title}</h4>
                    <div className="flex gap-1">
                      {item.roles.map(r => (
                        <span key={r} className="px-2 py-0.5 rounded-md bg-slate-50 text-slate-400 text-[11px] font-black uppercase tracking-tighter border border-slate-100">
                          {r}
                        </span>
                      ))}
                    </div>
                  </div>
                  <p className="text-slate-600 leading-relaxed max-w-2xl">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer Navigation */}
      <div className="flex flex-wrap items-center justify-between p-8 bg-slate-50 rounded-[30px] border border-slate-200/50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-brand-600 flex items-center justify-center text-white shadow-lg">
            <Info className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Need more help?</p>
            <p className="text-xs text-slate-500">Check the documentation or contact support.</p>
          </div>
        </div>
        
        <div className="flex gap-4">
          <Link to="/reports" className="text-slate-900 text-sm font-bold hover:underline">View Reports</Link>
          <span className="text-slate-300">|</span>
          <Link to="/projects" className="text-slate-900 text-sm font-bold hover:underline">Manage Projects</Link>
        </div>
      </div>
    </div>
  );
};

export default AdminGuide;
