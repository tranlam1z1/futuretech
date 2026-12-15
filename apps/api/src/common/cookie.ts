import type { ApiEnv, IssuedSession } from '@futuretech/backend-core';
import type { Request, Response } from 'express';

/** `__Host-` requires Secure, which plain-http local development cannot provide. */
const secure = (env: ApiEnv) => env.APP_ORIGIN.startsWith('https://');
export const cookieName = (env: ApiEnv) => (secure(env) ? '__Host-ft_session' : 'ft_session');

const options = (env: ApiEnv) =>
  ({ httpOnly: true, sameSite: 'lax', secure: secure(env), path: '/' }) as const;

export function setSessionCookie(res: Response, env: ApiEnv, session: IssuedSession): void {
  res.cookie(cookieName(env), session.token, { ...options(env), expires: session.expiresAt });
}

export function clearSessionCookie(res: Response, env: ApiEnv): void {
  res.clearCookie(cookieName(env), options(env));
}

export function readSessionToken(req: Request, env: ApiEnv): string | null {
  const prefix = `${cookieName(env)}=`;
  const pair = (req.headers.cookie ?? '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  return pair ? pair.slice(prefix.length) : null;
}
