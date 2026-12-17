'use client';

export function PrintButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-print min-h-11 rounded-md border border-border px-4 text-sm font-medium"
    >
      {label}
    </button>
  );
}
