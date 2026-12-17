import type { BlockView } from '@futuretech/contracts';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { PagePopup } from './page-popup';

vi.mock('next/navigation', () => ({ usePathname: () => '/' }));

const popup = (id: string, trigger: string) =>
  ({ id, trigger, title: 'Ưu đãi', body: 'Nội dung', link: null, path: null }) as BlockView;

test('a scroll popup waits until half of the page is scrolled', () => {
  Object.defineProperty(document.documentElement, 'scrollHeight', {
    value: 2000,
    configurable: true,
  });
  render(<PagePopup items={[popup('s', 'SCROLL')]} />);
  expect(screen.queryByText('Nội dung')).toBeNull();

  window.scrollY = 900;
  fireEvent.scroll(window);
  expect(screen.getByText('Nội dung')).toBeDefined();
});

test('an exit popup waits until the pointer leaves the top of the page', () => {
  render(<PagePopup items={[popup('e', 'EXIT')]} />);
  expect(screen.queryByText('Nội dung')).toBeNull();

  fireEvent.mouseLeave(document.documentElement, { clientY: 0 });
  expect(screen.getByText('Nội dung')).toBeDefined();
});
