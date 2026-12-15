import { logRedactPaths } from '@futuretech/backend-core';
import { pino } from 'pino';

it('censors credentials and personal data', () => {
  let line = '';
  const log = pino({ redact: logRedactPaths }, { write: (chunk: string) => (line += chunk) });
  const keys = ['password', 'passwordHash', 'accessToken', 'refreshToken', 'apiKey', 'phone'];
  const secrets = Object.fromEntries(keys.map((key) => [key, `leak-${key}`]));

  log.info({
    ...secrets,
    user: { ...secrets },
    authorization: 'leak-authorization',
    cookie: 'leak-cookie',
    secretAccessKey: 'leak-secretAccessKey',
    DATABASE_URL: 'leak-url',
  });

  expect(line).not.toContain('leak-');
});
