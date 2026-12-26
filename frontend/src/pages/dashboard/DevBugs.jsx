import React, { useState, useEffect } from "react";
import { bugsAPI } from "../../services/api";
import { BugAttachmentFocusView } from "../../components/bugs/BugAttachmentFocusView";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { Link } from "react-router-dom";
import {
  CheckCircle,
  Bug,
  Loader2,
  Hammer,
  Save,
  Lock,
  Eye,
  Filter,
  Search,
  ArrowLeft,
  UserPlus,
} from "lucide-react";

const DevBugs = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [bugs, setBugs] = useState([]);
  const [expanded, setExpanded] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [saving, setSaving] = useState({});
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [attachmentFocusBug, setAttachmentFocusBug] = useState(null);

  const [searchParams] = useSearchParams();
  const projectId = searchParams.get("project_id");

  // Filter states
  const [filters, setFilters] = useState({
    module_name: "",
    status: "",
    priority: "",
    severity: "",
    search: "",
  });

  useEffect(() => {
    fetchBugs(1, true);
  }, [filters, projectId]);

  const fetchBugs = async (pageNum = 1, reset = false) => {
    try {
      if (pageNum === 1) setLoading(true);
      else setLoadingMore(true);

      const params = { page: pageNum, limit: 10 };
      if (projectId) params.project_id = projectId;

      const res = await bugsAPI.getAll("developer", params);

      const data = res.data?.data || [];
      console.log("Fetched bugs data:", data);
      console.log("Current page:", pageNum);
      setTotalPages(res.data?.pages || 1);
      setPage(pageNum);

      setBugs((prev) => (reset ? data : [...prev, ...data]));
    } catch (err) {
      console.error("Error fetching developer bugs:", err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const refresh = () => fetchBugs(1, true);

  const loadMore = () => {
    const next = page + 1;
    if (next <= totalPages) fetchBugs(next);
  };

  const toggleExpand = (project) =>
    setExpanded((prev) => ({ ...prev, [project]: !prev[project] }));

  const handleFix = async (id) => {
    try {
      await bugsAPI.update(id, { status: "fixed" });
    } catch (e) {
      console.error("fix error", e);
    } finally {
      refresh();
    }
  };

  const handleStart = async (id) => {
    try {
      await bugsAPI.start(id);
    } catch (e) {
      console.error("start error", e);
    } finally {
      refresh();
    }
  };

  const handleSaveComment = async (id, comment) => {
    try {
      setSaving((p) => ({ ...p, [id]: true }));
      await bugsAPI.updateComment(id, { dev_comments: comment || "" });
      setBugs((prev) => prev.map((b) => (b.id === id ? { ...b, dev_comments: comment } : b)));
    } catch (e) {
      console.error("save comment error", e);
    } finally {
      setSaving((p) => ({ ...p, [id]: false }));
    }
  };

  const handleChangeComment = (id, value) => {
    setBugs((prev) => prev.map((b) => (b.id === id ? { ...b, dev_comments: value } : b)));
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  const clearFilters = () => {
    setFilters({
      module_name: "",
      status: "",
      priority: "",
      severity: "",
      search: "",
    });
  };

  const filteredBugs = bugs.filter((bug) => {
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

    return matchesSearch && matchesModule && matchesStatus && matchesPriority && matchesSeverity;
  });



  const getColor = (value) => {
    const map = {
      high: "bg-rose-100 text-rose-700 border-rose-200",
      medium: "bg-amber-100 text-amber-700 border-amber-200",
      low: "bg-blue-100 text-blue-700 border-blue-200",
      critical: "bg-red-100 text-red-700 border-red-200",
    };
    return map[value?.toLowerCase()] || "bg-slate-100 text-slate-700 border-slate-200";
  };

  const uniqueModules = [...new Set(bugs.map((b) => b.module_name).filter(Boolean))];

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
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-tighter">Developer queue</p>
            <h1 className="text-2xl font-bold text-slate-900 truncate">Bugs to Fix</h1>
          </div>
        </div>
        <span className="text-xs text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full font-semibold shrink-0">
          {filteredBugs.length} shown
        </span>
      </div>

      <div className="p-4 sm:p-6 max-w-7xl mx-auto w-full space-y-4 flex-1 pb-10">
        <p className="text-sm text-slate-500 -mt-1 sm:hidden">Pick up bugs, add dev comments, and mark them fixed when done.</p>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-3">
            <Filter className="h-4 w-4 text-slate-400" />
            <h2 className="text-sm font-bold text-slate-800">Filters</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
            <div className="relative lg:col-span-2">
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
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="fixed">Fixed</option>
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
              name="severity"
              value={filters.severity}
              onChange={handleFilterChange}
              className="py-2 px-3 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-600/25 focus:border-brand-600"
            >
              <option value="">All severity</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
            <button
              type="button"
              onClick={clearFilters}
              className="flex items-center justify-center gap-2 px-3 py-2 border border-slate-200 text-sm font-semibold rounded-lg hover:bg-slate-50 text-slate-700"
            >
              <Filter className="h-3.5 w-3.5" /> Clear
            </button>
          </div>
        </div>

        {filteredBugs.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col items-center justify-center py-20 text-center">
            <div className="h-14 w-14 rounded-2xl bg-rose-500/10 flex items-center justify-center mb-3">
              <Bug className="h-7 w-7 text-rose-600" />
            </div>
            <h3 className="font-bold text-slate-800">No bugs found</h3>
            <p className="text-sm text-slate-500 mt-1">Try adjusting filters or your queue may be empty.</p>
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
                    <th className="px-3 py-2 text-left text-[11px] uppercase text-slate-400">Steps</th>
                    <th className="px-3 py-2 text-left text-[11px] uppercase text-slate-400">Expected</th>
                    <th className="px-3 py-2 text-left text-[11px] uppercase text-slate-400">Actual</th>
                    <th className="px-3 py-2 text-left text-[11px] uppercase text-slate-400">Dev Comments</th>
                    <th className="px-3 py-2 text-left text-[11px] uppercase text-slate-400">Assignee</th>
                    <th className="px-3 py-2 text-left text-[11px] uppercase text-slate-400">Tester</th>
                    <th className="px-3 py-2 text-center text-[11px] uppercase text-slate-400">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBugs.map((b) => {
                    const myName = user?.name || "";
                    const lockedByOther = b.status === "in_progress" && b.in_progress_by_name && b.in_progress_by_name !== myName;

                    return (
                      <tr key={b.id} className="bg-white hover:bg-slate-50/80 transition-colors">
                        <td className="px-3 py-2 font-mono text-xs font-bold whitespace-nowrap">
                          {b.key ? <Link to={`/tickets/${b.key}`} className="text-brand-600 hover:underline">{b.key}</Link> : `#${b.id}`}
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
                        <td className="px-3 py-2 capitalize text-xs">{b.status}</td>
                        <td className="px-3 py-2 text-xs max-w-xs truncate">{b.steps_to_reproduce || "N/A"}</td>
                        <td className="px-3 py-2 text-xs max-w-xs truncate">{b.expected_result || "N/A"}</td>
                        <td className="px-3 py-2 text-xs max-w-xs truncate">{b.actual_result || "N/A"}</td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2 min-w-[150px]">
                            <input
                              type="text"
                              value={b.dev_comments || ""}
                              onChange={(e) => handleChangeComment(b.id, e.target.value)}
                              placeholder="Add comment..."
                              className="w-full text-[11px] border border-slate-200 rounded-md px-2 py-1 focus:ring-1 focus:ring-brand-200"
                              disabled={lockedByOther}
                            />
                            <button
                              onClick={() => handleSaveComment(b.id, b.dev_comments)}
                              disabled={saving[b.id] || lockedByOther}
                              className="p-1 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-600 disabled:opacity-50"
                            >
                              {saving[b.id] ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                            </button>
                          </div>
                        </td>
                        <td className="px-3 py-2 text-xs">{b.in_progress_by_name || "Unassigned"}</td>
                        <td className="px-3 py-2">
                          {b.assigned_by_name ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[11px] font-medium border border-blue-100">
                              <UserPlus className="h-3 w-3" />{b.assigned_by_name}
                            </span>
                          ) : "—"}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {b.attachment_url && (
                              <button
                                type="button"
                                onClick={() => setAttachmentFocusBug(b)}
                                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600"
                                title="View bug details & attachment"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {lockedByOther ? (
                              <span className="p-1 rounded-lg text-slate-300" title="Locked by other"><Lock className="h-3.5 w-3.5" /></span>
                            ) : b.status === "fixed" ? (
                              <span className="p-1 rounded-lg text-emerald-500" title="Fixed"><CheckCircle className="h-3.5 w-3.5" /></span>
                            ) : b.status === "in_progress" && b.in_progress_by_name === myName ? (
                              <button onClick={() => handleFix(b.id)} className="bg-emerald-50 text-emerald-700 px-2 py-1 rounded-lg text-[11px] font-bold hover:bg-emerald-100">Fix</button>
                            ) : (b.status === "open" || b.status === "reopen") && !b.in_progress_by_name ? (
                              <button onClick={() => handleStart(b.id)} className="bg-brand-50 text-brand-700 px-2 py-1 rounded-lg text-[11px] font-bold hover:bg-brand-100">Start</button>
                            ) : "—"}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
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

      {attachmentFocusBug && (
        <BugAttachmentFocusView bug={attachmentFocusBug} onClose={() => setAttachmentFocusBug(null)} />
      )}
    </div>
  );
};

export default DevBugs;