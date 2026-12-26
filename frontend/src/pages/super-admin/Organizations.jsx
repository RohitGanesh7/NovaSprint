import React, { useState, useEffect, Fragment } from "react";
import toast from "react-hot-toast";
import {
  Building2,
  Users,
  RefreshCw,
  Loader2,
  ChevronDown,
  AlertTriangle,
  Mail,
  FolderKanban,
  Pencil,
  Trash2,
  X,
  Check,
} from "lucide-react";
import { superAdminAPI } from "../../services/api";

function prettyStatus(s) {
  if (s == null || s === "") return "—";
  return String(s)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function Organizations() {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [expandedProjects, setExpandedProjects] = useState([]);
  const [expandLoading, setExpandLoading] = useState(false);

  const [showEditModal, setShowEditModal] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [editName, setEditName] = useState("");
  const [editAdminName, setEditAdminName] = useState("");
  const [editAdminEmail, setEditAdminEmail] = useState("");
  const [editLoading, setEditLoading] = useState(false);

  // Delete Modal State
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingClient, setDeletingClient] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadClients = async () => {
    setLoading(true);
    try {
      const res = await superAdminAPI.listClients();
      setClients(res.data.clients || []);
    } catch (e) {
      console.error(e);
      toast.error("Could not load organizations.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClients();
  }, []);

  const toggleExpand = async (tenantId) => {
    if (expandedId === tenantId) {
      setExpandedId(null);
      setExpandedProjects([]);
      return;
    }
    setExpandedId(tenantId);
    setExpandLoading(true);
    setExpandedProjects([]);
    try {
      const res = await superAdminAPI.tenantProjects(tenantId);
      setExpandedProjects(res.data || []);
    } catch (e) {
      console.error(e);
      toast.error("Could not load projects.");
      setExpandedProjects([]);
    } finally {
      setExpandLoading(false);
    }
  };

  const handleEditClick = (e, client) => {
    e.stopPropagation();
    setEditingClient(client);
    setEditName(client.tenant.name || "");
    setEditAdminName(client.primary_admin?.name || "");
    setEditAdminEmail(client.primary_admin?.email || "");
    setShowEditModal(true);
  };

  const handleDeleteClick = (e, client) => {
    e.stopPropagation();
    setDeletingClient(client);
    setShowDeleteModal(true);
  };

  const handleUpdate = async () => {
    if (!editName.trim()) {
      toast.error("Organization name is required.");
      return;
    }
    setEditLoading(true);
    try {
      await superAdminAPI.updateClient(editingClient.tenant.id, { 
        name: editName.trim(),
        admin_name: editAdminName.trim() || undefined,
        admin_email: editAdminEmail.trim() || undefined
      });
      toast.success("Organization updated successfully.");
      setShowEditModal(false);
      loadClients();
    } catch (e) {
      console.error(e);
      const detail = e.response?.data?.detail;
      toast.error(typeof detail === 'string' ? detail : "Failed to update organization.");
    } finally {
      setEditLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleteLoading(true);
    try {
      await superAdminAPI.deleteClient(deletingClient.tenant.id);
      toast.success("Organization deleted successfully.");
      setShowDeleteModal(false);
      loadClients();
    } catch (e) {
      console.error(e);
      toast.error("Failed to delete organization.");
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Header */}
      <div className="relative">
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Organizations
              </h1>
              <p className="text-slate-500 text-sm mt-0.5">
                All registered companies and their details
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadClients}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-sm text-white
              bg-brand-600 hover:bg-brand-700 
              disabled:opacity-50 shadow-sm transition-all"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Summary cards */}
      {!loading && clients.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="relative overflow-hidden rounded-xl bg-white shadow-sm border border-slate-200 p-4 flex items-center gap-4 group hover:shadow transition-all">
            <div className="shrink-0 inline-flex rounded-xl p-3 bg-red-50 text-brand-600 border border-red-100">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">Companies</p>
              <p className="text-2xl font-black text-slate-900 tabular-nums">{clients.length}</p>
            </div>
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-600 opacity-60" />
          </div>
          <div className="relative overflow-hidden rounded-xl bg-white shadow-sm border border-slate-200 p-4 flex items-center gap-4 group hover:shadow transition-all">
            <div className="shrink-0 inline-flex rounded-xl p-3 bg-slate-100 text-slate-700 border border-slate-200">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">Total Users</p>
              <p className="text-2xl font-black text-slate-900 tabular-nums">
                {clients.reduce((sum, c) => sum + (c.user_count || 0), 0)}
              </p>
            </div>
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-600 opacity-60" />
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-1.5 bg-red-50 text-brand-600 rounded-lg">
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">All Companies</h2>
              <p className="text-xs text-slate-500">Click a row to see projects</p>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
            <p className="text-slate-500 text-sm">Loading organizations…</p>
          </div>
        ) : clients.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-400">
            <AlertTriangle className="h-8 w-8" />
            <p className="text-sm">No organizations yet. Create one from <strong className="text-slate-600">Create Client</strong>.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60">
                  <th className="w-8 px-4 py-3" aria-hidden />
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-widest text-slate-400">
                    Company
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-widest text-slate-400">
                    Admin
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-widest text-slate-400">
                    Email
                  </th>
                  <th className="px-4 py-3 text-center text-[11px] font-bold uppercase tracking-widest text-slate-400">
                    Projects
                  </th>
                  <th className="px-4 py-3 text-center text-[11px] font-bold uppercase tracking-widest text-slate-400">
                    Users
                  </th>
                  <th className="px-4 py-3 text-right text-[11px] font-bold uppercase tracking-widest text-slate-400 pr-5">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {clients.map((row, idx) => (
                  <Fragment key={row.tenant.id}>
                    <tr
                      className={`border-b border-slate-50 hover:bg-slate-50/80 transition-colors cursor-pointer ${
                        expandedId === row.tenant.id ? "bg-red-50/40" : ""
                      }`}
                      onClick={() => toggleExpand(row.tenant.id)}
                    >
                      <td className="px-4 py-3">
                        <div
                          className={`transition-transform duration-200 text-slate-400 ${
                            expandedId === row.tenant.id ? "rotate-180" : ""
                          }`}
                        >
                          <ChevronDown className="h-4 w-4" />
                        </div>
                      </td>

                      {/* Company */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-xl bg-brand-600 flex items-center justify-center text-xs font-black text-white shadow-sm shrink-0">
                            {row.tenant.name?.[0]?.toUpperCase() || "?"}
                          </div>
                          <span className="font-semibold text-slate-900">
                            {row.tenant.name}
                          </span>
                        </div>
                      </td>

                      {/* Admin name */}
                      <td className="px-4 py-3 text-slate-700 font-medium">
                        {row.primary_admin?.name || (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Admin email */}
                      <td className="px-4 py-3">
                        {row.primary_admin?.email ? (
                          <a
                            href={`mailto:${row.primary_admin.email}`}
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center gap-1.5 text-brand-600 hover:underline text-xs font-medium"
                          >
                            <Mail className="h-3.5 w-3.5 shrink-0" />
                            {row.primary_admin.email}
                          </a>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Projects count */}
                      <td className="px-4 py-3 text-center">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">
                          <FolderKanban className="h-3 w-3" />
                          {row.project_count ?? 0}
                        </span>
                      </td>

                      {/* Users count */}
                      <td className="px-4 py-3 text-center">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">
                          <Users className="h-3 w-3" />
                          {row.user_count ?? 0}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3 text-right pr-5">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={(e) => handleEditClick(e, row)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-all"
                            title="Edit Organization"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={(e) => handleDeleteClick(e, row)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-all"
                            title="Delete Organization"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {/* Expanded projects row */}
                    {expandedId === row.tenant.id && (
                      <tr className="border-b border-slate-100 bg-slate-50/60">
                        <td colSpan={7} className="px-6 py-4">
                          <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-3">
                            Projects — {row.tenant.name}
                          </p>
                          {expandLoading ? (
                            <div className="flex items-center gap-2 text-slate-500 py-2">
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span className="text-sm">Loading projects…</span>
                            </div>
                          ) : expandedProjects.length === 0 ? (
                            <p className="text-sm text-slate-500 py-1">
                              No projects in this organization.
                            </p>
                          ) : (
                            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
                              <table className="min-w-full text-xs">
                                <thead className="bg-slate-50">
                                  <tr>
                                    <th className="text-left px-4 py-2 font-bold uppercase tracking-widest text-slate-400 text-[11px]">
                                      Project
                                    </th>
                                    <th className="text-left px-4 py-2 font-bold uppercase tracking-widest text-slate-400 text-[11px]">
                                      Status
                                    </th>
                                    <th className="text-left px-4 py-2 font-bold uppercase tracking-widest text-slate-400 text-[11px]">
                                      Created
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {expandedProjects.map((p) => (
                                    <tr key={p.id} className="hover:bg-slate-50">
                                      <td className="px-4 py-2.5 font-semibold text-slate-800">
                                        {p.title}
                                      </td>
                                      <td className="px-4 py-2.5">
                                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-medium">
                                          {prettyStatus(p.status)}
                                        </span>
                                      </td>
                                      <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">
                                        {p.created_at
                                          ? new Date(p.created_at).toLocaleDateString()
                                          : "—"}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setShowEditModal(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="font-bold text-slate-900">Edit Organization</h3>
              <button onClick={() => setShowEditModal(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Organization Name
                </label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-600/20 focus:border-brand-600 outline-none transition-all font-semibold"
                    placeholder="Enter organization name"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Primary Admin Name
                  </label>
                  <div className="relative">
                    <Users className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={editAdminName}
                      onChange={(e) => setEditAdminName(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-600/20 focus:border-brand-600 outline-none transition-all"
                      placeholder="Admin Name"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Primary Admin Email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      value={editAdminEmail}
                      onChange={(e) => setEditAdminEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-600/20 focus:border-brand-600 outline-none transition-all"
                      placeholder="admin@email.com"
                    />
                  </div>
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-slate-50/50 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                onClick={() => setShowEditModal(false)}
                className="px-4 py-2 text-sm font-bold text-slate-600 hover:text-slate-900 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleUpdate}
                disabled={editLoading}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-brand-600 text-white text-sm font-bold shadow-md hover:bg-red-600 transition-all disabled:opacity-50"
              >
                {editLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setShowDeleteModal(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 text-center">
              <div className="w-14 h-14 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4">
                <AlertTriangle className="h-7 w-7 text-red-600" />
              </div>
              <h3 className="text-lg font-black text-slate-900 mb-2">Delete Organization?</h3>
              <p className="text-sm text-slate-500 leading-relaxed">
                Are you sure you want to delete <span className="font-bold text-slate-900">{deletingClient?.tenant.name}</span>? 
                This action is irreversible and will permanently remove all associated users, projects, and data.
              </p>
            </div>
            <div className="px-6 py-4 bg-slate-50/50 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 text-sm font-bold text-slate-600 hover:text-slate-900 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={deleteLoading}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-red-600 text-white text-sm font-bold shadow-md hover:bg-red-700 transition-all disabled:opacity-50"
              >
                {deleteLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
