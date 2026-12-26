import { normalizeTenantRole } from './roleDisplay';

/** Coordinators: may create/edit subtasks on any parent task. */
const SUBTASK_COORDINATOR_ROLES = new Set([
  'PROJECT_MANAGER',
  'scrum_master',
  'COMPANY_ADMIN',
]);

/**
 * Subtask create/edit: allowed for PM, Scrum Master, Company Admin always; otherwise
 * only if the actor's role matches the parent task "lane" (assignee role, or creator
 * role when unassigned).
 *
 * @param {object|null|undefined} user
 * @param {string|null|undefined} parentLaneRole - role of assignee, or of creator if unassigned
 */
export function canManageSubtasksForParentLane(user, parentLaneRole) {
  const r = normalizeTenantRole(user?.role);
  if (SUBTASK_COORDINATOR_ROLES.has(r)) return true;
  const lane = parentLaneRole != null && parentLaneRole !== ''
    ? normalizeTenantRole(parentLaneRole)
    : null;
  if (!lane) return false;
  if (lane === 'developer' && r === 'developer') return true;
  if (lane === 'tester' && r === 'tester') return true;
  if (lane === 'product_owner' && r === 'product_owner') return true;
  if (lane === 'scrum_master' && r === 'scrum_master') return true;
  if (lane === 'PROJECT_MANAGER' && r === 'PROJECT_MANAGER') return true;
  if (lane === 'COMPANY_ADMIN' && r === 'COMPANY_ADMIN') return true;
  return false;
}

/** QA role: may add/edit/view but must not delete tenant-owned records. */
export function isTesterUser(user) {
  return normalizeTenantRole(user?.role) === 'tester';
}

/** Matches backend `require_delete_eligible` (subtasks, etc.): not tester or Scrum Master. */
export function canTenantUserDelete(user) {
  const role = normalizeTenantRole(user?.role);
  if (role === 'tester' || role === 'scrum_master') return false;
  return true;
}

/** Delete bug record: operational QA (tester) only. */
export function canDeleteBugRecord(user) {
  return normalizeTenantRole(user?.role) === 'tester';
}

/** Create / edit / verify / upload bug content in the QA module (tester only). */
export function canOperateQaBugs(user) {
  return normalizeTenantRole(user?.role) === 'tester';
}
