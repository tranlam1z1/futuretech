import type { LessonItemView } from '@futuretech/contracts';

export interface Slide {
  key: string;
  kind: 'text' | 'youtube' | 'file' | 'link';
  title: string;
  html?: string;
  item?: LessonItemView;
}

const KIND = { YOUTUBE: 'youtube', FILE: 'file', LINK: 'link' } as const;
const HEADING = /^<h2[^>]*>([\s\S]*?)<\/h2>/;

const plain = (html: string) => html.replace(/<[^>]+>/g, '').trim();

/**
 * Lesson text is cut at every second-level heading; each video, file and link follows as its own
 * slide. The server already sanitised the HTML, so cutting by tag is safe.
 */
export function buildSlides(lesson: {
  title: string;
  content: string;
  items: LessonItemView[];
}): Slide[] {
  const slides: Slide[] = [];
  const parts = lesson.content.split(/(?=<h2[\s>])/);
  parts.forEach((part, index) => {
    const heading = HEADING.exec(part);
    const html = (heading ? part.slice(heading[0].length) : part).trim();
    if (!heading && !html) return;
    slides.push({
      key: `text-${index}`,
      kind: 'text',
      title: heading ? plain(heading[1]!) : lesson.title,
      html,
    });
  });
  lesson.items.forEach((item, index) =>
    slides.push({ key: `item-${index}`, kind: KIND[item.kind], title: item.title, item }),
  );
  if (slides.length === 0)
    slides.push({ key: 'text-0', kind: 'text', title: lesson.title, html: '' });
  return slides;
}
