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
      const manage = permissionsOf([at(role, 'b1')]).filter((p) => p.endsWith(':manage'));
      expect(manage).toEqual(role === 'ADMIN' ? ['users:manage', 'branches:manage'] : []);
    }
  });

  test('a role without F01 duties gets nothing', () => {
    expect(permissionsOf([at('TEACHER', 'b1'), at('PARENT')])).toEqual([]);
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
