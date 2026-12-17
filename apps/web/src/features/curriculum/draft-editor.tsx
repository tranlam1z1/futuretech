'use client';

import { versionSchema, type VersionView } from '@futuretech/contracts';
import { Button, Field, FormError, Input } from '@futuretech/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { apiAction, apiSend } from '../../lib/api-client';
import type { Item } from './item-list';
import { RichText } from './rich-text';
import { uploadFile } from './upload';

const KIND = { FILE: 'Tệp', LINK: 'Liên kết', YOUTUBE: 'Video YouTube' } as const;
const empty = { youtubeId: null, resourceId: null, fileName: null, mimeType: null };

export function DraftEditor({
  version,
  courseId,
  onSaved,
}: {
  version: VersionView;
  courseId: string;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(version.title);
  const [content, setContent] = useState(version.content);
  const [items, setItems] = useState<Item[]>(version.items);
  const [parts, setParts] = useState((version.parts ?? []).join('\n'));
  const [revision, setRevision] = useState(version.revision);
  const [dirty, setDirty] = useState(false);
  const client = useQueryClient();
  // Counts edits, so a save in flight cannot mark newer typing as saved.
  const edits = useRef(0);
  const change =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      edits.current += 1;
      set(value);
      setDirty(true);
    };
  const editItems = change(setItems);
  const update = (index: number, patch: Partial<Item>) =>
    editItems(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const add = (item: Item) => editItems([...items, item]);

  const save = useMutation({
    mutationFn: ({ body }: { body: object; edit: number }) =>
      apiSend('PUT', `/versions/${version.id}`, body, versionSchema),
    onSuccess: (saved, sent) => {
      setRevision(saved.revision);
      setDirty(edits.current !== sent.edit);
      // Coming back to this version must start from what was just saved.
      client.setQueryData(['version', version.id], saved);
    },
  });
  // Taken at click time: the request starts a tick later, after more typing may have happened.
  const saveNow = () =>
    save.mutate({
      edit: edits.current,
      body: {
        title,
        content,
        parts: parts
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
        revision,
        items: items.map(({ kind, title: name, url, resourceId }) => ({
          kind,
          title: name,
          url,
          resourceId,
        })),
      },
    });
  const upload = useMutation({
    mutationFn: (file: File) => uploadFile(courseId, file),
    onSuccess: (file) =>
      add({
        ...empty,
        kind: 'FILE',
        title: file.fileName,
        url: null,
        resourceId: file.id,
        fileName: file.fileName,
        mimeType: file.mimeType,
      }),
  });
  const submit = useMutation({
    mutationFn: () => apiAction(`/versions/${version.id}/submit`),
    onSuccess: onSaved,
  });

  return (
    <div className="space-y-4">
      <FormError message={save.error?.message ?? submit.error?.message ?? upload.error?.message} />
      {version.reviewNote && (
        <p className="rounded-md bg-muted p-3 text-sm">Người duyệt nhắn: {version.reviewNote}</p>
      )}
      <Field label="Tiêu đề bài">
        <Input value={title} maxLength={150} onChange={(e) => change(setTitle)(e.target.value)} />
      </Field>
      <RichText initial={version.content} onChange={change(setContent)} />

      <Field
        label="Danh sách linh kiện"
        hint="Cho bài lắp ráp: mỗi dòng một loại, ví dụ 4 × bánh xe"
      >
        <textarea
          rows={4}
          value={parts}
          onChange={(e) => change(setParts)(e.target.value)}
          className="w-full rounded-md border border-input bg-surface p-3 text-sm"
        />
      </Field>

      <fieldset className="space-y-3">
        <legend className="font-medium">Tệp và liên kết</legend>
        {items.map((item, index) => (
          <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field label={`Tên mục ${index + 1}`} hint={KIND[item.kind]}>
              <Input
                value={item.title}
                onChange={(e) => update(index, { title: e.target.value })}
              />
            </Field>
            {item.kind === 'FILE' ? (
              <p className="text-sm break-all text-muted-foreground">{item.fileName}</p>
            ) : (
              <Field label={`Địa chỉ mục ${index + 1}`} hint="Bắt đầu bằng https://">
                <Input
                  type="url"
                  value={item.url ?? ''}
                  onChange={(e) => update(index, { url: e.target.value })}
                />
              </Field>
            )}
            <Button
              variant="outline"
              aria-label={`Bỏ mục ${index + 1}`}
              onClick={() => editItems(items.filter((_, i) => i !== index))}
            >
              Bỏ
            </Button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => add({ ...empty, kind: 'LINK', title: '', url: '' })}
          >
            Thêm liên kết
          </Button>
          <Button
            variant="outline"
            onClick={() => add({ ...empty, kind: 'YOUTUBE', title: '', url: '' })}
          >
            Thêm video YouTube
          </Button>
        </div>
        <Field label="Tải tệp lên" hint="PDF, ảnh, PowerPoint hoặc MP4, tối đa 200 MB">
          <Input
            type="file"
            className="py-2"
            accept=".pdf,.png,.jpg,.jpeg,.webp,.pptx,.mp4"
            disabled={upload.isPending}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) upload.mutate(file);
              event.target.value = '';
            }}
          />
        </Field>
        {upload.isPending && (
          <p role="status" className="text-sm">
            Đang tải tệp lên…
          </p>
        )}
      </fieldset>

      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={save.isPending || upload.isPending} onClick={saveNow}>
          Lưu nháp
        </Button>
        <Button
          variant="outline"
          disabled={dirty || submit.isPending}
          onClick={() => submit.mutate()}
        >
          Gửi duyệt
        </Button>
        <span role="status" className="text-sm text-muted-foreground">
          {dirty ? 'Có thay đổi chưa lưu' : save.isSuccess ? 'Đã lưu' : ''}
        </span>
      </div>
    </div>
  );
}
