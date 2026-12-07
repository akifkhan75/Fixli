import type { RbacCatalog, RbacRole } from './api';

/**
 * Fallback role catalogue when GET /admin/v1/rbac is unavailable.
 * Keep in sync with apps/api/src/common/auth/permissions.ts.
 */
export const FALLBACK_ROLES: RbacRole[] = [
  { id: 'Super Admin', description: 'Full access: staff, config, verification reveal, and every other permission.', permissions: [] },
  { id: 'Operations', description: 'Day-to-day ops across users, jobs, projects, safety, disputes, and catalogue (read).', permissions: [] },
  { id: 'Verification', description: 'Review and decide worker identity documents.', permissions: [] },
  { id: 'Support', description: 'Help customers and professionals with jobs, chat, and disputes (read).', permissions: [] },
  { id: 'Safety', description: 'Handle incidents, suspend abusive accounts, moderate reviews.', permissions: [] },
  { id: 'Finance', description: 'Settlements, ledger adjustments, and dispute money decisions.', permissions: [] },
  { id: 'Content', description: 'Edit service catalogue and moderate reviews.', permissions: [] },
  { id: 'Analytics', description: 'Dashboard metrics and AI usage insights.', permissions: [] },
  { id: 'Auditor', description: 'Read-only audit log access.', permissions: [] },
];

export const FALLBACK_RBAC: RbacCatalog = {
  roles: FALLBACK_ROLES,
  permissions: [],
};

export function rolesOrFallback(catalog: RbacCatalog | undefined | null): RbacRole[] {
  return catalog?.roles?.length ? catalog.roles : FALLBACK_ROLES;
}
