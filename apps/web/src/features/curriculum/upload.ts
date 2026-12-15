import { resourceSchema, uploadTicketSchema } from '@futuretech/contracts';
import { apiSend } from '../../lib/api-client';

/** Ask for a signed URL, send the bytes straight to storage, then have the API verify them. */
export async function uploadFile(courseId: string, file: File) {
  const ticket = await apiSend(
    'POST',
    `/courses/${courseId}/resources`,
    { fileName: file.name, mimeType: file.type, size: file.size },
    uploadTicketSchema,
  );
  const sent = await fetch(ticket.uploadUrl, {
    method: 'PUT',
    headers: { 'content-type': file.type },
    body: file,
  }).catch(() => undefined);
  if (!sent?.ok) throw new Error('Không tải được tệp lên kho lưu trữ');
  return apiSend('POST', `/resources/${ticket.id}/complete`, {}, resourceSchema);
}
