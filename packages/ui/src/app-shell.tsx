import type { ReactNode } from 'react';

/** Sidebar on desktop, wrapping bar on small screens so no link is hidden. */
export function AppShell({
  area,
  nav,
  children,
}: {
  area: string;
  nav: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-background text-foreground md:grid md:grid-cols-[15rem_1fr]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:m-2 focus:rounded-md focus:bg-surface focus:p-3"
      >
        Bỏ qua điều hướng
      </a>
      <header className="min-w-0 border-b border-border bg-surface p-4 md:border-r md:border-b-0">
        <p className="font-semibold">FutureTech</p>
        <p className="mb-3 text-sm text-muted-foreground">{area}</p>
        <nav
          aria-label="Điều hướng chính"
          className="flex flex-wrap gap-1 md:flex-col md:flex-nowrap"
        >
          {nav}
        </nav>
      </header>
      <main id="main" className="min-w-0 p-4 md:p-8">
        {children}
      </main>
    </div>
  );
}
