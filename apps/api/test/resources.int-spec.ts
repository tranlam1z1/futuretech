import { randomUUID } from 'node:crypto';
import { presignDownload } from '../src/infra/storage.js';
import { call, createUser, env, type Harness, ORIGIN, signIn, startApp } from './support.js';

let h: Harness;
let asAcademic: string;
let asTeacher: string;
let asOutsider: string;
let teacherId: string;
let courseId: string;
let lessonId: string;

const PDF = Buffer.from('%PDF-1.7\nsynthetic lesson file\n');
const get = (path: string, cookie: string) => call(h, 'get', path, cookie);
const post = (path: string, cookie: string, body: object = {}) =>
  call(h, 'post', path, cookie).send(body);

beforeAll(async () => {
  h = await startApp();
  const branch = await h.prisma.branch.create({
    data: { code: `R-${randomUUID().slice(0, 8)}`, name: 'Giả lập' },
  });
  const staff = (role: 'ACADEMIC' | 'TEACHER') =>
    createUser(h, { grants: [{ role, branchId: branch.id }] });
  asAcademic = await signIn(h, (await staff('ACADEMIC')).email);
  const teacher = await staff('TEACHER');
  teacherId = teacher.id;
  asTeacher = await signIn(h, teacher.email);
  asOutsider = await signIn(h, (await staff('TEACHER')).email);

  const program = await post('/programs', asAcademic, {
    code: `R-${randomUUID().slice(0, 8)}`,
    name: 'P',
    area: 'Python',
  });
  const course = await post('/courses', asAcademic, {
    programId: program.body.id,
    code: `R-${randomUUID().slice(0, 8)}`,
    name: 'C',
    level: 1,
    ageMin: 8,
    ageMax: 12,
  });
  courseId = course.body.id;
  await call(h, 'put', `/courses/${courseId}/teachers`, asAcademic)
    .send({ userIds: [teacherId] })
    .expect(200);
  const chapter = await post(`/courses/${courseId}/chapters`, asAcademic, { title: 'Ch' });
  const lesson = await post(`/chapters/${chapter.body.id}/lessons`, asAcademic, { title: 'L' });
  lessonId = lesson.body.id;
});
afterAll(async () => {
  await h?.stop();
});
beforeEach(async () => {
  await h.clearRateLimits();
});

const request = (cookie: string, extra: object = {}) =>
  post(`/courses/${courseId}/resources`, cookie, {
    fileName: 'bài giảng.pdf',
    mimeType: 'application/pdf',
    size: PDF.length,
    ...extra,
  });
const putFile = (url: string, body: Buffer, type = 'application/pdf') =>
  fetch(url, { method: 'PUT', headers: { 'content-type': type }, body: new Uint8Array(body) });
async function upload(body = PDF, cookie = asTeacher) {
  const res = await request(cookie, { size: body.length }).expect(201);
  expect((await putFile(res.body.uploadUrl, body)).status).toBe(200);
  return res.body.id as string;
}
const complete = (id: string, cookie = asTeacher) => post(`/resources/${id}/complete`, cookie);

describe('private files', () => {
  it('are uploaded with a signed URL, verified, then downloaded with a short-lived one', async () => {
    const id = await upload();
    await get(`/resources/${id}/download`, asTeacher).expect(409); // not verified yet
    const done = await complete(id).expect(200);
    expect(done.body).toMatchObject({ id, status: 'READY', fileName: 'bài giảng.pdf' });

    const { url } = (await get(`/resources/${id}/download`, asTeacher).expect(200)).body;
    expect(new URL(url).searchParams.get('X-Amz-Expires')).toBe('300');
    const file = await fetch(url);
    expect(file.status).toBe(200);
    expect(Buffer.from(await file.arrayBuffer())).toEqual(PDF);
    expect(file.headers.get('content-disposition')).toContain("filename*=UTF-8''b%C3%A0i");
  });

  it('cannot be swapped with the upload URL after they were verified', async () => {
    const res = await request(asTeacher).expect(201);
    await putFile(res.body.uploadUrl, PDF);
    await complete(res.body.id).expect(200);
    await putFile(res.body.uploadUrl, Buffer.alloc(PDF.length, 'x'));
    const { url } = (await get(`/resources/${res.body.id}/download`, asTeacher).expect(200)).body;
    expect(Buffer.from(await (await fetch(url)).arrayBuffer())).toEqual(PDF);
  });

  it('cannot be read without a signature or after it expires', async () => {
    const id = await upload();
    await complete(id).expect(200);
    const { key } = await h.prisma.resource.findUniqueOrThrow({ where: { id } });
    expect((await fetch(`${env.S3_ENDPOINT}/${env.S3_BUCKET}/${key}`)).status).toBe(403);
    const past = new Date(Date.now() - 10 * 60_000);
    const stale = await presignDownload(env, { key, fileName: 'a.pdf' }, past);
    expect((await fetch(stale)).status).toBe(403);
  });

  it('are rejected when the content or size does not match the request', async () => {
    const fake = await upload(Buffer.from('<html><script>alert(1)</script></html>'));
    const refused = await complete(fake).expect(400);
    expect(refused.body.code).toBe('FILE_MISMATCH');
    expect(await h.prisma.resource.count({ where: { id: fake } })).toBe(0);

    const res = await request(asTeacher, { size: 10 }).expect(201);
    const put = await putFile(res.body.uploadUrl, PDF); // longer than announced
    if (put.ok) await complete(res.body.id).expect(400);
    await complete(res.body.id).expect((r) => expect(r.status).toBeGreaterThanOrEqual(400));

    await request(asTeacher, { mimeType: 'text/html' }).expect(400);
    await request(asTeacher, { size: 300 * 1024 * 1024 }).expect(400);
    await request(asTeacher, { fileName: '../../etc/passwd' }).expect(400);
  });

  it('follow the course assignment and publication state', async () => {
    const id = await upload();
    await complete(id, asOutsider).expect(404);
    await complete(id).expect(200);
    await request(asOutsider).expect(404);
    await get(`/resources/${id}/download`, asOutsider).expect(404);

    const draft = (await post(`/lessons/${lessonId}/versions`, asAcademic).expect(201)).body;
    await call(h, 'put', `/versions/${draft.id}`, asAcademic)
      .send({
        title: 'L',
        content: '',
        revision: draft.revision,
        items: [{ kind: 'FILE', title: 'Slide', resourceId: id }],
      })
      .expect(200);
  });

  it('of another author stay hidden until a version using them is published', async () => {
    const id = await upload(PDF, asAcademic);
    await complete(id, asAcademic).expect(200);
    await get(`/resources/${id}/download`, asTeacher).expect(404);
  });

  it('survive two completions of the same upload at once', async () => {
    const id = await upload();
    const results = await Promise.all([complete(id), complete(id)]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    const { url } = (await get(`/resources/${id}/download`, asTeacher).expect(200)).body;
    expect(Buffer.from(await (await fetch(url)).arrayBuffer())).toEqual(PDF);
  });

  it('limit unfinished uploads per account and forget old ones', async () => {
    await h.prisma.resource.deleteMany({ where: { ownerId: teacherId, status: 'PENDING' } });
    for (let i = 0; i < 10; i++) await request(asTeacher).expect(201);
    const res = await request(asTeacher).expect(409);
    expect(res.body.code).toBe('TOO_MANY_UPLOADS');
    await h.prisma.resource.updateMany({
      where: { ownerId: teacherId, status: 'PENDING' },
      data: { createdAt: new Date(Date.now() - 2 * 60 * 60_000) },
    });
    await request(asTeacher).expect(201);
    expect(
      await h.prisma.resource.count({ where: { ownerId: teacherId, status: 'PENDING' } }),
    ).toBe(1);
  });

  it('allow browser uploads from the web origin only', async () => {
    const res = await request(asTeacher).expect(201);
    const preflight = (origin: string) =>
      fetch(res.body.uploadUrl, {
        method: 'OPTIONS',
        headers: { origin, 'access-control-request-method': 'PUT' },
      });
    expect((await preflight(ORIGIN)).headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect((await preflight('https://evil.example')).status).toBe(403);
  });
});
