import next from '@next/eslint-plugin-next';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import base from './base.js';

const SERVER_ONLY = 'apps/web must not import server-only packages (architecture §4.1).';

export default [
  ...base,
  reactHooks.configs.flat.recommended,
  next.configs['core-web-vitals'],
  {
    languageOptions: { globals: { ...globals.browser } },
    settings: { next: { rootDir: '.' } },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@futuretech/database*', '@futuretech/backend-core*', '@prisma/*'],
              message: SERVER_ONLY,
            },
          ],
        },
      ],
    },
  },
];
