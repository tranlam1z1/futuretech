import { randomUUID } from 'node:crypto';
import {
  call,
  createUser,
  type Harness,
  signIn,
  signInAs,
  startApp,
  type TestUser,
} from './support.js';

let h: Harness;
let asAcademic: string;
let asAdmin: string;
let teacher: TestUser;
let asTeacher: string;
let asOutsider: string; // a teacher assigned to nothing
let asAssistant: string;
let assistant: TestUser;

const code = () => `X-${randomUUID().slice(0, 8)}`.toUpperCase();
const get = (path: string, cookie: string) => call(h, 'get', path, cookie);
const post = (path: string, cookie: string, body: object = {}) =>
  call(h, 'post', path, cookie).send(body);
const put = (path: string, cookie: string, body: object) => call(h, 'put', path, cookie).send(body);

beforeAll(async () => {
  h = await startApp();
  const branch = await h.prisma.branch.create({ data: { code: code(), name: 'Giả lập' } });
  const staff = (role: 'ACADEMIC' | 'TEACHER' | 'TEACHING_ASSISTANT') =>
    createUser(h, { grants: [{ role, branchId: branch.id }] });
  const admin = await createUser(h, { grants: [{ role: 'ADMIN' }], mfa: true });
  asAdmin = await signInAs(h, admin);
  asAcademic = await signIn(h, (await staff('ACADEMIC')).email);
  teacher = await staff('TEACHER');
  asTeacher = await signIn(h, teacher.email);
  asOutsider = await signIn(h, (await staff('TEACHER')).email);
  assistant = await staff('TEACHING_ASSISTANT');
  asAssistant = await signIn(h, assistant.email);
});
afterAll(async () => {
  await h?.stop();
});
beforeEach(async () => {
  await h.clearRateLimits();
});

/** A course with one chapter and one lesson; teacher and assistant are assigned to it. */
async function newCourse() {
  const program = await post('/programs', asAcademic, {
    code: code(),
    name: 'Robotics giả lập',
    area: 'Robotics',
  }).expect(201);
  const course = await post('/courses', asAcademic, {
    programId: program.body.id,
    code: code(),
    name: 'Cấp 1',
    level: 1,
    ageMin: 6,
    ageMax: 9,
  }).expect(201);
  const courseId = course.body.id as string;
  await put(`/courses/${courseId}/teachers`, asAcademic, {
    userIds: [teacher.id, assistant.id],
  }).expect(200);
  const chapter = await post(`/courses/${courseId}/chapters`, asAcademic, {
    title: 'Chương 1',
  }).expect(201);
  const lesson = await post(`/chapters/${chapter.body.id}/lessons`, asTeacher, {
    title: 'Bài 1',
    tags: ['scratch'],
  }).expect(201);
  return { programId: program.body.id as string, courseId, lessonId: lesson.body.id as string };
}

const draftOf = async (lessonId: string, cookie = asTeacher) =>
  (await post(`/lessons/${lessonId}/versions`, cookie).expect(201)).body as {
    id: string;
    revision: number;
    number: number;
    content: string;
    items: unknown[];
  };
const save = (id: string, revision: number, extra: object = {}, cookie = asTeacher) =>
  put(`/versions/${id}`, cookie, {
    title: 'Bài 1',
    content: '<p>Nội dung</p>',
    items: [],
    revision,
    ...extra,
  });
async function publish(lessonId: string, extra: object = {}) {
  const draft = await draftOf(lessonId);
  await save(draft.id, draft.revision, extra).expect(200);
  await post(`/versions/${draft.id}/submit`, asTeacher).expect(200);
  await review(draft.id, 'publish', asAcademic).then((r) => expect(r.status).toBe(200));
  return draft.id;
}
const revisionOf = async (id: string) =>
  (await h.prisma.lessonVersion.findUniqueOrThrow({ where: { id } })).revision;
const review = async (id: string, action: 'publish' | 'reject', cookie: string, extra = {}) =>
  post(`/versions/${id}/${action}`, cookie, { revision: await revisionOf(id), ...extra });
const versionsOf = async (lessonId: string, cookie: string) =>
  (await get(`/lessons/${lessonId}`, cookie).expect(200)).body.versions as {
    id: string;
    number: number;
    status: string;
  }[];

describe('programme tree', () => {
  it('is built by academic staff with levels, ages and a prerequisite', async () => {
    const { programId, courseId } = await newCourse();
    const next = {
      programId,
      code: code(),
      name: 'Cấp 2',
      level: 2,
      ageMin: 8,
      ageMax: 11,
      prerequisiteId: courseId,
    };
    const second = await post('/courses', asAcademic, next).expect(201);
    expect(second.body.prerequisiteId).toBe(courseId);
    await post('/courses', asAcademic, { ...next, code: code(), ageMin: 12, ageMax: 6 }).expect(
      400,
    );
    // A loop would mean no course can ever be started.
    const loop = await call(h, 'patch', `/courses/${courseId}`, asAcademic).send({
      name: 'Cấp 1',
      level: 1,
      ageMin: 6,
      ageMax: 9,
      prerequisiteId: second.body.id,
      active: true,
      version: 1,
    });
    expect([loop.status, loop.body.code]).toEqual([400, 'PATHWAY_LOOP']);
    await post('/programs', asTeacher, { code: code(), name: 'x', area: 'x' }).expect(403);
    await post('/courses', asTeacher, next).expect(403);
  });

  it('shows a teacher only the courses assigned to them', async () => {
    const { courseId, lessonId } = await newCourse();
    const list = async (cookie: string) =>
      JSON.stringify((await get('/programs', cookie).expect(200)).body);
    expect(await list(asTeacher)).toContain(courseId);
    expect(await list(asOutsider)).not.toContain(courseId);
    await get(`/courses/${courseId}`, asTeacher).expect(200);
    await get(`/courses/${courseId}`, asOutsider).expect(404);
    await get(`/lessons/${lessonId}`, asOutsider).expect(404);
    await post(`/lessons/${lessonId}/versions`, asOutsider).expect(404);
    const found = await get('/lessons?tag=scratch&pageSize=100', asOutsider).expect(200);
    expect(found.body.total).toBe(0);

    await put(`/courses/${courseId}/teachers`, asAcademic, { userIds: [] }).expect(200);
    await get(`/courses/${courseId}`, asTeacher).expect(404);
  });

  it('only assigns people who teach', async () => {
    const { courseId } = await newCourse();
    const parent = await createUser(h, { grants: [{ role: 'PARENT' }] });
    await put(`/courses/${courseId}/teachers`, asAcademic, { userIds: [parent.id] }).expect(400);
  });

  it('can be renamed, reordered and retagged by academic staff only', async () => {
    const { courseId, lessonId } = await newCourse();
    const tree = (await get(`/courses/${courseId}`, asAcademic).expect(200)).body;
    const chapterId = tree.chapters[0].id;
    const rename = (path: string, cookie: string, body: object) =>
      call(h, 'patch', path, cookie).send(body);
    await rename(`/chapters/${chapterId}`, asAcademic, { title: 'Mới', position: 3 }).expect(204);
    await rename(`/lessons/${lessonId}`, asAcademic, {
      title: 'Bài mới',
      position: 2,
      tags: ['ai'],
    }).expect(204);
    await rename(`/chapters/${chapterId}`, asTeacher, { title: 'x', position: 1 }).expect(403);
    const after = (await get(`/courses/${courseId}`, asAcademic).expect(200)).body;
    expect(after.chapters[0]).toMatchObject({ title: 'Mới', position: 3 });
    expect(after.chapters[0].lessons[0]).toMatchObject({ title: 'Bài mới', tags: ['ai'] });
  });

  it('is searchable by title and tag', async () => {
    const { lessonId } = await newCourse();
    const res = await get('/lessons?tag=scratch&search=b%C3%A0i&pageSize=100', asTeacher);
    expect(res.body.items.map((l: { id: string }) => l.id)).toContain(lessonId);
  });
});

describe('lesson versions', () => {
  it('go draft, review, published; the author cannot approve', async () => {
    const { lessonId } = await newCourse();
    const draft = await draftOf(lessonId);
    expect(draft.number).toBe(1);
    await post(`/lessons/${lessonId}/versions`, asTeacher).expect(409);
    await save(draft.id, draft.revision).expect(200);
    await save(draft.id, draft.revision).expect(409); // stale
    expect((await review(draft.id, 'publish', asAcademic)).status).toBe(409); // not submitted
    await post(`/versions/${draft.id}/submit`, asTeacher).expect(200);
    await save(draft.id, 3).expect(409); // frozen while in review
    await post(`/versions/${draft.id}/publish`, asTeacher).expect(403);
    expect((await review(draft.id, 'reject', asAcademic, { note: 'Bổ sung ảnh' })).status).toBe(
      200,
    );
    await post(`/versions/${draft.id}/submit`, asTeacher).expect(200);
    expect((await review(draft.id, 'publish', asAcademic)).status).toBe(200);

    const own = await draftOf(lessonId, asAcademic);
    await post(`/versions/${own.id}/submit`, asAcademic).expect(200);
    const refused = await review(own.id, 'publish', asAcademic);
    expect(refused.status).toBe(403);
    expect(refused.body.code).toBe('OWN_VERSION');
    expect((await review(own.id, 'publish', asAdmin)).status).toBe(200);

    expect((await versionsOf(lessonId, asAcademic)).map((v) => [v.number, v.status])).toEqual([
      [2, 'PUBLISHED'],
      [1, 'ARCHIVED'],
    ]);
  });

  it('start from the published content and never change it', async () => {
    const { lessonId } = await newCourse();
    const first = await publish(lessonId, { content: '<p>Bản một</p>' });
    const next = await draftOf(lessonId);
    expect(next.content).toBe('<p>Bản một</p>');
    await save(next.id, next.revision, { content: '<p>Bản hai</p>' }).expect(200);
    await save(first, 1).expect(409);
    const old = await get(`/versions/${first}`, asAcademic).expect(200);
    expect(old.body.content).toBe('<p>Bản một</p>');
  });

  it('are cleaned of anything executable', async () => {
    const { lessonId } = await newCourse();
    const draft = await draftOf(lessonId);
    const res = await save(draft.id, draft.revision, {
      content: '<p onclick="x()">a</p><script>alert(1)</script>',
    }).expect(200);
    expect(res.body.content).toBe('<p>a</p>');
  });

  it('accept https links and YouTube, nothing else', async () => {
    const { lessonId } = await newCourse();
    const draft = await draftOf(lessonId);
    const item = (kind: string, url: string) => ({ items: [{ kind, title: 'x', url }] });
    for (const bad of [
      item('LINK', 'javascript:alert(1)'),
      item('LINK', 'http://example.test'),
      item('YOUTUBE', 'https://evil.example/watch?v=dQw4w9WgXcQ'),
    ]) {
      await save(draft.id, draft.revision, bad).expect(400);
    }
    const res = await save(
      draft.id,
      draft.revision,
      item('YOUTUBE', 'https://youtu.be/dQw4w9WgXcQ'),
    ).expect(200);
    expect(res.body.items[0]).toMatchObject({ kind: 'YOUTUBE', youtubeId: 'dQw4w9WgXcQ' });
  });

  it('hide drafts from those who did not write and do not review them', async () => {
    const { lessonId } = await newCourse();
    await publish(lessonId);
    const draft = await draftOf(lessonId, asAcademic);
    expect((await versionsOf(lessonId, asTeacher)).map((v) => v.number)).toEqual([1]);
    expect((await versionsOf(lessonId, asAssistant)).map((v) => v.number)).toEqual([1]);
    await get(`/versions/${draft.id}`, asTeacher).expect(404);
    await save(draft.id, draft.revision).expect(404);
    await post(`/lessons/${lessonId}/versions`, asAssistant).expect(403);
  });

  it('allow one winner when two drafts or two publications race', async () => {
    const { lessonId } = await newCourse();
    const drafts = await Promise.all([
      post(`/lessons/${lessonId}/versions`, asTeacher),
      post(`/lessons/${lessonId}/versions`, asAcademic),
    ]);
    expect(drafts.map((r) => r.status).sort()).toEqual([201, 409]);
    const { id } = drafts.find((r) => r.status === 201)!.body;
    const author = drafts[0]!.status === 201 ? asTeacher : asAcademic;
    await post(`/versions/${id}/submit`, author).expect(200);
    const results = await Promise.all([
      review(id, 'publish', asAdmin),
      review(id, 'publish', asAdmin),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });
});

describe('review hardening', () => {
  const PDF = Buffer.from('%PDF-1.7\nshared\n');
  async function fileIn(courseId: string, cookie: string) {
    const ticket = await post(`/courses/${courseId}/resources`, cookie, {
      fileName: 'a.pdf',
      mimeType: 'application/pdf',
      size: PDF.length,
    }).expect(201);
    await fetch(ticket.body.uploadUrl, {
      method: 'PUT',
      headers: { 'content-type': 'application/pdf' },
      body: new Uint8Array(PDF),
    });
    await post(`/resources/${ticket.body.id}/complete`, cookie).expect(200);
    return ticket.body.id as string;
  }

  it('publishes only what the reviewer was looking at', async () => {
    const { lessonId } = await newCourse();
    const draft = await draftOf(lessonId);
    await post(`/versions/${draft.id}/submit`, asTeacher).expect(200);
    const seen = await revisionOf(draft.id);
    await review(draft.id, 'reject', asAdmin, { note: 'x' });
    await save(draft.id, await revisionOf(draft.id), { content: '<p>Chưa ai xem</p>' });
    await post(`/versions/${draft.id}/submit`, asTeacher).expect(200);
    const res = await post(`/versions/${draft.id}/publish`, asAcademic, { revision: seen });
    expect([res.status, res.body.code]).toEqual([409, 'STALE_VERSION']);
  });

  it('lets academic staff discard an abandoned draft', async () => {
    const { courseId, lessonId } = await newCourse();
    const draft = await draftOf(lessonId);
    await put(`/courses/${courseId}/teachers`, asAcademic, { userIds: [] }).expect(200);
    await post(`/versions/${draft.id}/discard`, asOutsider).expect(404);
    await post(`/versions/${draft.id}/discard`, asAcademic).expect(204);
    await draftOf(lessonId, asAcademic);
    const published = await newCourse();
    const id = await publish(published.lessonId);
    await post(`/versions/${id}/discard`, asAcademic).expect(409);
  });

  it('does not let a director role widen where a teacher may write', async () => {
    const { courseId, lessonId } = await newCourse();
    const chapterId = (await get(`/courses/${courseId}`, asAcademic).expect(200)).body.chapters[0]
      .id;
    const branch = await h.prisma.branch.create({ data: { code: code(), name: 'B' } });
    const both = await createUser(h, {
      grants: [{ role: 'DIRECTOR' }, { role: 'TEACHER', branchId: branch.id }],
      mfa: true,
    });
    const cookie = await signInAs(h, both);
    await get(`/courses/${courseId}`, cookie).expect(200);
    await post(`/chapters/${chapterId}/lessons`, cookie, { title: 'x' }).expect(404);
    await post(`/lessons/${lessonId}/versions`, cookie).expect(404);
    await post(`/courses/${courseId}/resources`, cookie, {
      fileName: 'a.pdf',
      mimeType: 'application/pdf',
      size: 10,
    }).expect(404);
  });

  it('saves a long Vietnamese lesson', async () => {
    const { lessonId } = await newCourse();
    const draft = await draftOf(lessonId);
    const content = `<p>${'Lập trình rô-bốt '.repeat(8000)}</p>`;
    await save(draft.id, draft.revision, { content }).expect(200);
  });

  it('keeps a file a draft already carries, even after its source is archived', async () => {
    const { courseId, lessonId } = await newCourse();
    const fileId = await fileIn(courseId, asAcademic);
    const own = await draftOf(lessonId, asAcademic);
    const items = [{ kind: 'FILE', title: 'Slide', resourceId: fileId }];
    await save(own.id, own.revision, { items }, asAcademic).expect(200);
    await post(`/versions/${own.id}/submit`, asAcademic).expect(200);
    await review(own.id, 'publish', asAdmin);
    const next = await draftOf(lessonId);
    await post(`/versions/${own.id}/archive`, asAcademic).expect(200);
    await save(next.id, next.revision, { items }).expect(200);
  });
});
