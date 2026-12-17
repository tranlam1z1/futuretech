export const MAX_FILE_BYTES = 200 * 1024 * 1024;
/** How many leading bytes `matchesSignature` needs. */
export const SIGNATURE_BYTES = 16;

const startsWith = (head: Buffer, text: string, offset = 0) =>
  head.subarray(offset, offset + text.length).toString('latin1') === text;

/** Nothing a browser would execute: no HTML, SVG or script types. */
const SIGNATURES: Record<string, (head: Buffer) => boolean> = {
  'application/pdf': (h) => startsWith(h, '%PDF-'),
  'image/png': (h) => startsWith(h, '\x89PNG\r\n\x1a\n'),
  'image/jpeg': (h) => startsWith(h, '\xff\xd8\xff'),
  'image/webp': (h) => startsWith(h, 'RIFF') && startsWith(h, 'WEBP', 8),
  'video/mp4': (h) => startsWith(h, 'ftyp', 4),
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': (h) =>
    startsWith(h, 'PK\x03\x04'),
  'application/x.scratch.sb3': (h) => startsWith(h, 'PK\x03\x04'),
};

export function uploadProblem(mimeType: string, size: number): string | null {
  if (!Object.hasOwn(SIGNATURES, mimeType))
    return 'Chỉ nhận PDF, PNG, JPEG, WebP, PowerPoint và video MP4';
  if (!Number.isInteger(size) || size <= 0) return 'Tệp rỗng';
  if (size > MAX_FILE_BYTES) return 'Tệp vượt quá 200 MB';
  return null;
}

/** Files handed in by pupils, or showing them: a narrower list and a smaller size. */
const CHILD_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'video/mp4',
  'application/x.scratch.sb3',
];
export const MAX_CHILD_FILE_BYTES = 50 * 1024 * 1024;

export function childUploadProblem(mimeType: string, size: number): string | null {
  if (!CHILD_TYPES.includes(mimeType)) return 'Chỉ nhận ảnh, PDF, video MP4 và tệp Scratch (.sb3)';
  if (!Number.isInteger(size) || size <= 0) return 'Tệp rỗng';
  if (size > MAX_CHILD_FILE_BYTES) return 'Tệp vượt quá 50 MB';
  return null;
}

export const matchesSignature = (mimeType: string, head: Buffer): boolean =>
  Object.hasOwn(SIGNATURES, mimeType) && SIGNATURES[mimeType]!(head);
