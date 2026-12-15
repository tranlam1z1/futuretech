/** Private object storage. Implemented by the API over S3. */
export interface Storage {
  uploadUrl(key: string, mimeType: string, size: number): Promise<string>;
  /**
   * Copies an uploaded object to `to`, which no upload URL can write, and reports what the
   * copy holds. `null` when nothing was uploaded.
   */
  adopt(from: string, to: string, mimeType: string): Promise<{ size: number; head: Buffer } | null>;
  downloadUrl(file: { key: string; fileName: string; mimeType: string }): Promise<string>;
  remove(key: string): Promise<void>;
}
