import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { renderWithQuery, stubApi } from '../../test/render';
import { SettingsView } from './settings-view';

test('tells an account without permissions why the page is empty', async () => {
  const calls = stubApi({
    'GET /auth/me': () => [200, { id: 'u', name: 'A', roles: [], permissions: [], nextStep: null }],
  });
  renderWithQuery(<SettingsView />);
  expect(await screen.findByText('Bạn không có quyền truy cập')).toBeDefined();
  expect(calls()).toEqual(['GET /auth/me']);
});
