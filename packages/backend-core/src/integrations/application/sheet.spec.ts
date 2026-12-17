import { describe, expect, it, vi } from 'vitest';
import { downloadSheet } from './sheet.js';

const LINK = 'https://docs.google.com/spreadsheets/d/e/x/pub?output=csv';
const csv = (body: string) => new Response(body, { headers: { 'content-type': 'text/csv' } });
const redirect = (to: string) => new Response(null, { status: 307, headers: { location: to } });
const answers = (...list: Response[]) => (async () => list.shift()!) as unknown as typeof fetch;

describe('downloadSheet', () => {
  it('follows a redirect to Google content hosts', async () => {
    const fetcher = answers(redirect('https://doc-1.googleusercontent.com/pub'), csv('a,b'));
    await expect(downloadSheet(LINK, fetcher)).resolves.toBe('a,b');
  });

  it.each([
    'http://docs.google.com/spreadsheets/d/x',
    'https://example.com/spreadsheets/d/x',
    'https://docs.google.com/document/d/x',
    'https://docs.google.com:8443/spreadsheets/d/x',
    'not a link',
  ])('refuses %s without requesting it', async (link) => {
    const fetcher = vi.fn();
    await expect(downloadSheet(link, fetcher)).rejects.toThrow('Google Sheets');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('refuses a redirect out of Google, a sign-in page and an oversized sheet', async () => {
    await expect(downloadSheet(LINK, answers(redirect('https://10.0.0.1/')))).rejects.toThrow();
    const page = new Response('<html>', { headers: { 'content-type': 'text/html' } });
    await expect(downloadSheet(LINK, answers(page))).rejects.toThrow('CSV');
    await expect(downloadSheet(LINK, answers(csv('x'.repeat(1_000_001))))).rejects.toThrow('1 MB');
  });
});
