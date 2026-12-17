import { DomainError } from '../../identity/domain/errors.js';

const MIN_SCORE = 0.5;

/**
 * reCAPTCHA v3, only when a secret is configured. If Google cannot be reached the form is
 * still taken: the rate limit and the trap field remain, and a family's request is not lost.
 */
export async function requireHuman(
  secret: string | undefined,
  token: string | undefined,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  if (!secret) return;
  const refused = new DomainError(
    'validation',
    'VALIDATION',
    'Không xác minh được yêu cầu. Vui lòng thử lại hoặc gọi điện cho trung tâm.',
  );
  if (!token) throw refused;
  let result: { success?: boolean; score?: number; action?: string };
  try {
    const response = await fetcher('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return;
    result = (await response.json()) as typeof result;
  } catch {
    return;
  }
  if (!result.success || result.action !== 'lead' || (result.score ?? 0) < MIN_SCORE) throw refused;
}
