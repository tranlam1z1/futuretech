/** Permissions that belong to the staff area, as opposed to a teacher's or a family's. */
const STAFF = [
  'users:read',
  'branches:read',
  'audit:read',
  'students:read',
  'classes:read',
  'leads:read',
  'cms:read',
];

export const isStaff = (permissions: string[]): boolean =>
  permissions.some((p) => STAFF.includes(p));

/** Staff pages also open to teachers who only write lessons. */
export const mayUseStaffArea = (permissions: string[]): boolean =>
  isStaff(permissions) || permissions.includes('curriculum:read');

/** Where a finished sign-in belongs. Staff work comes first for someone who is also a parent. */
export function landingFor(permissions: string[]): string {
  if (isStaff(permissions)) return '/staff';
  if (permissions.includes('schedule:own')) return '/teacher';
  if (permissions.includes('children:read')) return '/parent';
  if (permissions.includes('self:read')) return '/student';
  return '/staff';
}
