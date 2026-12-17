'use client';

import { Button } from '@futuretech/ui';
import { useEffect } from 'react';

const KEY = 'ft_theme';

export function ThemeToggle() {
  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    if (saved === 'dark' || saved === 'light') document.documentElement.dataset.theme = saved;
  }, []);
  const toggle = () => {
    const root = document.documentElement;
    const dark = root.dataset.theme
      ? root.dataset.theme === 'dark'
      : window.matchMedia('(prefers-color-scheme: dark)').matches;
    const next = dark ? 'light' : 'dark';
    root.dataset.theme = next;
    localStorage.setItem(KEY, next);
  };
  return (
    <Button variant="outline" onClick={toggle}>
      Đổi giao diện sáng/tối
    </Button>
  );
}
