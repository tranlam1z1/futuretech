import { describe, expect, test } from 'vitest';
import { hostOf, isAllowed, normalizeHost } from './hosts.js';

describe('normalizeHost', () => {
  test.each([
    ['scratch.mit.edu', 'scratch.mit.edu'],
    [' Scratch.MIT.edu ', 'scratch.mit.edu'],
    ['makecode.microbit.org.', 'makecode.microbit.org'],
  ])('accepts %j as %j', (input, expected) => {
    expect(normalizeHost(input)).toBe(expected);
  });

  test.each([
    '',
    'localhost',
    '127.0.0.1',
    '[::1]',
    '10.0.0.5',
    'https://scratch.mit.edu',
    'scratch.mit.edu/path',
    'user@scratch.mit.edu',
    'scratch.mit.edu:8080',
    '*.mit.edu',
    'sca tch.mit.edu',
    'mit',
    '-bad.example.com',
    'a..b.example.com',
  ])('refuses %j', (input) => {
    expect(normalizeHost(input)).toBeNull();
  });
});

describe('hostOf', () => {
  test('takes the host of an https link only', () => {
    expect(hostOf('https://Scratch.mit.edu/projects/1')).toBe('scratch.mit.edu');
    expect(hostOf('http://scratch.mit.edu')).toBeNull();
    expect(hostOf('javascript:alert(1)')).toBeNull();
    expect(hostOf('not a url')).toBeNull();
  });

  test('refuses a link carrying credentials or a port', () => {
    expect(hostOf('https://user:pw@scratch.mit.edu')).toBeNull();
    expect(hostOf('https://scratch.mit.edu:8443/x')).toBeNull();
  });

  test('refuses an address that is only an IP', () => {
    expect(hostOf('https://127.0.0.1/x')).toBeNull();
    expect(hostOf('https://[::1]/x')).toBeNull();
  });
});

describe('isAllowed', () => {
  const entries = [
    { host: 'scratch.mit.edu', subdomains: false },
    { host: 'example.org', subdomains: true },
  ];

  test('matches the exact host', () => {
    expect(isAllowed('https://scratch.mit.edu/projects/1', entries)).toBe(true);
    expect(isAllowed('https://SCRATCH.mit.edu/', entries)).toBe(true);
  });

  test('matches subdomains only when the entry allows them', () => {
    expect(isAllowed('https://a.example.org/x', entries)).toBe(true);
    expect(isAllowed('https://a.scratch.mit.edu/x', entries)).toBe(false);
  });

  test('is not fooled by look-alike hosts', () => {
    for (const link of [
      'https://scratch.mit.edu.evil.example/',
      'https://evilscratch.mit.edu/',
      'https://notexample.org/',
      'https://example.org.evil.example/',
      'https://scratch.mit.edu@evil.example/',
      'https://evil.example/?next=https://scratch.mit.edu',
    ]) {
      expect(isAllowed(link, entries)).toBe(false);
    }
  });

  test('allows nothing by default', () => {
    expect(isAllowed('https://scratch.mit.edu/', [])).toBe(false);
  });
});
