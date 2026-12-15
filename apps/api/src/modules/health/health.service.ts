import { type DependencyName, dependencyNames, type Readiness } from '@futuretech/contracts';
import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

export const PROBES = Symbol('PROBES');
/** Resolves when the dependency answers. */
export type Probes = Record<DependencyName, () => Promise<unknown>>;

const TIMEOUT_MS = 2_000;

async function withTimeout(work: Promise<unknown>, ms: number): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      work,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Timed out after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(@Inject(PROBES) private readonly probes: Probes) {}

  async readiness(): Promise<Readiness> {
    const results = await Promise.all(
      dependencyNames.map(async (dependency) => {
        try {
          await withTimeout(this.probes[dependency](), TIMEOUT_MS);
          return { dependency, status: 'up' as const };
        } catch (err) {
          // The reason stays in the log: it can contain hostnames.
          this.logger.warn({ err, dependency }, 'readiness probe failed');
          return { dependency, status: 'down' as const };
        }
      }),
    );
    if (results.some((r) => r.status === 'down')) {
      throw new ServiceUnavailableException({ details: results });
    }
    return { status: 'ok', checks: { database: 'up', redis: 'up', storage: 'up' } };
  }
}
