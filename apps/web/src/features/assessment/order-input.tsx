'use client';

import { Button } from '@futuretech/ui';
import { useState } from 'react';

/** Drag to reorder; the two buttons do the same from a keyboard or a small screen. */
export function OrderInput({
  options,
  onChange,
}: {
  options: readonly string[];
  onChange: (order: string[]) => void;
}) {
  const [order, setOrder] = useState<string[]>([...options]);
  const [dragged, setDragged] = useState<number | null>(null);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= order.length || from === to) return;
    const next = [...order];
    next.splice(to, 0, ...next.splice(from, 1));
    setOrder(next);
    onChange(next);
  };
  return (
    <ol className="space-y-1">
      {order.map((option, at) => (
        <li
          key={option}
          draggable
          onDragStart={() => setDragged(at)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={() => {
            if (dragged !== null) move(dragged, at);
            setDragged(null);
          }}
          className="flex cursor-move items-center gap-2 rounded-md border border-border bg-surface p-2 text-sm"
        >
          <span className="flex-1">
            {at + 1}. {option}
          </span>
          <Button
            variant="outline"
            aria-label={`Đưa lên: ${option}`}
            onClick={() => move(at, at - 1)}
          >
            ↑
          </Button>
          <Button
            variant="outline"
            aria-label={`Đưa xuống: ${option}`}
            onClick={() => move(at, at + 1)}
          >
            ↓
          </Button>
        </li>
      ))}
    </ol>
  );
}
