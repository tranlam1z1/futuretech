'use client';

import {
  type AttachmentOwner,
  attachmentUploadSchema,
  fileLinkSchema,
  recordFileListSchema,
} from '@futuretech/contracts';
import { Button, Field, FormError, Input } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiAction, apiGet, apiSend } from '../../lib/api-client';
import { Loaded } from './common';

/** The private files of one record. The server decides who may see them. */
export function RecordFiles({
  owner,
  ownerId,
  canWrite,
}: {
  owner: AttachmentOwner;
  ownerId: string;
  canWrite: boolean;
}) {
  const client = useQueryClient();
  const key = ['record-files', owner, ownerId];
  const path = `/record-files/${owner}/${ownerId}`;
  const files = useQuery({ queryKey: key, queryFn: () => apiGet(path, recordFileListSchema) });
  const upload = useMutation({
    mutationFn: async (file: File) => {
      const ticket = await apiSend(
        'POST',
        path,
        { fileName: file.name, mimeType: file.type, size: file.size },
        attachmentUploadSchema,
      );
      const sent = await fetch(ticket.uploadUrl, {
        method: 'PUT',
        headers: { 'content-type': file.type },
        body: file,
      }).catch(() => undefined);
      if (!sent?.ok) throw new Error('Không tải được tệp lên kho lưu trữ');
      await apiAction(`/record-file/${ticket.id}/complete`);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });
  const download = useMutation({
    mutationFn: (id: string) => apiGet(`/record-file/${id}`, fileLinkSchema),
    onSuccess: ({ url }) => window.location.assign(url),
  });
  return (
    <div className="space-y-2">
      <FormError message={upload.error?.message ?? download.error?.message} />
      <Loaded query={files}>
        {({ items }) =>
          items.map((f) => (
            <p key={f.id}>
              <Button type="button" variant="outline" onClick={() => download.mutate(f.id)}>
                Tải {f.fileName}
              </Button>
            </p>
          ))
        }
      </Loaded>
      {canWrite && (
        <Field label="Thêm tệp (PDF, ảnh)">
          <Input
            type="file"
            accept="application/pdf,image/png,image/jpeg,image/webp"
            disabled={upload.isPending}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) upload.mutate(file);
              e.target.value = '';
            }}
          />
        </Field>
      )}
    </div>
  );
}
