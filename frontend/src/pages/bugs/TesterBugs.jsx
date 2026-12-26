import React, { useState, useEffect } from "react";
import { bugsAPI, resolveBackendAssetUrl } from "../../services/api";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import {
  Bug,
  ShieldCheck,
  Loader2,
  Filter,
  Search,
  Edit2,
  Trash2,
  ArrowLeft,
  Hash,
  UserPlus,
  User,
  X,
  Eye,
  ExternalLink,
} from "lucide-react";
import toast from "react-hot-toast";
import { canDeleteBugRecord, canOperateQaBugs } from "../../utils/permissions";
import TicketPanel from "../../components/tickets/TicketPanel";

function bugAttachmentIsVideo(bug) {
  const ref = `${bug?.attachment_url || ""} ${bug?.attachment_name || ""}`;
  return /\.(mp4|webm|mov|m4v)(\?|$)/i.test(ref);
}

const TesterBugs = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  /** Operational QA (tester): edit, verify, reopen, delete. Others: view-only. */
  const showTesterBugMutations = canOperateQaBugs(user);
  const showDeleteBugAction = canDeleteBugRecord(user);

  const [bugs, setBugs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editBugData, setEditBugData] = useState(null);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [detailBug, setDetailBug] = useState(null);

  const [searchParams] = useSearchParams();
  const projectId = searchParams.get("project_id");

  const limit = 10;

  const [filters, setFilters] = useState({
    bugId: "",
    module_name: "",
    status: "",
    priority: "",
    severity: "",
    search: "",
    reported_by: "", // 🆕 NEW FILTER
  });

  // 🔥 Only fetch on mount and projectId change - NO filter dependency
  useEffect(() => {
    fetchBugs(1, true);
  }, [projectId]);

  const fetchBugs = async (pageNum, reset = false) => {
    try {
      if (pageNum === 1) setLoading(true);
      else setLoadingMore(true);

      const params = { page: pageNum, limit };
      if (projectId) params.project_id = projectId;

      const res = await bugsAPI.getAll("tester", params);

      const data = res.data?.data || [];
      console.log("Fetched bugs data:", data);
      setTotalPages(res.data?.pages || 1);
      setPage(pageNum);
      setBugs((prev) => (reset ? data : [...prev, ...data]));
    } catch (err) {
      console.error("Error fetching tester bugs:", err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const loadMore = () => {
    const next = page + 1;
    if (next <= totalPages) fetchBugs(next);
  };



  const verifyBug = async (id) => {
    try {
      await bugsAPI.update(id, { status: "verified" });
      // Update local state instead of refetching
      setBugs(prevBugs => 
        prevBugs.map(bug => 
          bug.id === id ? { ...bug, status: "verified" } : bug
        )
      );
    } catch (e) {
      console.error("verify error", e);
    }
  };

  const reopenBug = async (id) => {
    try {
      await bugsAPI.update(id, { status: "reopen" });
      // Update local state instead of refetching
      setBugs(prevBugs => 
        prevBugs.map(bug => 
          bug.id === id ? { ...bug, status: "reopen" } : bug
        )
      );
    } catch (e) {
      console.error("reopen error", e);
    }
  };

  const downloadReport = async (projectName) => {
    try {
      console.log("projectId", projectId)
      const res = await bugsAPI.downloadBugReport(projectId, { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `${projectName}_Bug_Report.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error("Error downloading report:", err);
    }
  };

  const handleEdit = (bug) => {
    setEditBugData(bug);
    setIsEditModalOpen(true);
  };

  const openDetailModal = (bug) => {
    setDetailBug(bug);
  };

  const closeDetailModal = () => {
    setDetailBug(null);
  };

  const closeEditModal = () => {
    setIsEditModalOpen(false);
    setEditBugData(null);
    setEditSubmitting(false);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editBugData || editSubmitting) return;
    const formData = new FormData(e.target);
    setEditSubmitting(true);
    try {
      await bugsAPI.edit(editBugData.id, formData);
      toast.success("Bug updated successfully");
      closeEditModal();
      fetchBugs(1, true);
    } catch (err) {
      console.error("Error updating bug:", err);
      toast.error(err.response?.data?.detail || "Failed to update bug");
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this bug?")) return;

    try {
      await bugsAPI.delete(id);
      setBugs((prev) => prev.filter((b) => b.id !== id));
    } catch (err) {
      console.error("Error deleting bug:", err);
      alert("Failed to delete bug.");
    }
  };

  const getColor = (value) => {
    const map = {
      high: "bg-rose-100 text-rose-700 border-rose-200",
      medium: "bg-amber-100 text-amber-700 border-amber-200",
      low: "bg-blue-100 text-blue-700 border-blue-200",
      critical: "bg-red-100 text-red-700 border-red-200",
    };
    return map[value?.toLowerCase()] || "bg-slate-100 text-slate-700 border-slate-200";
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
  };

  const clearFilters = () => {
    setFilters({
      bugId: "",
      module_name: "",
      status: "",
      priority: "",
      severity: "",
      search: "",
      reported_by: "", // 🆕 CLEAR NEW FILTER
    });
  };

  // 🔥 Pure client-side filtering - no API calls, instant results
  const filteredBugs = bugs.filter((bug) => {
    const matchesBugId =
      !filters.bugId || bug.id.toString().includes(filters.bugId);

    const matchesSearch =
      !filters.search ||
      bug.bug_title?.toLowerCase().includes(filters.search.toLowerCase()) ||
      bug.steps_to_reproduce?.toLowerCase().includes(filters.search.toLowerCase());

    const matchesModule =
      !filters.module_name ||
      bug.module_name?.toLowerCase().includes(filters.module_name.toLowerCase());

    const matchesStatus = !filters.status || bug.status === filters.status;
    const matchesPriority = !filters.priority || bug.priority === filters.priority;
    const matchesSeverity = !filters.severity || bug.severity === filters.severity;
    
    // 🆕 REPORTED BY FILTER
    const matchesReportedBy = 
      !filters.reported_by || 
      bug.reported_by_name?.toLowerCase().includes(filters.reported_by.toLowerCase());

    return (
      matchesBugId &&
      matchesSearch &&
      matchesModule &&
      matchesStatus &&
      matchesPriority &&
      matchesSeverity &&
      matchesReportedBy // 🆕 ADD TO FILTER LOGIC
    );
  });



  const uniqueModules = [...new Set(bugs.map((b) => b.module_name).filter(Boolean))];
  
  // 🆕 GET UNIQUE REPORTERS
  const uniqueReporters = [...new Set(bugs.map((b) => b.reported_by_name).filter(Boolean))];

  // 🆕 CALCULATE BUG COUNT PER REPORTER
  const reporterBugCounts = bugs.reduce((acc, bug) => {
    if (bug.reported_by_name) {
      acc[bug.reported_by_name] = (acc[bug.reported_by_name] || 0) + 1;
    }
    return acc;
  }, {});

  if (loading && page === 1) {
    return (
      <div className="flex flex-col min-h-full bg-white">
        <div className="flex flex-col items-center justify-center flex-1 gap-3 py-20">
          <div className="h-8 w-8 border-2 border-brand-600/30 border-t-brand-600 rounded-full animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Loading bugs…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-full bg-white">
      <div className="bg-white pb-4 flex flex-wrap items-center gap-3 justify-between sticky -top-5 z-10 shrink-0">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => navigate("/bugs")}
            className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 shrink-0"
            title="Back to Bug Management"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-tighter">Tester queue</p>
            <h1 className="text-2xl font-bold text-slate-900 truncate">Bugs to Retest</h1>
          </div>
        </div>
        <span className="text-xs text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full font-semibold shrink-0">
          {filteredBugs.length} shown
        </span>
      </div>

      <div className="p-4 sm:p-6 max-w-7xl mx-auto w-full space-y-4 flex-1 pb-10">
        <p className="text-sm text-slate-500 -mt-1 sm:hidden">Verify fixed bugs or send them back to developers.</p>

        {filters.reported_by && (
          <div className="rounded-xl border border-brand-200 bg-brand-50/90 px-4 py-3">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-brand-600 shrink-0" />
              <p className="text-sm text-brand-900">
                <span className="font-bold">{filters.reported_by}</span>
                <span className="text-brand-700"> — {filteredBugs.length} bug(s)</span>
              </p>
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-3">
            <Filter className="h-4 w-4 text-slate-400" />
            <h2 className="text-sm font-bold text-slate-800">Filters</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
            <div className="relative lg:col-span-1">
              <input
                type="text"
                name="bugId"
                value={filters.bugId}
                onChange={handleFilterChange}
                placeholder="Bug ID…"
                className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-600/25 focus:border-brand-600"
              />
              <Hash className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            </div>
            <div className="relative lg:col-span-1">
              <input
                type="text"
                name="search"
                value={filters.search}
                onChange={handleFilterChange}
                placeholder="Search…"
                className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-600/25 focus:border-brand-600"
              />
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            </div>
            <select
              name="module_name"
              value={filters.module_name}
              onChange={handleFilterChange}
              className="py-2 px-3 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-600/25 focus:border-brand-600"
            >
              <option value="">All modules</option>
              {uniqueModules.map((module, idx) => (
                <option key={idx} value={module}>
                  {module}
                </option>
              ))}
            </select>
            <select
              name="status"
              value={filters.status}
              onChange={handleFilterChange}
              className="py-2 px-3 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-600/25 focus:border-brand-600"
            >
              <option value="">All status</option>
              <option value="fixed">Fixed</option>
              <option value="verified">Verified</option>
              <option value="reopen">Reopened</option>
            </select>
            <select
              name="priority"
              value={filters.priority}
              onChange={handleFilterChange}
              className="py-2 px-3 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-600/25 focus:border-brand-600"
            >
              <option value="">All priority</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
            <select
              name="reported_by"
              value={filters.reported_by}
              onChange={handleFilterChange}
              className="py-2 px-3 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-600/25 focus:border-brand-600"
            >
              <option value="">All testers</option>
              {uniqueReporters.sort().map((reporter, idx) => (
                <option key={idx} value={reporter}>
                  {reporter} ({reporterBugCounts[reporter] || 0})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={clearFilters}
              className="flex items-center justify-center gap-2 px-3 py-2 border border-slate-200 text-sm font-semibold rounded-lg hover:bg-slate-50 text-slate-700"
            >
              <Filter className="h-3.5 w-3.5" /> Clear
            </button>
          </div>

          {Object.keys(reporterBugCounts).length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-100">
              <h4 className="text-[11px] font-bold text-slate-400  tracking-wider mb-2">By tester</h4>
              <div className="flex flex-wrap gap-2">
                {Object.entries(reporterBugCounts)
                  .sort((a, b) => b[1] - a[1])
                  .map(([reporter, count]) => (
                    <button
                      key={reporter}
                      type="button"
                      onClick={() => setFilters((prev) => ({ ...prev, reported_by: reporter }))}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                        filters.reported_by === reporter
                          ? "bg-brand-600 text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      <User className="h-3 w-3" />
                      {reporter}
                      <span className="opacity-90">({count})</span>
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>

        {filteredBugs.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col items-center justify-center py-20 text-center">
            <div className="h-14 w-14 rounded-2xl bg-brand-600/10 flex items-center justify-center mb-3">
              <Bug className="h-7 w-7 text-brand-600" />
            </div>
            <h3 className="font-bold text-slate-800">No bugs found</h3>
            <p className="text-sm text-slate-500 mt-1">Try adjusting your filters.</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto max-h-[min(70vh,32rem)] overflow-y-auto [scrollbar-width:thin]">
              <table className="min-w-full text-sm">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 z-10">
                  <tr>
                    <th className="px-3 py-2 text-left text-[11px] uppercase text-slate-400">ID</th>
                    <th className="px-3 py-2 text-left text-[11px] uppercase text-slate-400">Project</th>
                    <th className="px-3 py-2 text-left text-[11px] uppercase text-slate-400">Bug Title</th>
                    <th className="px-3 py-2 text-left text-[11px] uppercase text-slate-400">Module</th>
                    <th className="px-3 py-2 text-left text-[11px] uppercase text-slate-400">Priority</th>
                    <th className="px-3 py-2 text-left text-[11px] uppercase text-slate-400">Status</th>
                    <th className="px-3 py-2 text-left text-[11px] uppercase text-slate-400">Reported By</th>
                    <th className="px-3 py-2 text-left text-[11px] uppercase text-slate-400">Resolved By</th>
                    <th className="px-3 py-2 text-left text-[11px] uppercase text-slate-400">Steps</th>
                    <th className="px-3 py-2 text-left text-[11px] uppercase text-slate-400">Expected</th>
                    <th className="px-3 py-2 text-left text-[11px] uppercase text-slate-400">Actual</th>
                    <th className="px-3 py-2 text-left text-[11px] uppercase text-slate-400">Dev Comments</th>
                    <th className="px-3 py-2 text-left text-[11px] uppercase text-slate-400">Assignee</th>
                    <th className="px-3 py-2 text-left text-[11px] uppercase text-slate-400">Assigned By</th>
                    <th className="px-3 py-2 text-center text-[11px] uppercase text-slate-400">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBugs.map((b) => (
                    <tr key={b.id} className="bg-white hover:bg-slate-50/80 transition-colors">
                      <td className="px-3 py-2">
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-slate-100 text-slate-700 rounded-md font-mono text-xs font-bold">
                          {b.key || <><Hash className="h-3 w-3" />{b.id}</>}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-xs font-medium text-slate-600 truncate max-w-[120px]">
                        {b.project_name || "—"}
                      </td>
                      <td className="px-3 py-2 font-semibold min-w-[16rem]">{b.bug_title}</td>
                      <td className="px-3 py-2">
                        <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-100">
                          {b.module_name || "N/A"}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold border ${getColor(b.priority)}`}>
                          {b.priority}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span className="capitalize font-medium text-xs">{b.status}</span>
                      </td>
                      <td className="px-3 py-2">
                        {b.reported_by_name ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[11px] font-medium border border-blue-100">
                            <User className="h-3 w-3" />{b.reported_by_name}
                          </span>
                        ) : "—"}
                      </td>
                      <td className="px-3 py-2 text-xs">{b.resolved_by_name || "Pending"}</td>
                      <td className="px-3 py-2 text-xs max-w-xs truncate">{b.steps_to_reproduce || "N/A"}</td>
                      <td className="px-3 py-2 text-xs max-w-xs truncate">{b.expected_result || "N/A"}</td>
                      <td className="px-3 py-2 text-xs max-w-xs truncate">{b.actual_result || "N/A"}</td>
                      <td className="px-3 py-2 text-xs text-slate-700 max-w-xs truncate">{b.dev_comments || "—"}</td>
                      <td className="px-3 py-2 text-xs">{b.in_progress_by_name || "—"}</td>
                      <td className="px-3 py-2">
                        {b.assigned_by_name ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-brand-50 text-brand-700 text-[11px] font-medium border border-brand-200">
                            <UserPlus className="h-3 w-3" />{b.assigned_by_name}
                          </span>
                        ) : "—"}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex justify-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => openDetailModal(b)}
                            className="p-1 rounded-lg hover:bg-brand-50 text-slate-400 hover:text-brand-600 transition-colors"
                            title="View details"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          {showTesterBugMutations && (
                          <>
                          <button onClick={() => verifyBug(b.id)} className="bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-lg text-[11px] font-bold hover:bg-emerald-100 transition-colors">Verify</button>
                          <button onClick={() => reopenBug(b.id)} className="bg-rose-50 text-rose-700 px-2.5 py-1 rounded-lg text-[11px] font-bold hover:bg-rose-100 transition-colors">Reopen</button>
                          <button onClick={() => handleEdit(b)} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors" title="Edit"><Edit2 className="h-3.5 w-3.5" /></button>
                          </>
                          )}
                          {showDeleteBugAction && (
                          <button onClick={() => handleDelete(b.id)} className="p-1 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors" title="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {page < totalPages && (
                <div className="flex justify-center py-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={loadMore}
                    disabled={loadingMore}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
                  >
                    {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
                    {loadingMore ? "Loading…" : "Load more"}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* View details (read-only) + screenshot / attachment */}
      {detailBug && (
        <div
          className="fixed inset-0 z-[60] bg-black/45 flex justify-center items-start sm:items-center p-4 overflow-y-auto overscroll-y-contain"
          onClick={closeDetailModal}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="bug-detail-title"
            className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[min(92vh,52rem)] my-4 sm:my-6 flex flex-col border border-slate-200 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  {detailBug.key || `Bug #${detailBug.id}`}
                  {detailBug.project_name ? ` · ${detailBug.project_name}` : ""}
                </p>
                <h2 id="bug-detail-title" className="text-lg font-black text-slate-900 leading-snug">
                  {detailBug.bug_title || "Bug"}
                </h2>
                <div className="flex flex-wrap gap-2 mt-2">
                  <span className="capitalize text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                    {detailBug.status || "—"}
                  </span>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${getColor(detailBug.priority)}`}>
                    {detailBug.priority}
                  </span>
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${getColor(detailBug.severity)}`}>
                    {detailBug.severity}
                  </span>
                  {detailBug.module_name && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-100">
                      {detailBug.module_name}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={closeDetailModal}
                className="shrink-0 p-2 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto overscroll-contain px-5 py-4 flex-1 min-h-0">
              <div
                className={
                  detailBug.attachment_url
                    ? "grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-6 items-start"
                    : "space-y-4"
                }
              >
                <div className="space-y-4 min-w-0">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase">Reported by</span>
                  <p className="font-medium text-slate-800">{detailBug.reported_by_name || "—"}</p>
                </div>
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase">Resolved by</span>
                  <p className="font-medium text-slate-800">{detailBug.resolved_by_name || "Pending"}</p>
                </div>
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase">Assignee</span>
                  <p className="font-medium text-slate-800">{detailBug.in_progress_by_name || "—"}</p>
                </div>
                <div>
                  <span className="text-[11px] font-bold text-slate-400 uppercase">Assigned by</span>
                  <p className="font-medium text-slate-800">{detailBug.assigned_by_name || "—"}</p>
                </div>
              </div>

              {[
                ["Steps to reproduce", detailBug.steps_to_reproduce],
                ["Expected result", detailBug.expected_result],
                ["Actual result", detailBug.actual_result],
                ["Dev comments", detailBug.dev_comments],
              ].map(([label, val]) => (
                <div key={label}>
                  <h3 className="text-[11px] font-bold text-slate-400  tracking-wider mb-1">{label}</h3>
                  <p className="text-sm text-slate-700 whitespace-pre-wrap rounded-xl bg-slate-50 border border-slate-100 px-3 py-2">
                    {val || "—"}
                  </p>
                </div>
              ))}
              {detailBug.key && <TicketPanel ticketKey={detailBug.key} />}
                </div>

                {detailBug.attachment_url && (
                  <div className="min-w-0 lg:sticky lg:top-0 space-y-2">
                    <h3 className="text-[11px] font-bold text-slate-400  tracking-wider">Screenshot / attachment</h3>
                    <p className="text-[11px] text-slate-500">
                      Details stay on the left; use <span className="font-semibold">Open in new tab</span> for the full-size file.
                    </p>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
                      {bugAttachmentIsVideo(detailBug) ? (
                        <video
                          src={resolveBackendAssetUrl(detailBug.attachment_url)}
                          controls
                          className="w-full max-h-[min(70vh,36rem)] bg-black"
                        >
                          Your browser does not support the video tag.
                        </video>
                      ) : (
                        <img
                          src={resolveBackendAssetUrl(detailBug.attachment_url)}
                          alt={detailBug.attachment_name || "Bug attachment"}
                          className="w-full max-h-[min(70vh,36rem)] object-contain bg-slate-100"
                        />
                      )}
                      <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white">
                        <span className="text-xs text-slate-500 truncate">{detailBug.attachment_name || "Attachment"}</span>
                        <a
                          href={resolveBackendAssetUrl(detailBug.attachment_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-800 shrink-0"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Open in new tab
                        </a>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {!detailBug.attachment_url && (
                <div className="mt-4 pt-2 border-t border-slate-100">
                  <p className="text-sm text-slate-400 italic">No attachment uploaded.</p>
                </div>
              )}
            </div>

            <div className="shrink-0 flex justify-end gap-2 px-5 py-3 border-t border-slate-100 bg-slate-50/80">
              {showTesterBugMutations && (
              <button
                type="button"
                onClick={() => {
                  closeDetailModal();
                  handleEdit(detailBug);
                }}
                className="px-4 py-2 text-sm font-semibold text-brand-700 bg-brand-50 border border-brand-200 rounded-xl hover:bg-brand-100"
              >
                Edit bug
              </button>
              )}
              <button
                type="button"
                onClick={closeDetailModal}
                className="px-4 py-2 text-sm font-semibold text-slate-600 border border-slate-200 rounded-xl hover:bg-white bg-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal — scrollable body, fixed footer, submit spinner */}
      {isEditModalOpen && editBugData && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-center items-start sm:items-center p-4 overflow-y-auto overscroll-y-contain">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-bug-title"
            className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[min(90vh,56rem)] my-4 sm:my-8 flex flex-col border border-slate-200 relative animate-fadeIn"
          >
            <div className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h2 id="edit-bug-title" className="text-lg font-black text-slate-900 pr-8">
                Edit Bug
              </h2>
              <button
                type="button"
                onClick={closeEditModal}
                disabled={editSubmitting}
                className="absolute top-3 right-3 p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors disabled:opacity-40"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="overflow-y-auto overscroll-contain px-5 py-4 space-y-4 flex-1 min-h-0">
                <div>
                  <label className="block text-sm font-semibold text-slate-700">Module Name</label>
                  <input
                    name="module_name"
                    defaultValue={editBugData.module_name}
                    disabled={editSubmitting}
                    className="w-full p-2 mt-1 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:bg-slate-50 disabled:opacity-70"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700">Bug Title</label>
                  <input
                    name="bug_title"
                    defaultValue={editBugData.bug_title}
                    disabled={editSubmitting}
                    className="w-full p-2 mt-1 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:bg-slate-50 disabled:opacity-70"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700">Steps to Reproduce</label>
                  <textarea
                    name="steps_to_reproduce"
                    defaultValue={editBugData.steps_to_reproduce}
                    rows={3}
                    disabled={editSubmitting}
                    className="w-full p-2 mt-1 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:bg-slate-50 disabled:opacity-70"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700">Expected Result</label>
                  <textarea
                    name="expected_result"
                    defaultValue={editBugData.expected_result}
                    rows={3}
                    disabled={editSubmitting}
                    className="w-full p-2 mt-1 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:bg-slate-50 disabled:opacity-70"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700">Actual Result</label>
                  <textarea
                    name="actual_result"
                    defaultValue={editBugData.actual_result}
                    rows={3}
                    disabled={editSubmitting}
                    className="w-full p-2 mt-1 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:bg-slate-50 disabled:opacity-70"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700">Severity</label>
                    <select
                      name="severity"
                      defaultValue={editBugData.severity}
                      disabled={editSubmitting}
                      className="w-full p-2 mt-1 border border-slate-200 rounded-lg text-sm disabled:bg-slate-50 disabled:opacity-70"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="critical">Critical</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700">Priority</label>
                    <select
                      name="priority"
                      defaultValue={editBugData.priority}
                      disabled={editSubmitting}
                      className="w-full p-2 mt-1 border border-slate-200 rounded-lg text-sm disabled:bg-slate-50 disabled:opacity-70"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700">Attachment (optional)</label>
                  {editBugData.attachment_url && (
                    <div className="mt-1 mb-2 p-2 bg-slate-50 border border-slate-200 rounded-lg flex items-center gap-2">
                      <span className="text-xs text-slate-500">Current file:</span>
                    <a
                      href={resolveBackendAssetUrl(editBugData.attachment_url)}
                      target="_blank"
                      rel="noreferrer"
                        className="text-xs text-brand-600 underline hover:text-brand-800 truncate"
                      >
                        View existing attachment
                      </a>
                    </div>
                  )}
                  <input
                    type="file"
                    name="attachment"
                    disabled={editSubmitting}
                    className="w-full p-2 mt-1 border border-slate-200 rounded-lg text-sm disabled:opacity-70"
                  />
                  {editBugData.attachment_url && (
                    <p className="text-xs text-slate-400 mt-1">Upload a new file to replace the existing one</p>
                  )}
                </div>
              </div>

              <div className="shrink-0 flex justify-end gap-2 px-5 py-4 border-t border-slate-100 bg-slate-50/80">
                <button
                  type="button"
                  onClick={closeEditModal}
                  disabled={editSubmitting}
                  className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="px-4 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2 min-w-[8.5rem]"
                >
                  {editSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                      Saving…
                    </>
                  ) : (
                    "Save Changes"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TesterBugs;
