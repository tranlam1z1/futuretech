'use client';

import { versionSchema } from '@futuretech/contracts';
import {
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  ErrorState,
  Field,
  FormError,
  Input,
  LoadingState,
} from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiAction, apiGet } from '../../lib/api-client';
import { DraftEditor } from './draft-editor';
import { ItemList } from './item-list';

export function VersionPanel({
  versionId,
  courseId,
  onChanged,
}: {
  versionId: string;
  courseId: string;
  onChanged: () => void;
}) {
  const client = useQueryClient();
  const [ask, setAsk] = useState<'publish' | 'reject' | 'archive'>();
  const [note, setNote] = useState('');
  const version = useQuery({
    queryKey: ['version', versionId],
    queryFn: () => apiGet(`/versions/${versionId}`, versionSchema),
    // A background refetch must not replace what is being typed.
    refetchOnWindowFocus: false,
  });
  const changed = () => {
    setAsk(undefined);
    void client.invalidateQueries({ queryKey: ['version', versionId] });
    onChanged();
  };
  const move = useMutation({
    mutationFn: (action: 'publish' | 'reject' | 'archive') =>
      apiAction(`/versions/${versionId}/${action}`, action === 'reject' ? { note } : undefined),
    onSuccess: changed,
  });

  if (version.isPending) return <LoadingState />;
  if (version.isError) {
    return (
      <ErrorState description={version.error.message} onRetry={() => void version.refetch()} />
    );
  }
  const data = version.data;
  return (
    <Card className="space-y-4">
      {data.canEdit ? (
        <DraftEditor key={data.id} version={data} courseId={courseId} onSaved={changed} />
      ) : (
        <>
          <h2 className="text-lg font-semibold">{data.title}</h2>
          {/* Sanitised by the API on write and again on read. */}
          <div className="lesson-content" dangerouslySetInnerHTML={{ __html: data.content }} />
          <ItemList items={data.items} />
        </>
      )}
      <div className="flex flex-wrap gap-2">
        {data.canReview && (
          <>
            <Button onClick={() => setAsk('publish')}>Công bố</Button>
            <Button variant="outline" onClick={() => setAsk('reject')}>
              Trả lại
            </Button>
          </>
        )}
        {data.canArchive && (
          <Button variant="outline" onClick={() => setAsk('archive')}>
            Lưu trữ
          </Button>
        )}
      </div>

      {(ask === 'publish' || ask === 'archive') && (
        <ConfirmDialog
          title={ask === 'publish' ? 'Công bố bài' : 'Lưu trữ bài'}
          message={
            ask === 'publish'
              ? 'Bản này thay bản đang công bố và không sửa được nữa.'
              : 'Bài không còn bản công bố cho đến khi công bố bản mới.'
          }
          confirmLabel={ask === 'publish' ? 'Xác nhận công bố' : 'Xác nhận lưu trữ'}
          busy={move.isPending}
          error={move.error?.message}
          onConfirm={() => move.mutate(ask)}
          onClose={() => setAsk(undefined)}
        />
      )}
      {ask === 'reject' && (
        <Dialog title="Trả lại để sửa" onClose={() => setAsk(undefined)}>
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              move.mutate('reject');
            }}
          >
            <FormError message={move.error?.message} />
            <Field label="Lý do trả lại">
              <Input
                required
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAsk(undefined)}>
                Hủy
              </Button>
              <Button type="submit" disabled={move.isPending}>
                Gửi trả lại
              </Button>
            </div>
          </form>
        </Dialog>
      )}
    </Card>
  );
}
