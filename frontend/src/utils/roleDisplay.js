/**
 * Human-readable role labels for the UI. Backend keeps underscored enums
 * (SUPER_ADMIN, COMPANY_ADMIN, scrum_master, …).
 *
 * @param {string|null|undefined} role
 * @param {{ isSuperAdmin?: boolean }} [opts]
 */
export function formatRoleLabel(role, opts = {}) {
  const { isSuperAdmin = false } = opts;
  const r = role == null || role === "" ? "" : String(role).trim();

  const slug = r === "SUPER_ADMIN" || isSuperAdmin ? "SUPER_ADMIN" : r;
  if (!slug) return "";

  return slug
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

/** Normalize role for comparisons (string, serialized enum, or legacy uppercase names). */
export function normalizeTenantRole(role) {
  if (role == null || role === "") return "";
  let raw;
  if (typeof role === "string") {
    raw = role.trim();
  } else if (typeof role === "object") {
    const v = role.value ?? role.name;
    if (v == null || v === "") return "";
    raw = String(v).trim();
  } else {
    raw = String(role).trim();
  }
  const legacy = {
    SCRUM_MASTER: "scrum_master",
    PRODUCT_OWNER: "product_owner",
    PROJECT_MANAGER: "PROJECT_MANAGER",
    COMPANY_ADMIN: "COMPANY_ADMIN",
    DEVELOPER: "developer",
    TESTER: "tester",
    CLIENT: "client",
  };
  const upper = raw.toUpperCase().replace(/\s+/g, "_");
  if (legacy[upper] != null) return legacy[upper];
  if (legacy[raw] != null) return legacy[raw];
  return raw;
}

/**
 * Bug module permissions by role — order matches product matrix (Role column top → bottom).
 */
export const BUG_PERMISSION_MATRIX_ROWS = [
  { roleLabel: 'Company Admin', permissions: 'View' },
  { roleLabel: 'Project Manager', permissions: 'View' },
  { roleLabel: 'Product Owner', permissions: 'View' },
  { roleLabel: 'Scrum Master', permissions: 'View' },
  { roleLabel: 'Developer', permissions: 'View · workflow (fix / start / dev comment)' },
  { roleLabel: 'Tester (QA)', permissions: 'Create · View · Edit · Delete · Upload · Verify' },
];
