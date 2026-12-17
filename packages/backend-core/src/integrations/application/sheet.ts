import type { IdentityContext } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { DomainError } from '../../identity/domain/errors.js';

const invalid = (message: string) => new DomainError('validation', 'VALIDATION', message);
const MAX_BYTES = 1_000_000;
const MAX_HOPS = 3;

/** Only Google is ever contacted, so a pasted link cannot reach anything else. */
export function isSheetAddress(url: URL, first: boolean): boolean {
  if (url.protocol !== 'https:' || url.port || url.username || url.password) return false;
  if (url.hostname === 'docs.google.com') return url.pathname.startsWith('/spreadsheets/');
  return !first && url.hostname.endsWith('.googleusercontent.com');
}

/** Follows Google's redirects by hand, checking every address, and stops at the size limit. */
export async function downloadSheet(link: string, fetcher: typeof fetch = fetch): Promise<string> {
  let url = URL.canParse(link) ? new URL(link) : null;
  for (let hop = 0; url && hop <= MAX_HOPS; hop += 1) {
    if (!isSheetAddress(url, hop === 0)) break;
    const response = await fetcher(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
    });
    const next = response.headers.get('location');
    if (response.status >= 300 && response.status < 400 && next) {
      url = new URL(next, url);
      continue;
    }
    if (!response.ok || !response.headers.get('content-type')?.startsWith('text/csv')) {
      throw invalid('Không đọc được CSV. Trong Google Sheets chọn Xuất bản lên web, dạng CSV');
    }
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of response.body!) {
      size += chunk.byteLength;
      if (size > MAX_BYTES) throw invalid('Trang tính quá lớn (tối đa 1 MB)');
      chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString('utf8');
  }
  throw invalid('Chỉ nhận liên kết CSV của Google Sheets (docs.google.com/spreadsheets/…)');
}

export async function readSheet(ctx: IdentityContext, actor: Actor, link: string) {
  requireScope(actor, 'integrations:manage');
  return { text: await downloadSheet(link) };
}
