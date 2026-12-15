import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { Button, ErrorState, LoadingState } from '../src';

afterEach(cleanup);

test('error state is announced and offers retry', () => {
  const onRetry = vi.fn();
  render(<ErrorState onRetry={onRetry} />);
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
  expect(screen.getByRole('alert')).toBeDefined();
  expect(onRetry).toHaveBeenCalledOnce();
});

test('loading state is announced', () => {
  render(<LoadingState />);
  expect(screen.getByRole('status').textContent).toContain('Đang tải');
});

test('button does not submit forms by default and can render a link', () => {
  render(
    <>
      <Button>A</Button>
      <Button asChild>
        <a href="/x">B</a>
      </Button>
    </>,
  );
  expect(screen.getByRole('button', { name: 'A' }).getAttribute('type')).toBe('button');
  expect(screen.getByRole('link', { name: 'B' }).getAttribute('type')).toBeNull();
});
