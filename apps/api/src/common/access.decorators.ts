import type { Permission, Step } from '@futuretech/backend-core';
import { SetMetadata } from '@nestjs/common';

export const ACCESS = 'access';

export type AccessRule =
  | { kind: 'public' }
  /** Any signed-in account; `pending` lists unfinished sign-in steps that are still allowed. */
  | { kind: 'authenticated'; pending: Step[] }
  | { kind: 'permission'; permission: Permission }
  /** Holding any one of these is enough. */
  | { kind: 'any'; permissions: Permission[] };

const rule = (value: AccessRule) => SetMetadata(ACCESS, value);

export const Public = () => rule({ kind: 'public' });
export const Authenticated = (options: { pending?: Step[] } = {}) =>
  rule({ kind: 'authenticated', pending: options.pending ?? [] });
export const Require = (permission: Permission) => rule({ kind: 'permission', permission });

export const RequireAny = (...permissions: Permission[]) => rule({ kind: 'any', permissions });
