import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { teamsAPI, authAPI } from '../services/api';
import { formatRoleLabel } from '../utils/roleDisplay';
import { X, Loader2, Search, Users } from 'lucide-react';
import toast from 'react-hot-toast';

const inputCls =
  'w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-brand-600 focus:ring-1 focus:ring-brand-600';
const labelCls =
  'block text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5';

/** Create a team with optional member allocation (shared by Users + Project modals). */
export default function TeamCreateModal({ open, onClose, onCreated }) {
  const [newTeamName, setNewTeamName] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setNewTeamName('');
    setSelectedUserIds([]);
    setUserSearch('');
    setError('');
    setUsersLoading(true);
    authAPI
      .getUsers()
      .then((res) => setUsers(res.data || []))
      .catch(() => setUsers([]))
      .finally(() => setUsersLoading(false));
  }, [open]);

  if (!open) return null;

  const toggleUser = (id) => {
    const n = Number(id);
    setSelectedUserIds((prev) =>
      prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]
    );
  };

  const assignableUsers = users.filter(
    (u) => !u.is_super_admin && u.role !== 'SUPER_ADMIN'
  );

  const filteredUsers = assignableUsers.filter((u) => {
    if (!userSearch.trim()) return true;
    const q = userSearch.toLowerCase();
    return (
      u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q)
    );
  });

  const createTeam = async () => {
    if (!newTeamName.trim() || creating) return;
    setError('');
    setCreating(true);
    try {
      const res = await teamsAPI.create({
        name: newTeamName.trim(),
        description: null,
        member_user_ids: selectedUserIds.map((id) => Number(id)).filter(Boolean),
      });
      const created = res.data;
      toast.success(`Team "${created.name}" created`);
      if (onCreated) {
        await onCreated(created);
      }
      onClose?.();
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.detail || 'Failed to create team');
    } finally {
      setCreating(false);
    }
  };

  const modal = (
    <div
      className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-[60] p-4"
      onClick={(e) => e.stopPropagation()}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 flex-shrink-0">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-brand-600 flex items-center justify-center">
              <Users className="w-3.5 h-3.5 text-white" />
            </div>
            <h3 className="font-bold text-slate-900 text-base">New Team</h3>
          </div>
          <button
            type="button"
            onClick={() => !creating && onClose?.()}
            disabled={creating}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col flex-1 min-h-0">
          <div className="overflow-y-auto px-5 py-4 space-y-3 flex-1">
            {error && (
              <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs">
                {error}
              </div>
            )}

            <div>
              <label className={labelCls}>Team name *</label>
              <input
                type="text"
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                className={inputCls}
                placeholder="e.g. Backend Team"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    createTeam();
                  }
                }}
                autoFocus
              />
            </div>

            <div>
              <label className={labelCls}>
                Members ({selectedUserIds.length} selected)
              </label>
              <div className="relative mb-2">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search users…"
                  className="w-full pl-8 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:outline-none focus:border-brand-600 focus:bg-white"
                />
              </div>

              {usersLoading ? (
                <p className="text-xs text-slate-500 py-4 text-center">Loading users…</p>
              ) : filteredUsers.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-xl">
                  No users match your search
                </p>
              ) : (
                <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                  {filteredUsers.map((u) => (
                    <label
                      key={u.id}
                      className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={selectedUserIds.includes(Number(u.id))}
                        onChange={() => toggleUser(u.id)}
                        className="rounded border-slate-300 text-brand-600 focus:ring-brand-600"
                      />
                      <span className="flex-1 min-w-0">
                        <span className="text-sm font-medium text-slate-800 block truncate">
                          {u.name}
                        </span>
                        <span className="text-[11px] text-slate-500 block truncate">
                          {u.email}
                          {u.team_name ? ` · ${u.team_name}` : ''}
                        </span>
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                        {formatRoleLabel(u.role, {
                          isSuperAdmin: !!u.is_super_admin,
                        })}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-100 bg-slate-50 flex-shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={creating}
              className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={createTeam}
              disabled={creating || !newTeamName.trim()}
              className="px-4 py-2 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-xl disabled:opacity-50 transition-colors inline-flex items-center gap-2"
            >
              {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {creating ? 'Creating…' : 'Create team'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
