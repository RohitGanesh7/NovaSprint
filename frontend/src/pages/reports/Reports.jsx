import React, { useEffect, useState } from "react";
import { reportsAPI } from "../../services/api";
import { FileDown, Loader2, Bug, Activity, ArrowDownToLine, Filter, X } from "lucide-react";
import usePlan from '../../components/billing/usePlan';
import { LockedButton } from '../../components/billing/Locked';

const ReportsBugs = () => {
  const [report, setReport] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [selectedProject, setSelectedProject] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");

  useEffect(() => {
    fetchReport();
  }, []);

  const fetchReport = async () => {
    try {
      const res = await reportsAPI.getBugSummary();
      setReport(res.data);
    } catch (error) {
      console.error("Error fetching bug summary:", error);
    } finally {
      setLoading(false);
    }
  };

  const { info, has } = usePlan();

  const handleDownload = async (projectId, status = null) => {
    try {
      const params = {};
      if (status) params.status = status;

      const response = await reportsAPI.downloadBugReport(projectId, {
        responseType: "blob",
        params,
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      const statusSuffix = status ? `_${status}` : "";
      const projectName = report.find(r => r.project_id === projectId)?.project_name || `Project_${projectId}`;
      link.setAttribute("download", `${projectName.replace(/\s+/g, '_')}${statusSuffix}_bug_report.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      console.error("Error downloading bug report:", error);
      // Blob responses wrap error JSON — read it back as text for a clear message
      try {
        const text = await error.response?.data?.text?.();
        const parsed = text ? JSON.parse(text) : null;
        const detail = parsed?.detail;
        if (detail) {
          alert(detail);
          return;
        }
      } catch (_) { /* ignore parse errors */ }
      alert("Failed to download report. The project may have no bugs matching the selected filter.");
    }
  };

  const handleFilteredDownload = () => {
    if (!selectedProject) {
      alert("Please select a project");
      return;
    }

    handleDownload(parseInt(selectedProject), selectedStatus || null);
    setShowFilterModal(false);
    
    // Reset filters
    setSelectedProject("");
    setSelectedStatus("");
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="animate-spin h-12 w-12 text-brand-600" />
      </div>
    );
  }

  const totalProjects = report.length;
  const totalBugs = report.reduce((sum, r) => sum + (r.total_bugs || 0), 0);
  const totalOpen = report.reduce((sum, r) => sum + (r.open_bugs || 0), 0);
  const totalFixed = report.reduce((sum, r) => sum + (r.fixed_bugs || 0), 0);
  const totalReopened = report.reduce((sum, r) => sum + (r.reopened_bugs || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            Bug Reports
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-600 border border-rose-100">
              <Bug className="h-3 w-3" />
              QA Overview
            </span>
          </h1>
          <p className="text-[11px] font-medium text-slate-500 uppercase tracking-tight">
            Comprehensive bug statistics across all active projects
          </p>
        </div>
        
        {/* Filtered Download Button */}
        {!has('reports') && <LockedButton plan="Basic" canManage={info?.can_manage}>Download reports</LockedButton>}
        {has('reports') && report.length > 0 && (
          <button
            onClick={() => setShowFilterModal(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 text-white px-4 py-2 text-sm font-semibold hover:bg-brand-700 transition-colors shadow-md"
          >
            <Filter className="h-4 w-4" />
            Download with Filters
          </button>
        )}
      </div>

      {/* Top stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <StatCard
          title="Projects"
          value={totalProjects}
          description="Included in report"
          tone="slate"
        />
        <StatCard
          title="Total Bugs"
          value={totalBugs}
          description="Across all projects"
          tone="indigo"
        />
        <StatCard
          title="Open"
          value={totalOpen}
          description="Developer action"
          tone="amber"
        />
        <StatCard
          title="Fixed"
          value={totalFixed}
          description="Resolved items"
          tone="emerald"
        />
        <StatCard
          title="Reopened"
          value={totalReopened}
          description="Needs retesting"
          tone="rose"
        />
      </div>

      {/* Table */}
      <div className="bg-white shadow-sm ring-1 ring-slate-100 rounded-xl overflow-hidden">
        <div className="px-4 py-3 flex items-center justify-between border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2">
            <Activity className="h-3.5 w-3.5 text-slate-400" />
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              {report.length > 0
                ? `Showing ${report.length} project${report.length > 1 ? "s" : ""}`
                : "No bug data available."}
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-100 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-2 text-left text-[11px] font-black text-slate-400 uppercase tracking-tighter">
                  Project
                </th>
                <th className="px-4 py-2 text-left text-[11px] font-black text-slate-400 uppercase tracking-tighter">
                  Total Bugs
                </th>
                <th className="px-4 py-2 text-left text-[11px] font-black text-slate-400 uppercase tracking-tighter">
                  Open
                </th>
                <th className="px-4 py-2 text-left text-[11px] font-black text-slate-400 uppercase tracking-tighter">
                  Fixed
                </th>
                <th className="px-4 py-2 text-left text-[11px] font-black text-slate-400 uppercase tracking-tighter">
                  Reopened
                </th>
                <th className="px-4 py-2 text-right text-[11px] font-black text-slate-400 uppercase tracking-tighter">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-slate-50">
              {report.length > 0 ? (
                report.map((r) => (
                  <tr key={r.project_id} className="hover:bg-slate-50/60 transition group">
                    <td className="px-4 py-2.5 text-xs font-black text-slate-900 group-hover:text-brand-600 transition-colors">
                      {r.project_name || `Project #${r.project_id}`}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-black text-slate-700 border border-slate-200">
                        {r.total_bugs}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-black text-amber-700 border border-amber-100">
                        {r.open_bugs}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-black text-emerald-700 border border-emerald-100">
                        {r.fixed_bugs}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-black text-rose-700 border border-rose-100">
                        {r.reopened_bugs}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {!has('reports') ? <LockedButton plan="Basic" canManage={info?.can_manage}>Excel</LockedButton> : (
                      <button
                        onClick={() => handleDownload(r.project_id)}
                        disabled={r.total_bugs === 0}
                        title={r.total_bugs === 0 ? "No bugs to download" : "Download Excel report"}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-black rounded-md bg-slate-900 text-white hover:bg-brand-600 transition-all shadow-sm disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-slate-900"
                      >
                        <FileDown className="h-3 w-3" />
                        Download
                      </button>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan="6"
                    className="text-center text-slate-400 py-8 text-sm"
                  >
                    No bug data available.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Filter Modal */}
      {showFilterModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-center items-center">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 relative animate-fadeIn border border-slate-200">
            <button
              onClick={() => {
                setShowFilterModal(false);
                setSelectedProject("");
                setSelectedStatus("");
              }}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-brand-600 rounded-lg">
                <Filter className="h-5 w-5 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">Download Filtered Report</h2>
                <p className="text-sm text-slate-500">Select project and optional status filter</p>
              </div>
            </div>

            <div className="space-y-4">
              {/* Project Selection */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Project <span className="text-rose-500">*</span>
                </label>
                <select
                  value={selectedProject}
                  onChange={(e) => setSelectedProject(e.target.value)}
                  className="w-full p-3 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600 transition-all"
                >
                  <option value="">Select a project...</option>
                  {report.map((r) => (
                    <option key={r.project_id} value={r.project_id}>
                      {r.project_name || `Project #${r.project_id}`} ({r.total_bugs} bugs)
                    </option>
                  ))}
                </select>
              </div>

              {/* Status Selection */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Status Filter (Optional)
                </label>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="w-full p-3 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600 transition-all"
                >
                  <option value="">All Statuses</option>
                  <option value="open">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="fixed">Fixed</option>
                  <option value="verified">Verified</option>
                  <option value="reopen">Reopened</option>
                  <option value="closed">Closed</option>
                </select>
              </div>

              {/* Info Box */}
              <div className="bg-red-50 border-l-4 border-brand-600 p-4 rounded-r-lg">
                <p className="text-xs text-red-800">
                  💡 <strong>Tip:</strong> Leave status as "All Statuses" to download all bugs for the selected project.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => {
                  setShowFilterModal(false);
                  setSelectedProject("");
                  setSelectedStatus("");
                }}
                className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 text-sm font-semibold hover:bg-slate-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleFilteredDownload}
                disabled={!selectedProject}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                <FileDown className="h-4 w-4" />
                Download Report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const StatCard = ({ title, value, description, tone = "slate" }) => {
  const toneMap = {
    slate: "bg-slate-100 text-slate-700 border-slate-200",
    rose: "bg-rose-100 text-rose-700 border-rose-200",
    amber: "bg-amber-100 text-amber-700 border-amber-200",
    emerald: "bg-emerald-100 text-emerald-700 border-emerald-200",
    indigo: "bg-brand-100 text-brand-700 border-brand-200",
  };

  return (
    <div className="bg-white rounded-xl shadow-sm ring-1 ring-slate-100 p-3 hover:shadow-md transition-shadow group">
      <p className="text-[11px] font-black text-slate-400 uppercase tracking-tighter flex items-center justify-between">
        {title}
        <span className={`w-1.5 h-1.5 rounded-full ${toneMap[tone].split(' ')[0]}`} />
      </p>
      <div className="flex items-baseline gap-1 mt-1">
        <p className="text-xl font-black text-slate-900 leading-none">{value}</p>
        <span className="text-[11px] font-bold text-slate-400 uppercase">{title.split(' ')[0]}</span>
      </div>
      <p className="mt-1 text-[11px] font-medium text-slate-400 leading-tight line-clamp-1">{description}</p>
    </div>
  );
};

export default ReportsBugs;