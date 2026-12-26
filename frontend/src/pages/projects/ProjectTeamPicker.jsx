import React, { useState, useEffect } from 'react';
import { authAPI } from '../../services/api';
import { formatRoleLabel } from '../../utils/roleDisplay';
import { UserPlus, Eye } from 'lucide-react';
import TeamCreateModal from '../../components/TeamCreateModal';

/** Multi-select list of tenant teams for project create/edit, with inline team creation. */
export default function ProjectTeamPicker({
  teams,
  selectedTeamIds,
  onToggle,
  onTeamCreated,
  onRefreshTeams,
  loading = false,
}) {
  const [showAddTeam, setShowAddTeam] = useState(false);
  const [users, setUsers] = useState([]);

  const loadUsers = () => {
    authAPI
      .getUsers()
      .then((res) => setUsers(res.data || []))
      .catch(() => setUsers([]));
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const memberLabel = (team) => {
    const ids = team.member_user_ids || [];
    if (!ids.length) return 'No members yet';
    const parts = ids
      .map((id) => {
        const u = users.find((x) => Number(x.id) === Number(id));
        if (!u) return null;
        return `${u.name} (${formatRoleLabel(u.role, { isSuperAdmin: !!u.is_super_admin })})`;
      })
      .filter(Boolean);
    if (parts.length) return parts.join(' · ');
    return `${ids.length} member${ids.length === 1 ? '' : 's'}`;
  };

  const handleTeamCreated = async (team) => {
    loadUsers();
    await onTeamCreated?.(team);
    setShowAddTeam(false);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] text-slate-500 flex-1">
          Project owner is always included. Selected teams expand to all their members for project
          access.
        </p>
        <button
          type="button"
          onClick={() => setShowAddTeam(true)}
          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 transition-colors"
        >
          <UserPlus className="h-3.5 w-3.5" />
          Add team
        </button>
      </div>

      {loading ? (
        <p className="text-xs text-slate-500">Loading teams…</p>
      ) : !teams.length ? (
        <div className="text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl px-3 py-4 text-center">
          No teams yet. Click <strong>Add team</strong> to create one and assign members.
        </div>
      ) : (
        <div className="max-h-52 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
          {teams.map((team) => {
            const selected = selectedTeamIds.includes(Number(team.id));
            return (
              <div
                key={team.id}
                className={`flex items-start gap-2 px-3 py-2.5 hover:bg-slate-50 ${selected ? 'bg-orange-50/40' : ''}`}
              >
                <label className="flex items-start gap-3 flex-1 min-w-0 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => onToggle(team.id)}
                    className="rounded border-slate-300 text-brand-600 focus:ring-brand-600 mt-0.5"
                  />
                  <span className="flex-1 min-w-0">
                    <span className="text-sm font-semibold text-slate-800 block truncate">
                      {team.name}
                    </span>
                    <span className="text-[11px] text-slate-500 block leading-relaxed">
                      {memberLabel(team)}
                    </span>
                  </span>
                </label>
              </div>
            );
          })}
        </div>
      )}

      {selectedTeamIds.length > 0 && (
        <p className="text-[11px] font-semibold text-brand-600">
          {selectedTeamIds.length} team{selectedTeamIds.length === 1 ? '' : 's'} selected for this project
        </p>
      )}

      <TeamCreateModal
        open={showAddTeam}
        onClose={() => setShowAddTeam(false)}
        onCreated={handleTeamCreated}
      />
    </div>
  );
}
