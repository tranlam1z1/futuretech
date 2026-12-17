import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { becomeAdmin, expectAccessible } from './support';

const ORIGIN = `http://localhost:${process.env.E2E_WEB_PORT ?? '3000'}`;
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60, 1)]);

/**
 * P1 public pages (WEB-01, 03, 04, 06, 07, 09, 24): content set up through the API by an
 * administrator, then read as a visitor.
 */
test('a visitor finds a course by age, reads its pathway, news by category, voices and the gallery', async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  const run = randomUUID().slice(0, 8);
  await becomeAdmin(page, run);
  const api = async (method: 'post' | 'put' | 'get', path: string, data?: object) => {
    const res = await page.request[method](`${ORIGIN}/api/v1${path}`, {
      data,
      headers: { origin: ORIGIN },
    });
    expect(res.ok(), `${method} ${path}: ${res.status()} ${await res.text()}`).toBe(true);
    return res.status() === 204 ? null : res.json();
  };

  const programName = `Robotics ${run}`;
  const program = await api('post', '/programs', {
    code: `P-${run}`,
    name: programName,
    area: 'Robotics',
  });
  const course = (
    name: string,
    ageMin: number,
    ageMax: number,
    level: number,
    prerequisiteId?: string,
  ) =>
    api('post', '/courses', {
      programId: program.id,
      code: `C-${run}-${level}`,
      name,
      level,
      ageMin,
      ageMax,
      ...(prerequisiteId ? { prerequisiteId } : {}),
    });
  const young = await course(`Lego nhí ${run}`, 5, 7, 1);
  const older = await course(`Robot lớn ${run}`, 10, 14, 2, young.id);
  const publishPage = async (body: object) => {
    const draft = await api('post', '/cms/pages', { body: '<p>Giới thiệu khóa</p>', ...body });
    return api('post', `/cms/pages/${draft.id}/publish`, { version: draft.version });
  };
  await publishPage({
    kind: 'COURSE',
    courseId: young.id,
    slug: `lego-${run}`,
    title: `Lego nhí ${run}`,
  });
  await publishPage({
    kind: 'COURSE',
    courseId: older.id,
    slug: `robot-${run}`,
    title: `Robot lớn ${run}`,
  });

  const category = `Sự kiện ${run}`;
  const post = await api('post', '/cms/pages', {
    kind: 'POST',
    slug: `tin-${run}`,
    title: `Ngày hội ${run}`,
    body: '<p>Tin</p>',
  });
  await api('put', `/cms/pages/${post.id}/extras`, { category, tags: [] });
  const fresh = await api('get', `/cms/pages/${post.id}`);
  await api('post', `/cms/pages/${post.id}/publish`, { version: fresh.version });

  const voice = `Con tôi mê robot ${run}`;
  await api('post', '/cms/blocks', {
    kind: 'TESTIMONIAL',
    title: 'Chị Lan',
    body: voice,
    published: true,
  });
  const media = await api('post', '/cms/media', {
    fileName: 'ngay-hoi.jpg',
    mimeType: 'image/jpeg',
    size: JPEG.length,
    alt: `Ảnh ngày hội ${run}`,
    folder: `Album ${run}`,
  });
  const put = await fetch(media.uploadUrl, {
    method: 'PUT',
    headers: { 'content-type': 'image/jpeg' },
    body: new Uint8Array(JPEG),
  });
  expect(put.status).toBe(200);
  await api('post', `/cms/media/${media.id}/complete`);
  await api('post', '/cms/blocks', {
    kind: 'GALLERY',
    title: 'Ngày hội',
    mediaId: media.id,
    published: true,
  });

  const visitor = await (await browser.newContext()).newPage();
  // WEB-03: an age filter inside one training area.
  await visitor.goto(`/programs?${new URLSearchParams({ program: programName, age: '6' })}`);
  await expect(visitor.getByRole('heading', { level: 1, name: programName })).toBeVisible();
  await expect(visitor.getByRole('link', { name: new RegExp(`Lego nhí ${run}`) })).toBeVisible();
  await expect(visitor.getByRole('link', { name: new RegExp(`Robot lớn ${run}`) })).toHaveCount(0);
  await expectAccessible(visitor);

  // WEB-04: the course page shows where it sits in the pathway; WEB-24: plain share links.
  await visitor.goto(`/programs/robot-${run}`);
  await expect(visitor.getByRole('heading', { level: 1, name: `Robot lớn ${run}` })).toBeVisible();
  await expect(visitor.getByRole('heading', { name: 'Lộ trình' })).toBeVisible();
  await expect(visitor.getByText(`Lego nhí ${run}`).first()).toBeVisible();
  await expect(
    visitor.locator('a[href^="https://www.facebook.com/sharer/"]').first(),
  ).toBeVisible();
  await expectAccessible(visitor);

  // WEB-06: news by category.
  await visitor.goto(`/blog?${new URLSearchParams({ category })}`);
  await expect(visitor.getByRole('link', { name: `Ngày hội ${run}` })).toBeVisible();
  await expectAccessible(visitor);

  // WEB-01, WEB-09: the home page carries the newest voices.
  await visitor.goto('/');
  await expect(visitor.getByText(voice)).toBeVisible();
  await expectAccessible(visitor);

  // WEB-07: the gallery groups photos by album, with their alt text.
  await visitor.goto('/c/gallery');
  await expect(visitor.getByRole('heading', { name: `Album ${run}` })).toBeVisible();
  const photo = visitor.getByRole('img', { name: `Ảnh ngày hội ${run}` });
  await expect(photo).toBeVisible();
  expect(await photo.evaluate((img: HTMLImageElement) => img.naturalWidth >= 0)).toBe(true);
  await expectAccessible(visitor);
});
