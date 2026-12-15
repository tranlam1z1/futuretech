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

function statusOf(exception: unknown): number {
  if (exception instanceof HttpException) return exception.getStatus();
  // body-parser and friends raise plain errors carrying a 4xx status.
  const status = (exception as { status?: unknown } | null)?.status;
  return typeof status === 'number' && status >= 400 && status < 500 ? status : 500;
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
    const [code, message] =
      BY_STATUS[status] ?? (status < 500 ? ['REQUEST_FAILED', 'Yêu cầu không hợp lệ'] : INTERNAL);

    const thrown = exception instanceof HttpException ? exception.getResponse() : undefined;
    const details = (thrown as { details?: unknown } | undefined)?.details;

    if (status >= 500) this.logger.error({ err: exception, requestId: req.id }, code);

    const body: ApiError = {
      code,
      message,
      requestId: req.id ?? '',
      details: Array.isArray(details) ? details : [],
    };
    res.status(status).json(body);
  }
}
