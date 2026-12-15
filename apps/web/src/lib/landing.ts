const STAFF = ['users:read', 'branches:read', 'audit:read', 'students:read', 'curriculum:read'];

/** Where a finished sign-in belongs. Staff work comes first for a teacher who is also a parent. */
export function landingFor(permissions: string[]): string {
  if (permissions.some((p) => STAFF.includes(p))) return '/staff';
  if (permissions.includes('children:read')) return '/parent';
  if (permissions.includes('self:read')) return '/student';
  return '/staff';
}
