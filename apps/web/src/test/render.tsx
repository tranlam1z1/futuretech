import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { vi } from 'vitest';

/** Test-only network stub. The real API is covered by integration tests and Playwright. */
export function stubApi(
  routes: Record<
    string,
    (body: unknown) => [status: number, body: unknown] | Promise<[status: number, body: unknown]>
  >,
) {
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url.replace('/api/v1', '').split('?')[0]}`;
    const route = routes[key];
    if (!route) throw new Error(`Unexpected request: ${key}`);
    const [status, body] = await route(
      typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
    );
    return status === 204 ? new Response(null, { status }) : Response.json(body, { status });
  });
  vi.stubGlobal('fetch', fetch);
  /** `METHOD /path` of every request made. */
  return () =>
    fetch.mock.calls.map(
      ([url, init]) => `${init?.method ?? 'GET'} ${String(url).replace('/api/v1', '')}`,
    );
}

export const failure = (code: string, message: string, details: unknown[] = []) => ({
  code,
  message,
  requestId: 'r',
  details,
});

export function renderWithQuery(
  node: ReactNode,
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) {
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}
