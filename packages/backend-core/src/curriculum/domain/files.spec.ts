import { describe, expect, test } from 'vitest';
import { MAX_FILE_BYTES, matchesSignature, uploadProblem } from './files.js';

const bytes = (text: string) => Buffer.from(text, 'latin1');

describe('uploads', () => {
  test.each([
    ['application/pdf', '%PDF-1.7'],
    ['image/png', '\x89PNG\r\n\x1a\n'],
    ['image/jpeg', '\xff\xd8\xff\xe0'],
    ['image/webp', 'RIFF\x00\x00\x00\x00WEBPVP8 '],
    ['video/mp4', '\x00\x00\x00\x18ftypmp42'],
    ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'PK\x03\x04'],
  ])('accepts real %s content', (type, head) => {
    expect(matchesSignature(type, bytes(head))).toBe(true);
  });

  test('refuses content that is not what it claims', () => {
    expect(matchesSignature('application/pdf', bytes('<html><script>'))).toBe(false);
    expect(matchesSignature('image/png', bytes('%PDF-1.7'))).toBe(false);
    expect(matchesSignature('text/html', bytes('<html>'))).toBe(false);
  });

  test.each(['constructor', 'toString', '__proto__', 'hasOwnProperty'])(
    'does not mistake the object property %s for a file type',
    (type) => {
      expect(uploadProblem(type, 10)).not.toBeNull();
      expect(matchesSignature(type, bytes('<html>'))).toBe(false);
    },
  );

  test('refuses other types, empty and oversized files', () => {
    expect(uploadProblem('text/html', 10)).not.toBeNull();
    expect(uploadProblem('image/svg+xml', 10)).not.toBeNull();
    expect(uploadProblem('application/pdf', 0)).not.toBeNull();
    expect(uploadProblem('application/pdf', MAX_FILE_BYTES + 1)).not.toBeNull();
    expect(uploadProblem('application/pdf', MAX_FILE_BYTES)).toBeNull();
    expect(MAX_FILE_BYTES).toBe(200 * 1024 * 1024);
  });
});
