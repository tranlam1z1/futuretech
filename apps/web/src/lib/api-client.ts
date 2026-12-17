import { apiErrorSchema } from '@futuretech/contracts';
import { errorMessage, isEnglish } from './error-messages';

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly details: unknown[] = [],
  ) {
    super(message);
  }
}

interface Schema<T> {
  safeParse(input: unknown): { success: true; data: T } | { success: false };
}

const unreachable = () => (isEnglish() ? 'Cannot reach the server' : 'Không kết nối được máy chủ');

/** Same-origin request; the browser adds the session cookie and Origin itself. */
async function send(method: string, path: string, body?: unknown): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      headers: {
        accept: 'application/json',
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiRequestError(unreachable(), 0);
  }
  if (response.ok) return response;
  const error = apiErrorSchema.safeParse(await response.json().catch(() => undefined));
  throw error.success
    ? new ApiRequestError(
        errorMessage(error.data.code, error.data.message),
        response.status,
        error.data.code,
        error.data.details,
      )
    : new ApiRequestError(unreachable(), response.status);
}

/** The response is validated against the shared contract before the UI sees it. */
async function read<T>(response: Response, schema: Schema<T>): Promise<T> {
  const parsed = schema.safeParse(await response.json().catch(() => undefined));
  if (!parsed.success) {
    throw new ApiRequestError('Máy chủ trả về dữ liệu không hợp lệ', response.status);
  }
  return parsed.data;
}

export const apiGet = async <T>(path: string, schema: Schema<T>): Promise<T> =>
  read(await send('GET', path), schema);

export const apiSend = async <T>(
  method: 'POST' | 'PUT' | 'PATCH',
  path: string,
  body: unknown,
  schema: Schema<T>,
): Promise<T> => read(await send(method, path, body), schema);

/** For endpoints that answer 204 or whose body the UI does not use. */
export const apiAction = async (
  path: string,
  body?: unknown,
  method: 'POST' | 'PATCH' = 'POST',
): Promise<void> => {
  await send(method, path, body);
};
