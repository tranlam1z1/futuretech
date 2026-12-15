import type { Db, RequestMeta } from './context.js';

export interface AuditEntry {
  actorId?: string | null;
  action: string;
  objectType: string;
  objectId?: string | null;
  branchId?: string | null;
  /** Names of fields, roles or flags. Never credentials, contact details or free text. */
  data?: Record<string, string | number | boolean | null | string[]>;
}

/** Call with the transaction of the change itself, so neither exists without the other. */
export async function recordAudit(db: Db, meta: RequestMeta, entry: AuditEntry): Promise<void> {
  await db.auditEvent.create({ data: { ...entry, ...meta } });
}
