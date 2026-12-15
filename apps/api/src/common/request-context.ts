import type { Actor, RequestMeta } from '@futuretech/backend-core';
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

export type ApiRequest = Request & { id?: string; actor?: Actor };

const request = (context: ExecutionContext) => context.switchToHttp().getRequest<ApiRequest>();

/** The signed-in account. Set by SessionGuard on every non-public route. */
export const CurrentActor = createParamDecorator(
  (_: unknown, context: ExecutionContext) => request(context).actor,
);

export const Meta = createParamDecorator((_: unknown, context: ExecutionContext): RequestMeta => {
  const { id, ip } = request(context);
  return { requestId: id, ip };
});
