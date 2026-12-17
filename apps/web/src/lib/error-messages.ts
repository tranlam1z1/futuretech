import { LOCALE_COOKIE } from './i18n';

const ENGLISH: Record<string, string> = {
  INVALID_CREDENTIALS: 'The sign-in details are not correct',
  INVALID_CODE: 'That code is not correct',
  UNAUTHENTICATED: 'Please sign in',
  FORBIDDEN: 'You do not have permission to do this',
  NOT_FOUND: 'Nothing was found',
  RATE_LIMITED: 'Too many attempts. Please try again later',
  STALE_VERSION: 'Someone else changed this. Reload and try again',
  VALIDATION: 'Please check the information you entered',
};

export const isEnglish = () =>
  typeof document !== 'undefined' && document.cookie.split('; ').includes(`${LOCALE_COOKIE}=en`);

/**
 * The API writes its messages in Vietnamese; English readers get one chosen by the error code.
 * A code without its own sentence is spelled out, which still says what went wrong.
 */
export function errorMessage(code: string | undefined, vietnamese: string): string {
  if (!isEnglish()) return vietnamese;
  if (!code) return 'The request could not be completed';
  return (
    ENGLISH[code] ?? `The request could not be completed: ${code.toLowerCase().replace(/_/g, ' ')}`
  );
}
