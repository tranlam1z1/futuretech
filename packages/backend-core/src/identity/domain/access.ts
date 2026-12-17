export const ROLES = [
  'DIRECTOR',
  'BRANCH_MANAGER',
  'MARKETING',
  'ADMISSIONS',
  'CUSTOMER_CARE',
  'ACADEMIC',
  'ACCOUNTANT',
  'TEACHER',
  'TEACHING_ASSISTANT',
  'EDITOR',
  'PARENT',
  'STUDENT',
  'ADMIN',
] as const;
export type Role = (typeof ROLES)[number];

export type Permission =
  | 'users:read'
  | 'users:manage'
  | 'branches:read'
  | 'branches:manage'
  | 'audit:read'
  | 'students:read'
  | 'students:manage'
  | 'curriculum:read'
  | 'curriculum:author'
  | 'curriculum:manage'
  | 'integrations:manage'
  /** Dashboard and business reports: leads, capacity, renewals. Scope follows the grant's branch. */
  | 'reports:read'
  /** Tuition: `read` sees contracts and receipts, `manage` writes prices, contracts and receipts, `refund` records money paid back. */
  | 'finance:read'
  | 'finance:manage'
  | 'finance:refund'
  /** Admissions: leads of the branch. `work` records contact and moves steps; `assign` reassigns and merges. */
  | 'leads:read'
  | 'leads:work'
  | 'leads:assign'
  /** Public website: `author` writes drafts, `publish` makes them visible and edits site settings. */
  | 'cms:read'
  /** Quizzes, projects, grades of a class: its academic staff and its main teacher. Certificates need `classes:manage`. */
  | 'assessment:work'
  | 'cms:author'
  | 'cms:publish'
  | 'classes:read'
  | 'classes:manage'
  /** Complaints and feedback of a branch. */
  | 'support:work'
  /** Marketing campaigns and their cost. */
  | 'campaigns:manage'
  /** Robot kits and other equipment of a branch. */
  | 'inventory:manage'
  /** Staff profiles and approving timesheets: organisation-wide. */
  | 'hr:manage'
  /** Teachers and assistants: the classes they are assigned to, not the whole branch. */
  | 'schedule:own'
  | 'attendance:record'
  /** Parent portal: only children with a verified link. */
  | 'children:read'
  /** Student portal: only the own profile. */
  | 'self:read';

const CURRICULUM: readonly Permission[] = [
  'curriculum:read',
  'curriculum:author',
  'curriculum:manage',
];
const CLASSES: readonly Permission[] = ['classes:read', 'classes:manage'];
const CMS_AUTHOR: readonly Permission[] = ['cms:read', 'cms:author'];
const LEADS: readonly Permission[] = ['leads:read', 'leads:work', 'leads:assign'];
const FINANCE: readonly Permission[] = ['finance:read', 'finance:manage', 'finance:refund'];
const STUDENT_STAFF: readonly Permission[] = ['students:read', 'students:manage'];

export interface Grant {
  role: Role;
  /** `null` means the whole organisation. */
  branchId: string | null;
}

/** Deny by default: a role that is not listed can do nothing (PRD §5). */
const ROLE_PERMISSIONS: Partial<Record<Role, readonly Permission[]>> = {
  ADMIN: [
    'users:read',
    'users:manage',
    'branches:read',
    'branches:manage',
    'audit:read',
    ...STUDENT_STAFF,
    ...CURRICULUM,
    ...CLASSES,
    'attendance:record',
    'integrations:manage',
    'reports:read',
    ...FINANCE,
    ...LEADS,
    ...CMS_AUTHOR,
    'cms:publish',
    'assessment:work',
    'support:work',
    'campaigns:manage',
    'inventory:manage',
    'hr:manage',
  ],
  DIRECTOR: [
    'users:read',
    'branches:read',
    'audit:read',
    'students:read',
    'curriculum:read',
    'classes:read',
    'leads:read',
    'reports:read',
    'finance:read',
  ],
  BRANCH_MANAGER: [
    'users:read',
    'branches:read',
    ...STUDENT_STAFF,
    ...CLASSES,
    ...LEADS,
    'reports:read',
    ...FINANCE,
    'assessment:work',
    'support:work',
    'inventory:manage',
  ],
  ACCOUNTANT: ['branches:read', 'classes:read', 'finance:read', 'finance:manage'],
  ADMISSIONS: ['branches:read', ...STUDENT_STAFF, 'leads:read', 'leads:work', 'support:work'],
  // D-065 (B4): reads class schedules too, to answer families; still no leads or money.
  CUSTOMER_CARE: ['branches:read', 'students:read', 'classes:read', 'support:work'],
  MARKETING: ['leads:read', 'reports:read', ...CMS_AUTHOR, 'campaigns:manage'],
  EDITOR: [...CMS_AUTHOR],
  ACADEMIC: [
    'branches:read',
    ...STUDENT_STAFF,
    ...CURRICULUM,
    ...CLASSES,
    'attendance:record',
    'assessment:work',
    'support:work',
    'inventory:manage',
  ],
  TEACHER: [
    'curriculum:read',
    'curriculum:author',
    'schedule:own',
    'attendance:record',
    'assessment:work',
  ],
  TEACHING_ASSISTANT: ['curriculum:read', 'schedule:own', 'attendance:record'],
  PARENT: ['children:read'],
  STUDENT: ['self:read'],
};

const ORG_ONLY: readonly Role[] = ['DIRECTOR', 'ADMIN', 'PARENT', 'STUDENT'];
const BRANCH_OPTIONAL: readonly Role[] = ['MARKETING', 'EDITOR'];

export function permissionsOf(grants: readonly Grant[]): Permission[] {
  return [...new Set(grants.flatMap((grant) => ROLE_PERMISSIONS[grant.role] ?? []))];
}

/** Which branches a permission reaches: every one, a list, or none at all. */
export function branchScope(
  grants: readonly Grant[],
  permission: Permission,
): 'all' | string[] | null {
  const holders = grants.filter((g) => ROLE_PERMISSIONS[g.role]?.includes(permission));
  if (holders.length === 0) return null;
  if (holders.some((g) => g.branchId === null)) return 'all';
  return [...new Set(holders.map((g) => g.branchId as string))];
}

export function grantProblem({ role, branchId }: Grant): string | null {
  if (ORG_ONLY.includes(role) && branchId !== null) return 'Vai trò này không gắn với cơ sở';
  if (!ORG_ONLY.includes(role) && !BRANCH_OPTIONAL.includes(role) && branchId === null) {
    return 'Vai trò này cần chọn cơ sở';
  }
  return null;
}

export type Step = 'PASSWORD_CHANGE';

/** What a signed-in session still has to do before it is allowed to work. */
export function nextStep(state: { mustChangePassword: boolean }): Step | null {
  return state.mustChangePassword ? 'PASSWORD_CHANGE' : null;
}
