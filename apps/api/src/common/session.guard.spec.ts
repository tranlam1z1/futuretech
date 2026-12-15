import { type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SessionGuard } from './session.guard.js';

it('refuses a route that declares no access rule (deny by default)', async () => {
  class Undeclared {
    handler(): void {}
  }
  const context = {
    getHandler: () => Undeclared.prototype.handler,
    getClass: () => Undeclared,
    switchToHttp: () => ({ getRequest: () => ({ headers: {} }) }),
  } as unknown as ExecutionContext;
  const guard = new SessionGuard(new Reflector(), {} as never, {} as never);

  await expect(guard.canActivate(context)).rejects.toMatchObject({ kind: 'forbidden' });
});
