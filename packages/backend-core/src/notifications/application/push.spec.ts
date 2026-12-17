import { expect, test } from 'vitest';
import { isPushEndpoint } from './push.js';

test('only addresses of real push services are accepted', () => {
  expect(isPushEndpoint('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
  expect(isPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/x')).toBe(true);
  expect(isPushEndpoint('http://fcm.googleapis.com/x')).toBe(false);
  expect(isPushEndpoint('https://localhost/x')).toBe(false);
  expect(isPushEndpoint('https://fcm.googleapis.com.evil.test/x')).toBe(false);
  expect(isPushEndpoint('https://fcm.googleapis.com:8080/x')).toBe(false);
});
