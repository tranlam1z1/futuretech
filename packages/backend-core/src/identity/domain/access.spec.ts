import { describe, expect, test } from 'vitest';
import {
  branchScope,
  type Grant,
  grantProblem,
  nextStep,
  permissionsOf,
  requiresMfa,
  ROLES,
} from './access.js';

const at = (role: Grant['role'], branchId: string | null = null): Grant => ({ role, branchId });

describe('permissions', () => {
  test('only ADMIN manages accounts and branches', () => {
    for (const role of ROLES) {
      const manage = permissionsOf([at(role, 'b1')]).filter((p) =>
        /^(users|branches):manage$/.test(p),
      );
      expect(manage).toEqual(role === 'ADMIN' ? ['users:manage', 'branches:manage'] : []);
    }
  });

  test('a role without F01 duties gets nothing', () => {
    expect(permissionsOf([at('CUSTOMER_CARE', 'b1')])).toEqual([]);
  });

  test('a branch manager is limited to their branches', () => {
    const grants = [at('BRANCH_MANAGER', 'b1'), at('BRANCH_MANAGER', 'b2'), at('TEACHER', 'b3')];
    expect(branchScope(grants, 'users:read')).toEqual(['b1', 'b2']);
    expect(branchScope(grants, 'users:manage')).toBeNull();
  });

  test('an org-wide grant covers every branch', () => {
    expect(branchScope([at('DIRECTOR')], 'users:read')).toBe('all');
  });
});

describe('student records (F02)', () => {
  test('front office and academic staff manage students of their branches', () => {
    for (const role of ['BRANCH_MANAGER', 'ADMISSIONS', 'ACADEMIC'] as const) {
      expect(permissionsOf([at(role, 'b1')])).toContain('students:manage');
      expect(branchScope([at(role, 'b1')], 'students:manage')).toEqual(['b1']);
    }
  });

  test('the director only reads; teachers and accountants get nothing yet', () => {
    expect(permissionsOf([at('DIRECTOR')])).toContain('students:read');
    expect(permissionsOf([at('DIRECTOR')])).not.toContain('students:manage');
    for (const role of ['TEACHER', 'ACCOUNTANT', 'CUSTOMER_CARE', 'MARKETING'] as const) {
      expect(permissionsOf([at(role, 'b1')])).not.toContain('students:read');
    }
  });

  test('parents and students get only their own portal', () => {
    expect(permissionsOf([at('PARENT')])).toEqual(['children:read']);
    expect(permissionsOf([at('STUDENT')])).toEqual(['self:read']);
  });
});

describe('curriculum (F05)', () => {
  test('academic staff and admin run it; teachers write; assistants and director read', () => {
    const of = (role: Grant['role']) =>
      permissionsOf([at(role, 'b1')]).filter((p) => p.startsWith('curriculum:'));
    const all = ['curriculum:read', 'curriculum:author', 'curriculum:manage'];
    expect(of('ACADEMIC')).toEqual(all);
    expect(of('ADMIN')).toEqual(all);
    expect(of('TEACHER')).toEqual(['curriculum:read', 'curriculum:author']);
    expect(of('TEACHING_ASSISTANT')).toEqual(['curriculum:read']);
    expect(of('DIRECTOR')).toEqual(['curriculum:read']);
    for (const role of ['BRANCH_MANAGER', 'ADMISSIONS', 'PARENT', 'STUDENT'] as const) {
      expect(of(role)).toEqual([]);
    }
  });
});

describe('academic (F06)', () => {
  const of = (role: Grant['role'], prefix: string) =>
    permissionsOf([at(role, 'b1')]).filter((p) => p.startsWith(prefix));

  test('academic staff run classes of their branches; the director reads', () => {
    for (const role of ['ADMIN', 'BRANCH_MANAGER', 'ACADEMIC'] as const) {
      expect(of(role, 'classes:')).toEqual(['classes:read', 'classes:manage']);
    }
    expect(of('DIRECTOR', 'classes:')).toEqual(['classes:read']);
    expect(branchScope([at('ACADEMIC', 'b1')], 'classes:manage')).toEqual(['b1']);
  });

  test('teachers and assistants get only their own classes, not the whole branch', () => {
    for (const role of ['TEACHER', 'TEACHING_ASSISTANT'] as const) {
      expect(of(role, 'classes:')).toEqual([]);
      expect(of(role, 'schedule:')).toEqual(['schedule:own']);
    }
  });

  test('attendance is taken by teachers, assistants and academic staff', () => {
    for (const role of ['ADMIN', 'ACADEMIC', 'TEACHER', 'TEACHING_ASSISTANT'] as const) {
      expect(of(role, 'attendance:')).toEqual(['attendance:record']);
    }
    for (const role of ['BRANCH_MANAGER', 'DIRECTOR', 'ADMISSIONS'] as const) {
      expect(of(role, 'attendance:')).toEqual([]);
    }
  });
});

describe('integrations (F08)', () => {
  test('only the administrator approves outside software', () => {
    for (const role of ['ADMIN', 'DIRECTOR', 'BRANCH_MANAGER', 'ACADEMIC', 'TEACHER'] as const) {
      const held = permissionsOf([at(role, 'b1')]).includes('integrations:manage');
      expect(held).toBe(role === 'ADMIN');
    }
  });
});

describe('finance (F07)', () => {
  test('accountants write money records, only managers refund, the director only reads', () => {
    const has = (role: Grant['role'], permission: Parameters<typeof branchScope>[1]) =>
      permissionsOf([at(role, 'b1')]).includes(permission);
    expect(has('ACCOUNTANT', 'finance:manage')).toBe(true);
    expect(has('ACCOUNTANT', 'finance:refund')).toBe(false);
    expect(has('BRANCH_MANAGER', 'finance:refund')).toBe(true);
    expect(has('DIRECTOR', 'finance:read')).toBe(true);
    expect(has('DIRECTOR', 'finance:manage')).toBe(false);
    for (const role of ['TEACHER', 'ADMISSIONS', 'MARKETING', 'ACADEMIC', 'PARENT'] as const) {
      expect(has(role, 'finance:read')).toBe(false);
    }
  });
});

describe('reports (F12)', () => {
  test('only management and marketing read business reports', () => {
    const allowed = ['ADMIN', 'DIRECTOR', 'BRANCH_MANAGER', 'MARKETING'];
    for (const role of ROLES) {
      const held = permissionsOf([at(role, 'b1')]).includes('reports:read');
      expect(held).toBe(allowed.includes(role));
    }
  });
});

describe('leads (F03)', () => {
  const held = (role: Parameters<typeof at>[0], permission: string) =>
    permissionsOf([at(role, 'b1')]).includes(permission as never);

  test.each([
    ['ADMIN', true, true, true],
    ['DIRECTOR', true, false, false],
    ['BRANCH_MANAGER', true, true, true],
    ['ADMISSIONS', true, true, false],
    ['MARKETING', true, false, false],
    ['CUSTOMER_CARE', false, false, false],
    ['ACADEMIC', false, false, false],
    ['TEACHER', false, false, false],
    ['PARENT', false, false, false],
  ] as const)('%s: read %s, work %s, assign %s', (role, read, work, assign) => {
    expect([
      held(role, 'leads:read'),
      held(role, 'leads:work'),
      held(role, 'leads:assign'),
    ]).toEqual([read, work, assign]);
  });
});

describe('website content (F04)', () => {
  const held = (role: Parameters<typeof at>[0], permission: string) =>
    permissionsOf([at(role)]).includes(permission as never);

  test.each([
    ['ADMIN', true, true, true],
    ['EDITOR', true, true, false],
    ['MARKETING', true, true, false],
    ['DIRECTOR', false, false, false],
    ['ADMISSIONS', false, false, false],
    ['TEACHER', false, false, false],
    ['PARENT', false, false, false],
  ] as const)('%s: read %s, author %s, publish %s', (role, read, author, publish) => {
    expect([held(role, 'cms:read'), held(role, 'cms:author'), held(role, 'cms:publish')]).toEqual([
      read,
      author,
      publish,
    ]);
  });
});

describe('grant shape', () => {
  test.each([[at('ADMIN', 'b1')], [at('PARENT', 'b1')], [at('TEACHER')], [at('BRANCH_MANAGER')]])(
    'refuses %j',
    (grant) => {
      expect(grantProblem(grant)).not.toBeNull();
    },
  );

  test.each([[at('ADMIN')], [at('TEACHER', 'b1')], [at('EDITOR')], [at('EDITOR', 'b1')]])(
    'accepts %j',
    (grant) => {
      expect(grantProblem(grant)).toBeNull();
    },
  );
});

describe('sign-in steps', () => {
  const base = { mfaEnabled: false, mfaVerified: false, mustChangePassword: false, grants: [] };

  test('MFA is mandatory for director, admin and accountant only', () => {
    expect(ROLES.filter((role) => requiresMfa([at(role, 'b1')]))).toEqual([
      'DIRECTOR',
      'ACCOUNTANT',
      'ADMIN',
    ]);
  });

  test('order: verify existing MFA, then new password, then enrolment', () => {
    const user = { ...base, mustChangePassword: true, grants: [at('ADMIN')] };
    expect(nextStep({ ...user, mfaEnabled: true })).toBe('MFA_VERIFY');
    expect(nextStep(user)).toBe('PASSWORD_CHANGE');
    expect(nextStep({ ...user, mustChangePassword: false })).toBe('MFA_ENROLL');
    expect(
      nextStep({ ...user, mustChangePassword: false, mfaEnabled: true, mfaVerified: true }),
    ).toBeNull();
  });

  test('no step for an ordinary account', () => {
    expect(nextStep({ ...base, grants: [at('TEACHER', 'b1')] })).toBeNull();
  });
});

describe('assessment (F09)', () => {
  test('grading belongs to teachers and academic staff, never assistants, families or marketing', () => {
    const has = (role: Grant['role']) =>
      permissionsOf([at(role, 'b1')]).includes('assessment:work');
    for (const role of ['ADMIN', 'BRANCH_MANAGER', 'ACADEMIC', 'TEACHER'] as const) {
      expect(has(role)).toBe(true);
    }
    for (const role of [
      'TEACHING_ASSISTANT',
      'PARENT',
      'STUDENT',
      'MARKETING',
      'DIRECTOR',
    ] as const) {
      expect(has(role)).toBe(false);
    }
  });
});
