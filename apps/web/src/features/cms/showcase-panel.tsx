'use client';

import {
  BLOCK_KINDS,
  type BlockKind,
  type BlockView,
  blockListSchema,
  blockViewSchema,
  consentedStudentListSchema,
  MEDIA_TYPES,
  mediaListSchema,
} from '@futuretech/contracts';
import {
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  FormError,
  Input,
  LoadingState,
  Select,
} from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';
import { BLOCK_LABELS } from '../../lib/showcase';
import { uploadMedia } from './upload-media';

const toLocal = (iso: string | null) =>
  iso ? new Date(new Date(iso).getTime() + 7 * 3600_000).toISOString().slice(0, 16) : '';
/** The form is in Vietnam time whatever the computer is set to. */
const toIso = (value: string) => (value ? new Date(`${value}:00+07:00`).toISOString() : null);

function MediaUpload() {
  const client = useQueryClient();
  // Q07: children who can be recognised; only those whose parents agreed can be picked.
  const [tagged, setTagged] = useState<{ id: string; name: string }[]>([]);
  const upload = useMutation({
    mutationFn: ({ file, alt, folder }: { file: File; alt: string; folder: string }) =>
      uploadMedia(
        file,
        alt,
        folder,
        tagged.map((t) => t.id),
      ),
    onSuccess: () => {
      setTagged([]);
      return client.invalidateQueries({ queryKey: ['cms-media'] });
    },
  });
  const [search, setSearch] = useState('');
  const found = useQuery({
    queryKey: ['consented-students', search],
    queryFn: () =>
      apiGet(`/cms/consented-students?q=${encodeURIComponent(search)}`, consentedStudentListSchema),
    enabled: search.trim().length >= 2,
  });
  return (
    <form
      className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-surface p-3"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        upload.mutate(
          {
            file: data.get('file') as File,
            alt: String(data.get('alt')).trim(),
            folder: String(data.get('folder')).trim(),
          },
          { onSuccess: () => form.reset() },
        );
      }}
    >
      <FormError message={upload.error?.message} />
      <Field label="Ảnh hoặc video (PNG, JPEG, WebP, MP4)">
        <Input type="file" name="file" required accept={MEDIA_TYPES.join(',')} />
      </Field>
      <Field label="Mô tả ảnh">
        <Input name="alt" required maxLength={200} />
      </Field>
      <Field label="Thư mục (album)">
        <Input name="folder" maxLength={60} />
      </Field>
      <Button type="submit" disabled={upload.isPending}>
        Tải lên
      </Button>
      <div className="w-full space-y-1 text-sm">
        <Field label="Trẻ nhận ra được trong ảnh (tìm theo tên)">
          <Input value={search} onChange={(e) => setSearch(e.target.value)} maxLength={100} />
        </Field>
        {found.data && (
          <ul aria-label="Học viên đã được phụ huynh đồng ý" className="flex flex-wrap gap-2">
            {found.data.items.length === 0 && (
              <li className="text-muted-foreground">
                Không có học viên nào tên này mà phụ huynh đã đồng ý đăng ảnh.
              </li>
            )}
            {found.data.items
              .filter((s) => !tagged.some((t) => t.id === s.id))
              .map((s) => (
                <li key={s.id}>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setTagged([...tagged, { id: s.id, name: s.name }])}
                  >
                    Thêm {s.name} ({s.branchName})
                  </Button>
                </li>
              ))}
          </ul>
        )}
        {tagged.length > 0 && (
          <p>
            Trong ảnh:{' '}
            {tagged.map((t) => (
              <Button
                key={t.id}
                type="button"
                variant="outline"
                aria-label={`Bỏ ${t.name}`}
                onClick={() => setTagged(tagged.filter((x) => x.id !== t.id))}
              >
                {t.name} ×
              </Button>
            ))}
          </p>
        )}
        <p className="text-muted-foreground">
          Chỉ đăng ảnh có trẻ khi phụ huynh đã đồng ý; ghi tên mọi trẻ nhận ra được. Khi phụ huynh
          rút lại đồng ý, ảnh tự gỡ khỏi website.
        </p>
      </div>
    </form>
  );
}

function BlockDialog({
  block,
  kind,
  canPublish,
  onClose,
}: {
  block?: BlockView;
  kind: BlockKind;
  canPublish: boolean;
  onClose: () => void;
}) {
  const media = useQuery({
    queryKey: ['cms-media'],
    queryFn: () => apiGet('/cms/media', mediaListSchema),
  });
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      block
        ? apiSend('PUT', `/cms/blocks/${block.id}`, body, blockViewSchema)
        : apiSend('POST', '/cms/blocks', body, blockViewSchema),
    onSuccess: onClose,
  });
  return (
    <Dialog title={block ? 'Sửa nội dung' : 'Thêm nội dung'} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const text = (name: string) => String(form.get(name) ?? '').trim();
          save.mutate({
            kind: block?.kind ?? kind,
            title: text('title'),
            body: text('body'),
            link: text('link') || null,
            path: text('path') || null,
            trigger: text('trigger') || 'LOAD',
            mediaId: text('mediaId') || null,
            sort: Number(text('sort') || 0),
            published: form.get('published') === 'on',
            startsAt: toIso(text('startsAt')),
            endsAt: toIso(text('endsAt')),
            version: block?.version,
          });
        }}
      >
        <FormError message={save.error?.message} />
        <Field label="Tiêu đề">
          <Input name="title" required maxLength={150} defaultValue={block?.title} />
        </Field>
        <Field label="Nội dung">
          <textarea
            name="body"
            rows={4}
            maxLength={2000}
            defaultValue={block?.body}
            className="w-full rounded-md border border-border bg-surface p-2"
          />
        </Field>
        <Field label="Liên kết (/... hoặc https://...)">
          <Input name="link" maxLength={500} defaultValue={block?.link ?? ''} />
        </Field>
        <Field label="Chỉ hiện ở trang (vd /programs/python-1; để trống: mọi trang; bản tiếng Anh: /en…)">
          <Input name="path" maxLength={200} defaultValue={block?.path ?? ''} />
        </Field>
        {(block?.kind ?? kind) === 'POPUP' && (
          <Field label="Popup hiện khi">
            <Select name="trigger" defaultValue={block?.trigger ?? 'LOAD'}>
              <option value="LOAD">Vừa mở trang</option>
              <option value="SCROLL">Cuộn quá nửa trang</option>
              <option value="EXIT">Sắp rời trang (chuột; trên điện thoại không hiện)</option>
            </Select>
          </Field>
        )}
        <Field label="Ảnh, video">
          {/* Keyed so the saved choice is applied once the list has arrived. */}
          <Select
            key={media.data ? 'ready' : 'loading'}
            name="mediaId"
            defaultValue={block?.mediaId ?? ''}
          >
            <option value="">Không dùng</option>
            {media.data?.items.map((m) => (
              <option key={m.id} value={m.id}>
                {m.folder ? `${m.folder} / ${m.alt}` : m.alt}
                {m.withdrawn ? ' (đã gỡ: phụ huynh rút đồng ý)' : ''}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Thứ tự (nhỏ hiện trước)">
          <Input name="sort" type="number" min={0} max={9999} defaultValue={block?.sort ?? 0} />
        </Field>
        <Field label="Hiện từ">
          <Input
            name="startsAt"
            type="datetime-local"
            defaultValue={toLocal(block?.startsAt ?? null)}
          />
        </Field>
        <Field label="Hiện đến">
          <Input
            name="endsAt"
            type="datetime-local"
            defaultValue={toLocal(block?.endsAt ?? null)}
          />
        </Field>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="published"
            defaultChecked={block?.published}
            disabled={!canPublish}
          />
          Đăng lên website
        </label>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={save.isPending}>
            Lưu
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function ShowcasePanel({
  canAuthor,
  canPublish,
}: {
  canAuthor: boolean;
  canPublish: boolean;
}) {
  const client = useQueryClient();
  const [kind, setKind] = useState<BlockKind>('BANNER');
  const [editing, setEditing] = useState<BlockView | 'new'>();
  const blocks = useQuery({
    queryKey: ['cms-blocks', kind],
    queryFn: () => apiGet(`/cms/blocks?kind=${kind}`, blockListSchema),
  });
  return (
    <div className="space-y-4">
      {canAuthor && <MediaUpload />}
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-64">
          <Field label="Loại nội dung">
            <Select value={kind} onChange={(e) => setKind(e.target.value as BlockKind)}>
              {BLOCK_KINDS.map((k) => (
                <option key={k} value={k}>
                  {BLOCK_LABELS[k]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {canAuthor && (
          <Button className="ml-auto" onClick={() => setEditing('new')}>
            Thêm nội dung
          </Button>
        )}
      </div>
      {blocks.isPending && <LoadingState />}
      {blocks.isError && (
        <ErrorState description={blocks.error.message} onRetry={() => void blocks.refetch()} />
      )}
      {blocks.data?.items.length === 0 && <EmptyState title="Chưa có nội dung" />}
      <ul className="divide-y divide-border rounded-lg border border-border bg-surface empty:hidden">
        {blocks.data?.items.map((b) => (
          <li key={b.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
            <span className="font-medium">{b.title}</span>
            <span className="text-muted-foreground">{b.published ? 'Đã đăng' : 'Nháp'}</span>
            {canAuthor && (canPublish || !b.published) && (
              <Button variant="outline" className="ml-auto" onClick={() => setEditing(b)}>
                Sửa
              </Button>
            )}
          </li>
        ))}
      </ul>
      {editing && (
        <BlockDialog
          block={editing === 'new' ? undefined : editing}
          kind={kind}
          canPublish={canPublish}
          onClose={() => {
            setEditing(undefined);
            void client.invalidateQueries({ queryKey: ['cms-blocks'] });
          }}
        />
      )}
    </div>
  );
}
