import { type ApiEnv, DomainError } from '@futuretech/backend-core';
import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ENV } from '../env.token.js';
import { Dependencies } from '../infra/dependencies.js';
import type { ApiRequest } from './request-context.js';

const tooMany = () =>
  new DomainError('rate_limited', 'RATE_LIMITED', 'Thao tác quá nhanh, vui lòng thử lại sau');

/** Fixed windows in Redis, counted before the attempt so parallel requests cannot slip through. */
@Injectable()
export class RateLimiter {
  constructor(@Inject(Dependencies) private readonly dependencies: Dependencies) {}

  /** `onFirstRefusal` runs once per window, so an attack cannot flood the audit log. */
  async hit(
    key: string,
    limit: number,
    windowSeconds: number,
    onFirstRefusal?: () => Promise<void>,
  ): Promise<void> {
    const results = await this.dependencies.redis
      .multi()
      .incr(`rl:${key}`)
      .expire(`rl:${key}`, windowSeconds, 'NX')
      .exec();
    const count = results?.[0]?.[1];
    if (typeof count !== 'number') throw new Error('Rate limit counter unavailable');
    if (count === limit + 1) await onFirstRefusal?.();
    if (count > limit) throw tooMany();
  }

  async reset(...keys: string[]): Promise<void> {
    await this.dependencies.redis.del(...keys.map((key) => `rl:${key}`));
  }
}

/** Flood protection for every route. Fails open: credential checks fail closed on their own. */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly logger = new Logger(RateLimitGuard.name);

  constructor(
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
    @Inject(ENV) private readonly env: ApiEnv,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<ApiRequest>();
    if (req.path.startsWith('/api/v1/health')) return true;
    try {
      await this.limiter.hit(`all:${req.ip}`, this.env.RATE_LIMIT_PER_MINUTE, 60);
    } catch (error) {
      if (error instanceof DomainError) throw error;
      this.logger.warn({ err: error }, 'rate limiter unavailable');
    }
    return true;
  }
}
