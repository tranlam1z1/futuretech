import { afterEach, expect, it, vi } from 'vitest';
import { apiGetAll } from './api-client';

afterEach(() => vi.unstubAllGlobals());

it('reads every page, so a picker offers records past the first hundred', async () => {
  const all = Array.from({ length: 205 }, (_, i) => i);
  const fetcher = vi.fn(async (url: string) => {
    const page = Number(new URL(url, 'http://x').searchParams.get('page') ?? 1);
    const items = all.slice((page - 1) * 100, page * 100);
    return Response.json({ items, total: all.length });
  });
  vi.stubGlobal('fetch', fetcher);
  const schema = {
    safeParse: (input: unknown) => ({
      success: true as const,
      data: input as { items: number[]; total: number },
    }),
  };
  expect((await apiGetAll('/branches', schema)).items).toEqual(all);
  expect(fetcher).toHaveBeenCalledTimes(3);
});
