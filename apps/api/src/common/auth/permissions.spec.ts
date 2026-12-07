import { ADMIN_ROLES, ALL_PERMISSIONS, hasPermission, permissionsFor, roleCatalog } from './permissions';

describe('staff permissions', () => {
  it('Super Admin has everything; no role has a permission missing from the full list', () => {
    expect(permissionsFor(['Super Admin']).sort()).toEqual([...ALL_PERMISSIONS].sort());
    for (const r of ADMIN_ROLES) for (const p of permissionsFor([r])) expect(ALL_PERMISSIONS).toContain(p);
  });
  it('key separations hold', () => {
    expect(hasPermission(['Finance'], 'documents.view')).toBe(false);
    expect(hasPermission(['Verification'], 'finance.read')).toBe(false);
    expect(hasPermission(['Analytics'], 'pii.view')).toBe(false);
    expect(hasPermission(['Operations'], 'config.edit')).toBe(false); // country money rules: Super Admin only
    expect(hasPermission(['Support'], 'jobs.manage')).toBe(true);
    expect(hasPermission(['Safety'], 'safety.manage')).toBe(true);
    expect(hasPermission([], 'dashboard.view')).toBe(false);
  });
  it('role catalog lists every role with permissions for the staff UI', () => {
    const catalog = roleCatalog();
    expect(catalog.map((r) => r.id)).toEqual([...ADMIN_ROLES]);
    expect(catalog.find((r) => r.id === 'Super Admin')?.permissions).toEqual(ALL_PERMISSIONS);
    for (const role of catalog) {
      expect(role.description.length).toBeGreaterThan(10);
      expect(role.permissions.length).toBeGreaterThan(0);
    }
  });
});
