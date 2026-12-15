import { loggableError } from './api-exception.filter.js';

it('does not log database error messages, which quote the query values', () => {
  const error = Object.assign(new Error('Invalid value: email: "a@example.vn"'), {
    name: 'PrismaClientValidationError',
    code: 'P2000',
  });
  expect(JSON.stringify(loggableError(error))).not.toContain('a@example.vn');
  expect(loggableError(error)).toEqual({ name: 'PrismaClientValidationError', code: 'P2000' });
});

it('keeps other errors whole', () => {
  const error = new Error('boom');
  expect(loggableError(error)).toBe(error);
});
