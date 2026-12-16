'use client';

import { cmsCoursesSchema, pagePageSchema, pageViewSchema } from '@futuretech/contracts';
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
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiGet, apiSend } from '../../lib/api-client';

export const KIND_LABELS = { PAGE: 'Trang', POST: 'Bài viết', COURSE: 'Khóa học' } as const;

export const statusText = (p: { status: string; changed: boolean }) =>
  p.status === 'DRAFT' ? 'Nháp' : p.changed ? 'Đã đăng, có thay đổi chưa đăng' : 'Đã đăng';

const slugify = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

function CreateDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [kind, setKind] = useState<keyof typeof KIND_LABELS>('PAGE');
  const [slug, setSlug] = useState('');
  const [touched, setTouched] = useState(false);
  const courses = useQuery({
    queryKey: ['cms-courses'],
    queryFn: () => apiGet('/cms/courses', cmsCoursesSchema),
    enabled: kind === 'COURSE',
  });
  const create = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiSend('POST', '/cms/pages', body, pageViewSchema),
    onSuccess: (page) => router.push(`/staff/cms/${page.id}`),
  });
  return (
    <Dialog title="Thêm trang" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          create.mutate({
            kind,
            slug,
            title: String(form.get('title')).trim(),
            body: '',
            courseId: kind === 'COURSE' ? String(form.get('courseId')) : undefined,
          });
        }}
      >
        <FormError message={create.error?.message} />
        <Field label="Loại">
          <Select
            value={kind}
            onChange={(e) => setKind(e.target.value as keyof typeof KIND_LABELS)}
          >
            {Object.entries(KIND_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        {kind === 'COURSE' && (
          <Field label="Khóa học">
            <Select name="courseId" required defaultValue="">
              <option value="" disabled>
                Chọn khóa học
              </option>
              {courses.data?.items
                .filter((c) => !c.hasPage)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.programName} · {c.name}
                  </option>
                ))}
            </Select>
          </Field>
        )}
        <Field label="Tiêu đề">
          <Input
            name="title"
            required
            maxLength={150}
            onChange={(e) => !touched && setSlug(slugify(e.target.value))}
          />
        </Field>
        <Field
          label="Đường dẫn"
          hint="Chữ thường không dấu, số, dấu gạch ngang. Không đổi được sau khi tạo."
        >
          <Input
            value={slug}
            required
            maxLength={80}
            onChange={(e) => {
              setTouched(true);
              setSlug(e.target.value);
            }}
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={create.isPending}>
            Tạo trang
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function PagesPanel({ canAuthor }: { canAuthor: boolean }) {
  const client = useQueryClient();
  const [kind, setKind] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const params = new URLSearchParams({ pageSize: '50' });
  if (kind) params.set('kind', kind);
  if (status) params.set('status', status);
  if (search) params.set('search', search);
  const pages = useQuery({
    queryKey: ['cms-pages', params.toString()],
    queryFn: () => apiGet(`/cms/pages?${params}`, pagePageSchema),
  });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-40">
          <Field label="Loại trang">
            <Select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="">Tất cả loại</option>
              {Object.entries(KIND_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="w-48">
          <Field label="Trạng thái">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Tất cả</option>
              <option value="DRAFT">Chỉ bản nháp</option>
              <option value="PUBLISHED">Chỉ trang đã đăng</option>
            </Select>
          </Field>
        </div>
        <div className="w-56">
          <Field label="Tìm trang">
            <Input value={search} onChange={(e) => setSearch(e.target.value)} />
          </Field>
        </div>
        {canAuthor && (
          <Button className="ml-auto" onClick={() => setAdding(true)}>
            Thêm trang
          </Button>
        )}
      </div>
      {pages.isPending && <LoadingState />}
      {pages.isError && (
        <ErrorState description={pages.error.message} onRetry={() => void pages.refetch()} />
      )}
      {pages.data?.items.length === 0 && <EmptyState title="Chưa có trang nào" />}
      <ul className="divide-y divide-border rounded-lg border border-border bg-surface empty:hidden">
        {pages.data?.items.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm">
            <Link href={`/staff/cms/${p.id}`} className="font-medium text-primary underline">
              {p.title}
            </Link>
            <span className="text-muted-foreground">
              {KIND_LABELS[p.kind]} · /{p.slug}
              {p.courseName ? ` · ${p.courseName}` : ''}
            </span>
            <span>{statusText(p)}</span>
          </li>
        ))}
      </ul>
      {adding && (
        <CreateDialog
          onClose={() => {
            setAdding(false);
            void client.invalidateQueries({ queryKey: ['cms-pages'] });
          }}
        />
      )}
    </div>
  );
}
