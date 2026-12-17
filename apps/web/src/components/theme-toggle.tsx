'use client';

import { useT } from '../features/site/locale';
import { Button } from '@futuretech/ui';
import { useEffect } from 'react';

const KEY = 'ft_theme';
const TEXT_KEY = 'ft_text';

export function ThemeToggle() {
  const t = useT();
  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    if (saved === 'dark' || saved === 'light') document.documentElement.dataset.theme = saved;
    if (localStorage.getItem(TEXT_KEY) === 'large')
      document.documentElement.style.fontSize = '125%';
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
  // Tailwind sizes are in rem, so the root size scales the whole page.
  const resize = () => {
    const root = document.documentElement;
    const large = !root.style.fontSize;
    root.style.fontSize = large ? '125%' : '';
    localStorage.setItem(TEXT_KEY, large ? 'large' : 'normal');
  };
  return (
    <>
      <Button variant="outline" onClick={toggle}>
        {t('Đổi giao diện sáng/tối', 'Switch light/dark')}
      </Button>
      <Button variant="outline" onClick={resize}>
        {t('Đổi cỡ chữ', 'Change text size')}
      </Button>
    </>
  );
}
