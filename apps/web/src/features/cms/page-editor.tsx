'use client';

import { pageViewSchema, type PageView } from '@futuretech/contracts';
import { Button, Card, ErrorState, Field, FormError, Input, LoadingState } from '@futuretech/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';
import { RichText } from '../curriculum/rich-text';
import { KIND_LABELS, statusText } from './pages-panel';

const publicPath = (p: PageView) =>
  p.slug === 'home'
    ? '/'
    : p.kind === 'POST'
      ? `/blog/${p.slug}`
      : p.kind === 'COURSE'
        ? `/programs/${p.slug}`
        : `/p/${p.slug}`;

function Form({ page, canPublish }: { page: PageView; canPublish: boolean }) {
  const client = useQueryClient();
  const [title, setTitle] = useState(page.title);
  const [summary, setSummary] = useState(page.summary ?? '');
  const [body, setBody] = useState(page.body);
  const [seoTitle, setSeoTitle] = useState(page.seoTitle ?? '');
  const [seoDescription, setSeoDescription] = useState(page.seoDescription ?? '');
  const [dirty, setDirty] = useState(false);
  const done = (next: PageView) => {
    client.setQueryData(['cms-page', page.id], next);
    void client.invalidateQueries({ queryKey: ['cms-pages'] });
    setDirty(false);
  };
  const save = useMutation({
    mutationFn: () =>
      apiSend(
        'PUT',
        `/cms/pages/${page.id}`,
        { title, summary, body, seoTitle, seoDescription, version: page.version },
        pageViewSchema,
      ),
    onSuccess: done,
  });
  const status = useMutation({
    mutationFn: (action: 'publish' | 'unpublish') =>
      apiSend('POST', `/cms/pages/${page.id}/${action}`, { version: page.version }, pageViewSchema),
    onSuccess: done,
  });
  const edit =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setDirty(true);
    };
  return (
    <div className="space-y-4">
      <Card>
        <p className="text-sm">
          {KIND_LABELS[page.kind]} · /{page.slug} · {statusText(page)}
        </p>
        {page.status === 'PUBLISHED' && (
          <Link
            href={publicPath(page)}
            className="inline-flex min-h-11 items-center text-primary underline"
          >
            Xem trên website
          </Link>
        )}
      </Card>
      <FormError message={save.error?.message ?? status.error?.message} />
      <Field label="Tiêu đề">
        <Input value={title} maxLength={150} onChange={(e) => edit(setTitle)(e.target.value)} />
      </Field>
      <Field label="Mô tả ngắn" hint="Hiện ở danh sách và khi chia sẻ">
        <Input value={summary} maxLength={300} onChange={(e) => edit(setSummary)(e.target.value)} />
      </Field>
      <RichText initial={page.body} onChange={edit(setBody)} />
      <fieldset className="space-y-3">
        <legend className="font-medium">Tối ưu tìm kiếm (SEO)</legend>
        <Field label="Tiêu đề SEO" hint="Tối đa 70 ký tự">
          <Input
            value={seoTitle}
            maxLength={70}
            onChange={(e) => edit(setSeoTitle)(e.target.value)}
          />
        </Field>
        <Field label="Mô tả SEO" hint="Tối đa 160 ký tự">
          <Input
            value={seoDescription}
            maxLength={160}
            onChange={(e) => edit(setSeoDescription)(e.target.value)}
          />
        </Field>
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Button disabled={save.isPending} onClick={() => save.mutate()}>
          Lưu nháp
        </Button>
        {canPublish && (
          <Button
            variant="outline"
            disabled={dirty || status.isPending}
            onClick={() => status.mutate('publish')}
          >
            Đăng lên website
          </Button>
        )}
        {canPublish && page.status === 'PUBLISHED' && (
          <Button
            variant="outline"
            disabled={dirty || status.isPending}
            onClick={() => status.mutate('unpublish')}
          >
            Gỡ khỏi website
          </Button>
        )}
      </div>
      {dirty && canPublish && (
        <p className="text-sm text-muted-foreground">Lưu nháp trước khi đăng.</p>
      )}
    </div>
  );
}

export function PageEditor({ id, canPublish }: { id: string; canPublish: boolean }) {
  const page = useQuery({
    queryKey: ['cms-page', id],
    queryFn: () => apiGet(`/cms/pages/${id}`, pageViewSchema),
  });
  if (page.isPending) return <LoadingState />;
  if (page.isError)
    return <ErrorState description={page.error.message} onRetry={() => void page.refetch()} />;
  // A new version after every save: the form starts again from what the server has.
  return <Form key={page.data.version} page={page.data} canPublish={canPublish} />;
}
