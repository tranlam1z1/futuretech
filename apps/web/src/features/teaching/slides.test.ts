import { expect, test } from 'vitest';
import { buildSlides } from './slides';

const item = (extra: object) => ({
  kind: 'LINK' as const,
  title: 'Mục',
  url: null,
  youtubeId: null,
  resourceId: null,
  fileName: null,
  mimeType: null,
  allowed: true,
  ...extra,
});

test('cuts the text at every heading, keeping what comes before as the first slide', () => {
  const slides = buildSlides({
    title: 'Cảm biến',
    content: '<p>Mục tiêu</p><h2>Phần 1</h2><p>A</p><p>B</p><h2>Phần 2</h2><ul><li>C</li></ul>',
    items: [],
  });
  expect(slides.map((s) => [s.kind, s.title])).toEqual([
    ['text', 'Cảm biến'],
    ['text', 'Phần 1'],
    ['text', 'Phần 2'],
  ]);
  expect(slides[0]!.html).toBe('<p>Mục tiêu</p>');
  expect(slides[1]!.html).toBe('<p>A</p><p>B</p>');
  expect(slides[2]!.html).toBe('<ul><li>C</li></ul>');
});

test('starts at the first heading when nothing comes before it', () => {
  const slides = buildSlides({ title: 'Bài', content: '<h2>Một</h2><p>x</p>', items: [] });
  expect(slides.map((s) => s.title)).toEqual(['Một']);
});

test('gives every video, file and link its own slide after the text', () => {
  const slides = buildSlides({
    title: 'Bài',
    content: '<h2>Một</h2><p>x</p>',
    items: [
      item({ kind: 'YOUTUBE', title: 'Video', youtubeId: 'dQw4w9WgXcQ' }),
      item({
        kind: 'FILE',
        title: 'Slide',
        resourceId: 'r1',
        fileName: 'a.pdf',
        mimeType: 'application/pdf',
      }),
      item({ kind: 'LINK', title: 'Scratch', url: 'https://scratch.mit.edu' }),
    ],
  });
  expect(slides.map((s) => s.kind)).toEqual(['text', 'youtube', 'file', 'link']);
  expect(slides[3]!.item?.url).toBe('https://scratch.mit.edu');
});

test('still has a slide for an empty lesson', () => {
  const slides = buildSlides({ title: 'Trống', content: '', items: [] });
  expect(slides).toHaveLength(1);
  expect(slides[0]).toMatchObject({ kind: 'text', title: 'Trống' });
});

test('keeps a stable key per slide', () => {
  const slides = buildSlides({ title: 'Bài', content: '<h2>A</h2><h2>B</h2>', items: [] });
  expect(new Set(slides.map((s) => s.key)).size).toBe(2);
});
