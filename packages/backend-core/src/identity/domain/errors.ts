export type ErrorKind =
  'validation' | 'unauthenticated' | 'forbidden' | 'not_found' | 'conflict' | 'rate_limited';

/** A refusal whose message is safe to show to the caller. */
export class DomainError extends Error {
  constructor(
    readonly kind: ErrorKind,
    readonly code: string,
    message: string,
    /** Extra facts the caller is allowed to see. */
    readonly details: unknown[] = [],
  ) {
    super(message);
  }
}
