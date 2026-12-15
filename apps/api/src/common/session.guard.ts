import { type ApiEnv, DomainError, permissionsOf, resolveSession } from '@futuretech/backend-core';
import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ENV } from '../env.token.js';
import { Dependencies } from '../infra/dependencies.js';
import { ACCESS, type AccessRule } from './access.decorators.js';
import { readSessionToken } from './cookie.js';
import type { ApiRequest } from './request-context.js';

const forbidden = (code: string, message: string) => new DomainError('forbidden', code, message);

/** Global guard: a route without an access rule is refused. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(Dependencies) private readonly dependencies: Dependencies,
    @Inject(ENV) private readonly env: ApiEnv,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rule = this.reflector.getAllAndOverride<AccessRule | undefined>(ACCESS, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!rule) throw forbidden('FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này');
    if (rule.kind === 'public') return true;

    const req = context.switchToHttp().getRequest<ApiRequest>();
    const token = readSessionToken(req, this.env);
    const actor = token ? await resolveSession(this.dependencies.identity, token) : null;
    if (!actor) throw new DomainError('unauthenticated', 'UNAUTHENTICATED', 'Vui lòng đăng nhập');
    req.actor = actor;

    const pendingAllowed = rule.kind === 'authenticated' ? rule.pending : [];
    if (actor.step && !pendingAllowed.includes(actor.step)) {
      throw forbidden('STEP_REQUIRED', 'Cần hoàn tất bước đăng nhập trước');
    }
    const held = permissionsOf(actor.grants);
    const wanted =
      rule.kind === 'permission' ? [rule.permission] : rule.kind === 'any' ? rule.permissions : [];
    if (rule.kind !== 'authenticated' && !wanted.some((permission) => held.includes(permission))) {
      throw forbidden('FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này');
    }
    return true;
  }
}
