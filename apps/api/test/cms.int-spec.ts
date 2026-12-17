import { randomUUID } from 'node:crypto';
import { call, createUser, type Harness, signIn, signInAs, startApp } from './support.js';

let h: Harness;
let asAdmin: string;
let asEditor: string;
let asMarketing: string;
let asTeacher: string;
let courseId: string;
let branch: { id: string; code: string };

const DAY = 24 * 60 * 60_000;
const tag = () => randomUUID().slice(0, 8);
const get = (path: string, cookie?: string) => call(h, 'get', path, cookie);
const post = (path: string, cookie: string, body: object = {}) =>
  call(h, 'post', path, cookie).send(body);
const put = (path: string, cookie: string, body: object) => call(h, 'put', path, cookie).send(body);
const slug = () => `trang-${tag()}`;

const draft = async (body: object = {}, cookie = asEditor) =>
  (
    await post('/cms/pages', cookie, {
      kind: 'PAGE',
      slug: slug(),
      title: 'Giới thiệu',
      body: '<p>Nội dung</p>',
      ...body,
    }).expect(201)
  ).body;
const publish = (page: { id: string; version: number }, cookie = asAdmin) =>
  post(`/cms/pages/${page.id}/publish`, cookie, { version: page.version });

beforeAll(async () => {
  h = await startApp();
  asAdmin = await signInAs(h, await createUser(h, { grants: [{ role: 'ADMIN' }] }));
  asEditor = await signIn(h, (await createUser(h, { grants: [{ role: 'EDITOR' }] })).email);
  asMarketing = await signIn(h, (await createUser(h, { grants: [{ role: 'MARKETING' }] })).email);
  branch = await h.prisma.branch.create({
    data: { code: `W-${tag()}`.toUpperCase(), name: 'Cơ sở web', address: '1 Đường giả' },
  });
  asTeacher = await signIn(
    h,
    (await createUser(h, { grants: [{ role: 'TEACHER', branchId: branch.id }] })).email,
  );
  const program = await post('/programs', asAdmin, {
    code: `P-${tag()}`,
    name: 'Robotics',
    area: 'Robotics',
  });
  courseId = (
    await post('/courses', asAdmin, {
      programId: program.body.id,
      code: `C-${tag()}`,
      name: 'Robot cấp 1',
      level: 1,
      ageMin: 6,
      ageMax: 12,
    }).expect(201)
  ).body.id;
});
afterAll(async () => {
  await h?.stop();
});
beforeEach(async () => {
  await h.clearRateLimits();
});

describe('drafts and publication', () => {
  it('keeps a draft away from visitors until an administrator publishes it', async () => {
    const page = await draft();
    await get(`/public/pages/${page.slug}`).expect(404);
    await publish(page, asEditor).expect(403);
    await publish(page, asMarketing).expect(403);
    const live = await publish(page).expect(200);
    expect(live.body).toMatchObject({ status: 'PUBLISHED', changed: false });
    const seen = await get(`/public/pages/${page.slug}`).expect(200);
    expect(seen.body).toMatchObject({ slug: page.slug, title: 'Giới thiệu', kind: 'PAGE' });
    expect(seen.body.body).toBe('<p>Nội dung</p>');
  });

  it('shows visitors the published text while editors keep changing the draft', async () => {
    const page = await draft();
    const live = (await publish(page).expect(200)).body;
    const edited = await put(`/cms/pages/${page.id}`, asEditor, {
      title: 'Tiêu đề mới',
      body: '<p>Bản nháp mới</p>',
      version: live.version,
    }).expect(200);
    expect(edited.body).toMatchObject({ status: 'PUBLISHED', changed: true, title: 'Tiêu đề mới' });
    const seen = (await get(`/public/pages/${page.slug}`).expect(200)).body;
    expect(seen).toMatchObject({ title: 'Giới thiệu', body: '<p>Nội dung</p>' });
    await publish(edited.body).expect(200);
    expect((await get(`/public/pages/${page.slug}`)).body.title).toBe('Tiêu đề mới');
  });

  it('hides a page again when it is taken down, and refuses a stale edit', async () => {
    const page = await draft();
    const live = (await publish(page).expect(200)).body;
    await post(`/cms/pages/${page.id}/unpublish`, asEditor, { version: live.version }).expect(403);
    const down = await post(`/cms/pages/${page.id}/unpublish`, asAdmin, {
      version: live.version,
    }).expect(200);
    expect(down.body.status).toBe('DRAFT');
    await get(`/public/pages/${page.slug}`).expect(404);
    await put(`/cms/pages/${page.id}`, asEditor, {
      title: 'x',
      body: '',
      version: live.version,
    }).then((r) => expect([r.status, r.body.code]).toEqual([409, 'STALE_VERSION']));
  });

  it('strips scripts, event handlers and unsafe links from what visitors read', async () => {
    const page = await draft({
      body: '<h2>Tiêu đề</h2><p onclick="x()">Chữ</p><script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">bấm</a><a href="https://example.test/">tốt</a>',
    });
    await publish(page).expect(200);
    const body = (await get(`/public/pages/${page.slug}`).expect(200)).body.body as string;
    expect(body).not.toMatch(/script|onclick|onerror|javascript:|<img/i);
    expect(body).toContain('https://example.test/');
    expect(body).toContain('<h2>Tiêu đề</h2>');
  });
});

describe('who may do what', () => {
  it('lets writers list and edit drafts, and nobody else', async () => {
    const page = await draft();
    for (const cookie of [asEditor, asMarketing, asAdmin]) {
      await get('/cms/pages', cookie).expect(200);
      await get(`/cms/pages/${page.id}`, cookie).expect(200);
    }
    await get('/cms/pages', asTeacher).expect(403);
    await get('/cms/pages').expect(401);
    await post('/cms/pages', asTeacher, {
      kind: 'PAGE',
      slug: slug(),
      title: 'x',
      body: '',
    }).expect(403);
  });

  it('asks for a clean slug, one page per slug, and one page per course', async () => {
    await post('/cms/pages', asEditor, {
      kind: 'PAGE',
      slug: 'Co Dau',
      title: 'x',
      body: '',
    }).expect(400);
    const taken = await draft();
    await post('/cms/pages', asEditor, {
      kind: 'PAGE',
      slug: taken.slug,
      title: 'x',
      body: '',
    }).then((r) => expect([r.status, r.body.code]).toEqual([409, 'SLUG_TAKEN']));
    await post('/cms/pages', asEditor, {
      kind: 'COURSE',
      slug: slug(),
      title: 'x',
      body: '',
    }).expect(400);
    await post('/cms/pages', asEditor, {
      kind: 'PAGE',
      slug: slug(),
      title: 'x',
      body: '',
      courseId,
    }).expect(400);
    await post('/cms/pages', asEditor, {
      kind: 'COURSE',
      slug: slug(),
      title: 'x',
      body: '',
      courseId: randomUUID(),
    }).expect(404);
  });

  it('filters the list by kind, status and search', async () => {
    const word = `tim-${tag()}`;
    const page = await draft({ title: `Bài ${word}`, kind: 'POST' });
    const found = await get(`/cms/pages?kind=POST&status=DRAFT&search=${word}`, asEditor).expect(
      200,
    );
    expect(found.body.items.map((p: { id: string }) => p.id)).toEqual([page.id]);
  });
});

describe('choosing a course for a course page', () => {
  it('lets writers see the courses without the curriculum permission, and says which have a page', async () => {
    const res = await get('/cms/courses', asEditor).expect(200);
    const mine = res.body.items.find((c: { id: string }) => c.id === courseId);
    expect(mine).toMatchObject({ name: 'Robot cấp 1', programName: 'Robotics' });
    expect(typeof mine.hasPage).toBe('boolean');
    await get('/cms/courses', asTeacher).expect(403);
  });
});

describe('course pages and lists', () => {
  it('shows a course page with the course facts, and stops when the course is switched off', async () => {
    const page = (
      await post('/cms/pages', asEditor, {
        kind: 'COURSE',
        slug: slug(),
        title: 'Robot cấp 1',
        summary: 'Làm quen robot',
        body: '<p>Chi tiết</p>',
        courseId,
      }).expect(201)
    ).body;
    await post('/cms/pages', asEditor, {
      kind: 'COURSE',
      slug: slug(),
      title: 'Lặp',
      body: '',
      courseId,
    }).then((r) => expect([r.status, r.body.code]).toEqual([409, 'COURSE_PAGE_EXISTS']));
    await publish(page).expect(200);
    const seen = (await get(`/public/pages/${page.slug}`).expect(200)).body;
    expect(seen.course).toEqual({
      name: 'Robot cấp 1',
      level: 1,
      ageMin: 6,
      ageMax: 12,
      programName: 'Robotics',
    });
    const listed = await get('/public/pages?kind=COURSE').expect(200);
    expect(listed.body.items.map((p: { slug: string }) => p.slug)).toContain(page.slug);
    expect(listed.body.items[0]).not.toHaveProperty('body');

    await h.prisma.course.update({ where: { id: courseId }, data: { active: false } });
    await get(`/public/pages/${page.slug}`).expect(404);
    const after = await get('/public/pages?kind=COURSE').expect(200);
    expect(after.body.items.map((p: { slug: string }) => p.slug)).not.toContain(page.slug);
    await h.prisma.course.update({ where: { id: courseId }, data: { active: true } });
  });

  it('lists only published posts, newest first, and pages through them', async () => {
    const first = await draft({ kind: 'POST', title: 'Bài cũ' });
    await publish(first).expect(200);
    const second = await draft({ kind: 'POST', title: 'Bài mới' });
    await publish(second).expect(200);
    await draft({ kind: 'POST', title: 'Bài nháp' });
    const list = (await get('/public/pages?kind=POST&pageSize=2').expect(200)).body;
    expect(list.items.map((p: { title: string }) => p.title)).toEqual(['Bài mới', 'Bài cũ']);
    expect(list.items.some((p: { title: string }) => p.title === 'Bài nháp')).toBe(false);
    await get('/public/pages?kind=PAGE').expect(400);
  });

  it('puts only published pages in the sitemap', async () => {
    const live = await draft();
    await publish(live).expect(200);
    const hidden = await draft();
    const map = (await get('/public/sitemap').expect(200)).body.items.map(
      (i: { slug: string }) => i.slug,
    );
    expect(map).toContain(live.slug);
    expect(map).not.toContain(hidden.slug);
  });
});

describe('site settings', () => {
  const settings = (extra: object = {}) => ({
    brandName: 'FutureTech',
    menu: [{ label: 'Giới thiệu', path: '/p/gioi-thieu' }],
    ...extra,
  });

  it('has a default brand before anyone sets it, and is readable by anyone', async () => {
    const res = await get('/public/site').expect(200);
    expect(res.body.settings.brandName).toBeTruthy();
    expect(Array.isArray(res.body.settings.menu)).toBe(true);
  });

  it('is edited by administrators only, with a version check', async () => {
    const current = (await get('/public/site').expect(200)).body;
    const body = { settings: settings({ tagline: 'Công nghệ cho trẻ' }), version: current.version };
    await put('/cms/site', asEditor, body).expect(403);
    const saved = await put('/cms/site', asAdmin, body).expect(200);
    expect(saved.body.version).toBe(current.version + 1);
    expect((await get('/public/site')).body.settings.tagline).toBe('Công nghệ cho trẻ');
    await put('/cms/site', asAdmin, body).then((r) =>
      expect([r.status, r.body.code]).toEqual([409, 'STALE_VERSION']),
    );
  });

  it.each([
    ['a script link in the menu', { menu: [{ label: 'x', path: 'javascript:alert(1)' }] }],
    ['a link to another site in the menu', { menu: [{ label: 'x', path: '//evil.test' }] }],
    ['a map that is not https', { mapUrl: 'http://maps.test/x' }],
    ['a made-up analytics id', { tracking: { ga4: 'abc' } }],
    [
      'too many menu items',
      { menu: Array.from({ length: 9 }, (_, i) => ({ label: `m${i}`, path: '/x' })) },
    ],
  ])('refuses %s', async (_name, extra) => {
    const current = (await get('/public/site').expect(200)).body;
    await put('/cms/site', asAdmin, { settings: settings(extra), version: current.version }).expect(
      400,
    );
  });

  it('keeps tracking ids for the website to use', async () => {
    const current = (await get('/public/site').expect(200)).body;
    await put('/cms/site', asAdmin, {
      settings: settings({ tracking: { ga4: 'G-ABCD1234', gtm: '', metaPixel: '12345678901' } }),
      version: current.version,
    }).expect(200);
    const seen = (await get('/public/site')).body.settings.tracking;
    expect(seen).toEqual({ ga4: 'G-ABCD1234', metaPixel: '12345678901' });
  });
});

describe('the branch list for the website form', () => {
  it('names open branches with their code, and nothing else about them', async () => {
    const closed = await h.prisma.branch.create({
      data: { code: `X-${tag()}`.toUpperCase(), name: 'Cơ sở đã đóng', active: false },
    });
    const res = (await get('/public/branches').expect(200)).body;
    const codes = res.items.map((b: { code: string }) => b.code);
    expect(codes).toContain(branch.code);
    expect(codes).not.toContain(closed.code);
    expect(Object.keys(res.items[0]).sort()).toEqual(['address', 'code', 'name']);
  });
});

describe('the opening schedule', () => {
  async function aClass(startsInDays: number, active = true) {
    const teacher = await createUser(h, { grants: [{ role: 'TEACHER', branchId: branch.id }] });
    const room = await post('/rooms', asAdmin, { branchId: branch.id, name: `P ${tag()}` }).expect(
      201,
    );
    const first = new Date(Date.now() + startsInDays * DAY);
    const name = `Lớp web ${tag()}`;
    const made = await post('/classes', asAdmin, {
      branchId: branch.id,
      courseId,
      code: `W-${tag()}`.toUpperCase(),
      name,
      capacity: 5,
      teacherId: teacher.id,
      assistantIds: [],
      startDate: first.toISOString().slice(0, 10),
      sessions: 1,
      rules: [
        { weekday: first.getUTCDay() || 7, start: '08:00', end: '09:00', roomId: room.body.id },
      ],
    }).expect(201);
    if (!active)
      await h.prisma.schoolClass.update({ where: { id: made.body.id }, data: { active: false } });
    return { id: made.body.id as string, name };
  }

  it('lists coming classes without teachers, students or exact seat counts', async () => {
    const soon = await aClass(20);
    const far = await aClass(200);
    const off = await aClass(30, false);
    const res = (await get(`/public/schedule?branchId=${branch.id}`).expect(200)).body;
    const names = res.items.map((i: { className: string }) => i.className);
    expect(names).toContain(soon.name);
    expect(names).not.toContain(far.name);
    expect(names).not.toContain(off.name);
    const row = res.items.find((i: { className: string }) => i.className === soon.name);
    expect(Object.keys(row).sort()).toEqual(
      [
        'branchAddress',
        'branchCode',
        'branchName',
        'className',
        'courseName',
        'hasSeats',
        'id',
        'startDate',
      ].sort(),
    );
    expect(row).toMatchObject({ branchName: 'Cơ sở web', hasSeats: true });
  });

  it('writes the class a family picked on their sign-up', async () => {
    const soon = await aClass(25);
    const { code } = await h.prisma.branch.findUniqueOrThrow({ where: { id: branch.id } });
    const phone = `09${String(Date.now()).slice(-8)}`;
    await call(h, 'post', '/public/leads')
      .send({
        branchCode: code,
        parentName: 'Phụ huynh đăng ký lớp',
        phone,
        classId: soon.id,
        consent: true,
      })
      .expect(202);
    const lead = await h.prisma.lead.findFirstOrThrow({
      where: { branchId: branch.id, parentName: 'Phụ huynh đăng ký lớp' },
    });
    expect(lead.note).toContain(soon.name);
    expect(lead.program).toBeTruthy();
  });
});
