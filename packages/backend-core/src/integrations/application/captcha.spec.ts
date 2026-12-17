import { expect, test } from 'vitest';
import { requireHuman } from './captcha.js';

const answer = (body: object) => async () => new Response(JSON.stringify(body));

test('off without a secret; refuses a missing or low-score token; open when Google is down', async () => {
  await requireHuman(undefined, undefined);
  await expect(requireHuman('s', undefined)).rejects.toThrow();
  await expect(
    requireHuman('s', 't', answer({ success: true, action: 'lead', score: 0.1 })),
  ).rejects.toThrow();
  await requireHuman('s', 't', answer({ success: true, action: 'lead', score: 0.9 }));
  await requireHuman('s', 't', async () => {
    throw new Error('offline');
  });
});
