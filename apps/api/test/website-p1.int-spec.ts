/**
 * P1 verification of website capabilities written in the autonomous batches without their own
 * tests: the media library (WEB-29), content blocks for the home page, gallery and testimonials
 * (WEB-01, WEB-07, WEB-09), scheduling, categories and history of pages (WEB-06, WEB-28), and the
 * course facts on a course page (WEB-04).
 */
import { publishDue } from '@futuretech/backend-core';
import { randomUUID } from 'node:crypto';
import { call, createUser, type Harness, signIn, startApp } from './support.js';

let h: Harness;
let asAdmin: string;
let asEditor: string;
let asTeacher: string;

const DAY = 24 * 60 * 60_000;
const tag = () => randomUUID().slice(0, 8);
const get = (path: string, cookie?: string) => call(h, 'get', path, cookie);
const post = (path: string, cookie: string, body: object = {}) =>
  call(h, 'post', path, cookie).send(body);
const put = (path: string, cookie: string, body: object) => call(h, 'put', path, cookie).send(body);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60, 1)]);
const putFile = (url: string, body: Buffer, type = 'image/jpeg') =>
  fetch(url, { method: 'PUT', headers: { 'content-type': type }, body: new Uint8Array(body) });

async function uploadedImage(folder = 'Hoạt động', body = JPEG) {
  const res = await post('/cms/media', asEditor, {
    fileName: 'lop-hoc.jpg',
    mimeType: 'image/jpeg',
    size: body.length,
    alt: 'Học viên lắp robot',
    folder,
  }).expect(201);
  expect((await putFile(res.body.uploadUrl, body)).status).toBe(200);
  return res.body.id as string;
}

const block = (body: object, cookie = asAdmin) =>
  post('/cms/blocks', cookie, { title: `Khối ${tag()}`, published: true, ...body });
const publicIds = async (kind: string) =>
  ((await get(`/public/blocks?kind=${kind}`).expect(200)).body.items as { id: string }[]).map(
    (b) => b.id,
  );

const draft = async (body: object = {}) =>
  (
    await post('/cms/pages', asEditor, {
      kind: 'POST',
      slug: `bai-${tag()}`,
      title: 'Bài viết',
      body: '<p>Nội dung</p>',
      ...body,
    }).expect(201)
  ).body as { id: string; slug: string; version: number };
const publish = (page: { id: string; version: number }) =>
  post(`/cms/pages/${page.id}/publish`, asAdmin, { version: page.version }).expect(200);

beforeAll(async () => {
  h = await startApp();
  asAdmin = await signIn(h, (await createUser(h, { grants: [{ role: 'ADMIN' }] })).email);
  asEditor = await signIn(h, (await createUser(h, { grants: [{ role: 'EDITOR' }] })).email);
  const branch = await h.prisma.branch.create({
    data: { code: `W-${tag()}`.toUpperCase(), name: 'Cơ sở web' },
  });
  asTeacher = await signIn(
    h,
    (await createUser(h, { grants: [{ role: 'TEACHER', branchId: branch.id }] })).email,
  );
});
afterAll(async () => {
  await h?.stop();
});
beforeEach(async () => {
  await h.clearRateLimits();
});

describe('WEB-29 media library', () => {
  it('keeps an uploaded image in its folder once its content is checked', async () => {
    const id = await uploadedImage('Ngày hội 2027');
    const listedBefore = (await get('/cms/media', asEditor).expect(200)).body.items as {
      id: string;
    }[];
    expect(listedBefore.map((m) => m.id)).not.toContain(id); // not verified yet
    await post(`/cms/media/${id}/complete`, asEditor).expect(204);
    const listed = (await get('/cms/media', asEditor).expect(200)).body.items as {
      id: string;
      folder: string;
      alt: string;
    }[];
    expect(listed.find((m) => m.id === id)).toMatchObject({
      folder: 'Ngày hội 2027',
      alt: 'Học viên lắp robot',
    });
    const link = await get(`/cms/media/${id}/file`, asEditor).expect(302);
    const file = await fetch(link.headers.location as string);
    expect(Buffer.from(await file.arrayBuffer())).toEqual(JPEG);
    expect(
      await h.prisma.auditEvent.count({ where: { action: 'cms.media_added', objectId: id } }),
    ).toBe(1);
  });

  it('refuses a file that is not what it claims, other types, a missing alt text and non-editors', async () => {
    const fake = await uploadedImage('x', Buffer.alloc(64, 0x41));
    await post(`/cms/media/${fake}/complete`, asEditor).expect(400);
    await post('/cms/media', asEditor, {
      fileName: 'a.pdf',
      mimeType: 'application/pdf',
      size: 10,
      alt: 'x',
    }).expect(400);
    await post('/cms/media', asEditor, {
      fileName: 'a.jpg',
      mimeType: 'image/jpeg',
      size: 10,
      alt: '',
    }).expect(400);
    await post('/cms/media', asTeacher, {
      fileName: 'a.jpg',
      mimeType: 'image/jpeg',
      size: 10,
      alt: 'x',
    }).expect(403);
    await get('/cms/media', asTeacher).expect(403);
  });

  it('opens a file to visitors only while a visible block shows it', async () => {
    const id = await uploadedImage();
    await post(`/cms/media/${id}/complete`, asEditor).expect(204);
    await get(`/public/media/${id}`).expect(404);
    const shown = await block({ kind: 'GALLERY', mediaId: id }).expect(201);
    const res = await get(`/public/media/${id}`);
    expect([200, 302]).toContain(res.status);
    await put(`/cms/blocks/${shown.body.id}`, asAdmin, {
      kind: 'GALLERY',
      title: shown.body.title,
      mediaId: id,
      published: false,
      version: shown.body.version,
    }).expect(200);
    await get(`/public/media/${id}`).expect(404);
  });
});

describe('WEB-01, WEB-07, WEB-09 content blocks', () => {
  it('show banners, gallery and testimonials to visitors only when published and in their window', async () => {
    const banner = await block({ kind: 'BANNER', link: '/programs' }).expect(201);
    const testimonial = await block({
      kind: 'TESTIMONIAL',
      body: 'Con tôi rất thích học robot.',
    }).expect(201);
    const hidden = await block({ kind: 'BANNER', published: false }).expect(201);
    const later = await block({
      kind: 'BANNER',
      startsAt: new Date(Date.now() + DAY).toISOString(),
    }).expect(201);
    const over = await block({
      kind: 'BANNER',
      startsAt: new Date(Date.now() - 2 * DAY).toISOString(),
      endsAt: new Date(Date.now() - DAY).toISOString(),
    }).expect(201);

    const banners = await publicIds('BANNER');
    expect(banners).toContain(banner.body.id);
    for (const b of [hidden, later, over]) expect(banners).not.toContain(b.body.id);
    expect(await publicIds('TESTIMONIAL')).toContain(testimonial.body.id);
    expect(await publicIds('GALLERY')).not.toContain(banner.body.id);
    // Staff see everything, drafts included.
    const all = (await get('/cms/blocks?kind=BANNER', asEditor).expect(200)).body.items as {
      id: string;
    }[];
    expect(all.map((b) => b.id)).toEqual(expect.arrayContaining([hidden.body.id, later.body.id]));
  });

  it('accept only site paths or https links, and refuse a stale edit and non-editors', async () => {
    for (const link of ['javascript:alert(1)', '//evil.test', 'http://x.test']) {
      await block({ kind: 'BANNER', link }).expect(400);
    }
    const created = await block({ kind: 'ANNOUNCEMENT', link: 'https://example.test/a' }).expect(
      201,
    );
    const body = { kind: 'ANNOUNCEMENT', title: 'Đã sửa', published: true };
    await put(`/cms/blocks/${created.body.id}`, asAdmin, {
      ...body,
      version: created.body.version,
    }).expect(200);
    await put(`/cms/blocks/${created.body.id}`, asAdmin, {
      ...body,
      version: created.body.version,
    }).expect(409);
    await block({ kind: 'BANNER' }, asTeacher).expect(403);
    // Writers prepare drafts; putting anything on the site, or changing what is there, is publishing.
    await block({ kind: 'BANNER' }, asEditor).expect(403);
    const prepared = await block({ kind: 'BANNER', published: false }, asEditor).expect(201);
    expect(prepared.body.published).toBe(false);
    await put(`/cms/blocks/${created.body.id}`, asEditor, {
      ...body,
      published: false,
      version: created.body.version + 1,
    }).expect(403);
    await get('/cms/blocks', asTeacher).expect(403);
  });
});

describe('WEB-06, WEB-28 categories, scheduling and history', () => {
  it('filters published posts by category and tag', async () => {
    const category = `Sự kiện ${tag()}`;
    const label = `t${tag()}`;
    const tagged = await draft();
    await put(`/cms/pages/${tagged.id}/extras`, asAdmin, { category, tags: [label] }).expect(200);
    const fresh = (await get(`/cms/pages/${tagged.id}`, asEditor).expect(200)).body;
    await publish(fresh);
    const other = await draft();
    await publish(other);

    const byCategory = await get(
      `/public/pages?kind=POST&category=${encodeURIComponent(category)}`,
    ).expect(200);
    expect(byCategory.body.items.map((p: { slug: string }) => p.slug)).toEqual([tagged.slug]);
    const byTag = await get(`/public/pages?kind=POST&tag=${label}`).expect(200);
    expect(byTag.body.items.map((p: { slug: string }) => p.slug)).toEqual([tagged.slug]);
    // Writers may not change what reaches visitors; publishers may.
    await put(`/cms/pages/${tagged.id}/extras`, asEditor, { category }).expect(403);
  });

  it('publishes a scheduled draft when its time comes, once', async () => {
    const page = await draft({ title: 'Hẹn giờ' });
    await put(`/cms/pages/${page.id}/extras`, asAdmin, {
      publishAt: new Date(Date.now() + 3_600_000).toISOString(),
    }).expect(200);
    await publishDue(h.prisma);
    await get(`/public/pages/${page.slug}`).expect(404);
    const later = new Date(Date.now() + 2 * 3_600_000);
    await publishDue(h.prisma, later);
    await publishDue(h.prisma, later);
    expect((await get(`/public/pages/${page.slug}`).expect(200)).body.title).toBe('Hẹn giờ');
    expect(await h.prisma.pageRevision.count({ where: { pageId: page.id } })).toBe(1);
  });

  it('puts an earlier published text back into the draft, visible only once republished', async () => {
    const page = await draft({ title: 'Bản một' });
    await publish(page);
    let current = (await get(`/cms/pages/${page.id}`, asEditor).expect(200)).body;
    current = (
      await put(`/cms/pages/${page.id}`, asEditor, {
        title: 'Bản hai',
        body: '<p>Mới</p>',
        version: current.version,
      }).expect(200)
    ).body;
    await publish(current);
    const extras = (await get(`/cms/pages/${page.id}/extras`, asEditor).expect(200)).body;
    const first = extras.revisions.find((r: { title: string }) => r.title === 'Bản một');
    expect(first).toBeTruthy();

    await post(`/cms/pages/${page.id}/revisions/${first.id}/restore`, asEditor).expect(200);
    const restored = (await get(`/cms/pages/${page.id}`, asEditor).expect(200)).body;
    expect(restored.title).toBe('Bản một');
    expect((await get(`/public/pages/${page.slug}`).expect(200)).body.title).toBe('Bản hai');
    await publish(restored);
    expect((await get(`/public/pages/${page.slug}`).expect(200)).body.title).toBe('Bản một');
    await post(`/cms/pages/${page.id}/revisions/${randomUUID()}/restore`, asEditor).expect(404);
    await post(`/cms/pages/${page.id}/revisions/${first.id}/restore`, asTeacher).expect(403);
  });
});

describe('WEB-04 course facts', () => {
  it('show the pathway, coming classes and, when chosen, the organisation prices', async () => {
    const program = await post('/programs', asAdmin, {
      code: `P-${tag()}`,
      name: 'Lập trình',
      area: 'Coding',
    }).expect(201);
    const course = async (name: string, level: number, prerequisiteId?: string) =>
      (
        await post('/courses', asAdmin, {
          programId: program.body.id,
          code: `C-${tag()}`,
          name,
          level,
          ageMin: 8,
          ageMax: 14,
          ...(prerequisiteId ? { prerequisiteId } : {}),
        }).expect(201)
      ).body.id as string;
    const one = await course('Scratch 1', 1);
    const two = await course('Scratch 2', 2, one);
    await course('Python 1', 3, two);
    await h.prisma.feePlan.create({
      data: {
        courseId: two,
        branchId: null,
        name: 'Trọn khóa',
        unit: 'COURSE',
        amount: 4_500_000,
        validFrom: new Date('2020-01-01'),
        active: true,
      },
    });
    const page = (
      await post('/cms/pages', asEditor, {
        kind: 'COURSE',
        courseId: two,
        slug: `khoa-${tag()}`,
        title: 'Scratch 2',
        body: '<p>Khóa học</p>',
      }).expect(201)
    ).body;
    await get(`/public/courses/${page.slug}/facts`).expect(404); // not published yet
    await publish(page);

    const facts = (await get(`/public/courses/${page.slug}/facts`).expect(200)).body;
    expect(facts.pathway).toEqual({ before: ['Scratch 1'], after: ['Python 1'] });
    expect(facts.plans).toEqual([]); // prices are hidden unless chosen
    await put(`/cms/pages/${page.id}/extras`, asAdmin, { showPrices: true }).expect(200);
    const priced = (await get(`/public/courses/${page.slug}/facts`).expect(200)).body;
    expect(priced.plans).toEqual([{ name: 'Trọn khóa', unit: 'COURSE', amount: 4_500_000 }]);
  });
});
