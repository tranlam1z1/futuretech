import base from '@futuretech/config-eslint';

// Root config covers only files outside the workspaces.
export default [{ ignores: ['apps/**', 'packages/**'] }, ...base];
