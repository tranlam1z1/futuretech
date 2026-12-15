import { DomainError, type ErrorKind } from '@futuretech/backend-core';
import type { ApiError } from '@futuretech/contracts';
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

const BY_STATUS: Record<number, [code: string, message: string]> = {
  400: ['VALIDATION_FAILED', 'Dữ liệu không hợp lệ'],
  401: ['UNAUTHENTICATED', 'Vui lòng đăng nhập'],
  403: ['FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này'],
  404: ['NOT_FOUND', 'Không tìm thấy dữ liệu'],
  409: ['CONFLICT', 'Dữ liệu bị xung đột'],
  413: ['PAYLOAD_TOO_LARGE', 'Dữ liệu gửi lên quá lớn'],
  429: ['RATE_LIMITED', 'Thao tác quá nhanh, vui lòng thử lại sau'],
  503: ['SERVICE_UNAVAILABLE', 'Dịch vụ tạm thời không sẵn sàng'],
};
const INTERNAL: [string, string] = ['INTERNAL_ERROR', 'Đã xảy ra lỗi hệ thống'];

const STATUS_BY_KIND: Record<ErrorKind, number> = {
  validation: 400,
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
};

function statusOf(exception: unknown): number {
  if (exception instanceof DomainError) return STATUS_BY_KIND[exception.kind];
  if (exception instanceof HttpException) return exception.getStatus();
  // body-parser and friends raise plain errors carrying a 4xx status.
  const status = (exception as { status?: unknown } | null)?.status;
  return typeof status === 'number' && status >= 400 && status < 500 ? status : 500;
}

/** Database error messages quote query values (email, phone, hashes): log their type only. */
export function loggableError(error: unknown): unknown {
  const { name, code } = (error ?? {}) as { name?: string; code?: string };
  return name?.startsWith('PrismaClient') ? { name, code } : error;
}

/** Every failure leaves as `{ code, message, requestId, details }`; no stack, no internals. */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request & { id?: string }>();
    const res = http.getResponse<Response>();
    const status = statusOf(exception);
    let [code, message] =
      BY_STATUS[status] ?? (status < 500 ? ['REQUEST_FAILED', 'Yêu cầu không hợp lệ'] : INTERNAL);

    // Domain refusals carry their own code and a message written for the user.
    if (exception instanceof DomainError) [code, message] = [exception.code, exception.message];

    const thrown = exception instanceof HttpException ? exception.getResponse() : undefined;
    const details =
      exception instanceof DomainError
        ? exception.details
        : (thrown as { details?: unknown } | undefined)?.details;

    if (status >= 500)
      this.logger.error({ err: loggableError(exception), requestId: req.id }, code);

    const body: ApiError = {
      code,
      message,
      requestId: req.id ?? '',
      details: Array.isArray(details) ? details : [],
    };
    res.status(status).json(body);
  }
}
