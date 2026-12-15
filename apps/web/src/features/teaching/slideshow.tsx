'use client';

import { type LessonItemView, type SessionLesson } from '@futuretech/contracts';
import { Button, Card, FormError } from '@futuretech/ui';
import { useMutation } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Maximize } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { z } from 'zod';
import { apiGet, apiSend } from '../../lib/api-client';
import { buildSlides, type Slide } from './slides';

type Assigned = Extract<SessionLesson, { assigned: true }>;
const anything = { safeParse: (data: unknown) => ({ success: true as const, data }) };
const fileUrl = z.object({ url: z.url() });

function hostOf(url: string | null) {
  try {
    return url ? new URL(url).hostname : '';
  } catch {
    return '';
  }
}

function OpenFile({ sessionId, item }: { sessionId: string; item: LessonItemView }) {
  const open = useMutation({
    mutationFn: () => apiGet(`/sessions/${sessionId}/lesson/files/${item.resourceId}`, fileUrl),
    onSuccess: ({ url }) => window.open(url, '_blank', 'noopener,noreferrer'),
  });
  return (
    <div className="space-y-2">
      <p>{item.fileName}</p>
      <FormError message={open.error?.message} />
      <Button disabled={open.isPending} onClick={() => open.mutate()}>
        Mở tệp
      </Button>
    </div>
  );
}

function Body({ sessionId, slide }: { sessionId: string; slide: Slide }) {
  const { item } = slide;
  if (slide.kind === 'text') {
    return (
      <div className="lesson-content" dangerouslySetInnerHTML={{ __html: slide.html ?? '' }} />
    );
  }
  if (!item) return null;
  if (slide.kind === 'youtube') {
    return (
      <iframe
        title={item.title}
        className="aspect-video w-full max-w-4xl rounded-md"
        src={`https://www.youtube-nocookie.com/embed/${item.youtubeId}`}
        allow="fullscreen"
        referrerPolicy="strict-origin-when-cross-origin"
      />
    );
  }
  if (slide.kind === 'file') return <OpenFile sessionId={sessionId} item={item} />;
  if (!item.allowed) {
    return (
      <p role="alert" className="rounded-md border border-destructive p-3 text-destructive">
        Tên miền {hostOf(item.url)} chưa được duyệt, nên không mở được. Nhờ quản trị viên duyệt
        trước.
      </p>
    );
  }
  return (
    <a
      href={item.url ?? undefined}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center text-primary underline"
    >
      Mở {item.title} ở tab mới
    </a>
  );
}

/** Full-screen teaching view: one slide at a time, keyboard friendly, progress kept per click. */
export function Slideshow({ sessionId, lesson }: { sessionId: string; lesson: Assigned }) {
  const version = lesson.version;
  const slides = useMemo(
    () =>
      buildSlides({
        title: version?.title ?? lesson.lessonTitle,
        content: version?.content ?? '',
        items: version?.items ?? [],
      }),
    [version, lesson.lessonTitle],
  );
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState<number[]>(lesson.progress?.doneSlides ?? []);
  const [note, setNote] = useState(lesson.progress?.note ?? '');
  const stage = useRef<HTMLDivElement>(null);
  const last = slides.length - 1;
  const save = useMutation({
    mutationFn: (next: { doneSlides: number[]; note: string }) =>
      apiSend(
        'PUT',
        `/sessions/${sessionId}/lesson/progress`,
        { doneSlides: next.doneSlides, totalSlides: slides.length, note: next.note },
        anything,
      ),
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLElement &&
        /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)
      )
        return;
      if (event.key === 'ArrowRight') setIndex((i) => Math.min(i + 1, last));
      if (event.key === 'ArrowLeft') setIndex((i) => Math.max(i - 1, 0));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [last]);

  const slide = slides[index]!;
  const taught = done.includes(index);
  const toggle = () => {
    const next = taught ? done.filter((n) => n !== index) : [...done, index].sort((a, b) => a - b);
    setDone(next);
    save.mutate({ doneSlides: next, note });
  };

  return (
    <div ref={stage} data-testid="stage" className="space-y-4 bg-background p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          aria-label="Slide trước"
          disabled={index === 0}
          onClick={() => setIndex(index - 1)}
        >
          <ChevronLeft aria-hidden className="size-4" />
        </Button>
        <p role="status" aria-live="polite" className="px-2 text-sm">
          Slide {index + 1} / {slides.length}
        </p>
        <Button
          variant="outline"
          aria-label="Slide sau"
          disabled={index === last}
          onClick={() => setIndex(index + 1)}
        >
          <ChevronRight aria-hidden className="size-4" />
        </Button>
        <Button variant="outline" onClick={() => void stage.current?.requestFullscreen()}>
          <Maximize aria-hidden className="size-4" /> Toàn màn hình
        </Button>
      </div>
      <Card>
        <h2 className="mb-3 text-2xl font-semibold">{slide.title}</h2>
        <Body sessionId={sessionId} slide={slide} />
      </Card>
      <FormError message={save.error?.message} />
      {lesson.canTeach ? (
        <div className="space-y-2">
          <Button variant={taught ? 'outline' : 'primary'} onClick={toggle}>
            {taught ? 'Bỏ đánh dấu đã dạy' : 'Đánh dấu đã dạy'}
          </Button>
          <label className="block text-sm font-medium" htmlFor="teach-note">
            Ghi chú buổi dạy
          </label>
          <textarea
            id="teach-note"
            className="min-h-20 w-full rounded-md border border-border bg-surface p-2 text-sm"
            maxLength={2000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => save.mutate({ doneSlides: done, note })}
          />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Chưa đến giờ dạy hoặc đã hết thời gian ghi tiến độ
        </p>
      )}
    </div>
  );
}
