import { mediaUploadSchema } from '@futuretech/contracts';
import { apiAction, apiSend } from '../../lib/api-client';

const MAX_SIDE = 1920;

/** Large photos are scaled down and re-encoded in the browser; anything else is sent as is. */
async function compress(file: File): Promise<File> {
  if (file.type !== 'image/jpeg' && file.type !== 'image/png') return file;
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return file;
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  // Same format as the original, so a PNG keeps its transparency.
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, file.type, 0.82));
  return blob && blob.size < file.size ? new File([blob], file.name, { type: file.type }) : file;
}

export async function uploadMedia(
  original: File,
  alt: string,
  folder = '',
  studentIds: string[] = [],
) {
  const file = await compress(original);
  const ticket = await apiSend(
    'POST',
    '/cms/media',
    { fileName: file.name, mimeType: file.type, size: file.size, alt, folder, studentIds },
    mediaUploadSchema,
  );
  const sent = await fetch(ticket.uploadUrl, {
    method: 'PUT',
    headers: { 'content-type': file.type },
    body: file,
  }).catch(() => undefined);
  if (!sent?.ok) throw new Error('Không tải được tệp lên kho lưu trữ');
  await apiAction(`/cms/media/${ticket.id}/complete`);
}
