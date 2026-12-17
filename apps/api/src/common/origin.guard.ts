import { type ApiEnv, DomainError } from '@futuretech/backend-core';
import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { ENV } from '../env.token.js';
import type { ApiRequest } from './request-context.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** CSRF protection: a browser always names the page that sends a mutation. */
@Injectable()
export class OriginGuard implements CanActivate {
  private readonly allowed: string;

  constructor(@Inject(ENV) env: ApiEnv) {
    this.allowed = new URL(env.APP_ORIGIN).origin;
  }

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<ApiRequest>();
    // The open API is called server to server with a key; it never reads the session cookie.
    if (req.path.startsWith('/api/v1/open/')) return true;
    if (SAFE_METHODS.has(req.method) || req.headers.origin === this.allowed) return true;
    throw new DomainError('forbidden', 'BAD_ORIGIN', 'Yêu cầu đến từ nguồn không được phép');
  }
}
