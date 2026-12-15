import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { type ApiEnv, SIGNATURE_BYTES, type Storage } from '@futuretech/backend-core';

const UPLOAD_SECONDS = 15 * 60;
export const DOWNLOAD_SECONDS = 5 * 60;

export const createS3 = (env: ApiEnv) =>
  new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: 'us-east-1',
    forcePathStyle: true,
    // A presigned PUT must not demand a checksum the browser cannot know in advance.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY }, // gitleaks:allow (read from env, not a literal)
  });

/** Shown in the browser when it can be; office files are downloaded. */
const disposition = (fileName: string, mimeType: string) => {
  const inline = /^(image|video)\/|^application\/pdf$/.test(mimeType);
  return `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(fileName)}`;
};

export function presignDownload(
  env: ApiEnv,
  file: { key: string; fileName: string; mimeType?: string },
  signingDate?: Date,
  client = createS3(env),
): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: file.key,
    ResponseContentDisposition: disposition(file.fileName, file.mimeType ?? ''),
  });
  return getSignedUrl(client, command, { expiresIn: DOWNLOAD_SECONDS, signingDate });
}

export function createStorage(env: ApiEnv, client: S3Client): Storage {
  const at = (Key: string) => ({ Bucket: env.S3_BUCKET, Key });
  return {
    uploadUrl: (key, mimeType, size) =>
      getSignedUrl(
        client,
        new PutObjectCommand({ ...at(key), ContentType: mimeType, ContentLength: size }),
        { expiresIn: UPLOAD_SECONDS, signableHeaders: new Set(['content-type', 'content-length']) },
      ),
    async adopt(from, to, mimeType) {
      try {
        await client.send(
          new CopyObjectCommand({
            ...at(to),
            CopySource: `${env.S3_BUCKET}/${from}`,
            MetadataDirective: 'REPLACE',
            ContentType: mimeType,
          }),
        );
      } catch (error) {
        const { name } = error as { name?: string };
        if (name === 'NoSuchKey' || name === 'NotFound') return null;
        throw error;
      }
      const { ContentLength = 0 } = await client.send(new HeadObjectCommand(at(to)));
      if (ContentLength === 0) return { size: 0, head: Buffer.alloc(0) };
      const { Body } = await client.send(
        new GetObjectCommand({ ...at(to), Range: `bytes=0-${SIGNATURE_BYTES - 1}` }),
      );
      return { size: ContentLength, head: Buffer.from(await Body!.transformToByteArray()) };
    },
    downloadUrl: (file) => presignDownload(env, file, undefined, client),
    async remove(key) {
      await client.send(new DeleteObjectCommand(at(key)));
    },
  };
}
