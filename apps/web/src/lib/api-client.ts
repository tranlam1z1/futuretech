import { apiErrorSchema } from '@futuretech/contracts';

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly requestId?: string,
  ) {
    super(message);
  }
}

interface Schema<T> {
  safeParse(input: unknown): { success: true; data: T } | { success: false };
}

/** Same-origin GET with the response validated against the shared contract. */
export async function apiGet<T>(path: string, schema: Schema<T>): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, { headers: { accept: 'application/json' } });
  } catch {
    throw new ApiRequestError('Không kết nối được máy chủ', 0);
  }
  const body: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const error = apiErrorSchema.safeParse(body);
    throw new ApiRequestError(
      error.success ? error.data.message : 'Không kết nối được máy chủ',
      response.status,
      error.success ? error.data.requestId : undefined,
    );
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ApiRequestError('Máy chủ trả về dữ liệu không hợp lệ', response.status);
  }
  return parsed.data;
}
