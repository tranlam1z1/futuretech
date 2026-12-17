import { randomUUID } from 'node:crypto';
import { call, createUser, type Harness, signInAs, startApp } from './support.js';

let h: Harness;
let asAdmin: string;
const HOUR = 3_600_000;
const at = (offset: number) => new Date(Date.now() + offset).toISOString();

beforeAll(async () => {
  h = await startApp();
  asAdmin = await signInAs(h, await createUser(h, { grants: [{ role: 'ADMIN' }] }));
});
afterAll(async () => {
  await h?.stop();
});

const published = async (id: string) =>
  (
    (await call(h, 'get', '/public/competitions').expect(200)).body as {
      items: { id: string; results: { name: string; rank: number; score: number }[] }[];
    }
  ).items.find((c) => c.id === id);

it('runs a second round and publishes results without full names', async () => {
  const title = `Robotics ${randomUUID().slice(0, 8)}`;
  const body = {
    title,
    description: 'Thể lệ',
    startsAt: at(-HOUR),
    endsAt: at(HOUR),
    published: true,
  };
  const made = await call(h, 'post', '/competitions', asAdmin).send(body).expect(201);
  const { id } = (made.body as { items: { id: string; title: string }[] }).items.find(
    (c) => c.title === title,
  )!;
  const branch = await h.prisma.branch.create({
    data: { code: `T${randomUUID().slice(0, 8)}`.toUpperCase(), name: 'Cơ sở thi' },
  });
  const student = await h.prisma.student.create({
    data: { name: 'Nguyễn Văn An', birthDate: new Date('2015-01-01'), branchId: branch.id },
  });
  const entry = await h.prisma.competitionEntry.create({
    data: { competitionId: id, studentId: student.id, note: 'Bài' },
  });

  // Still running: neither published nor advanced.
  const publish = (endsAt: string) =>
    call(h, 'put', `/competitions/${id}`, asAdmin).send({ ...body, endsAt, resultsPublic: true });
  await publish(at(HOUR)).expect(400);
  await call(h, 'put', `/competition-entries/${entry.id}/score`, asAdmin)
    .send({ score: 80 })
    .expect(200);
  const advance = () =>
    call(h, 'post', `/competitions/${id}/advance`, asAdmin).send({
      entryIds: [entry.id],
      endsAt: at(2 * HOUR),
    });
  await advance().expect(400);
  await h.prisma.competition.update({ where: { id }, data: { endsAt: new Date(at(-1000)) } });
  await advance().expect(200);
  await expect(
    h.prisma.competitionEntry.findUniqueOrThrow({ where: { id: entry.id } }),
  ).resolves.toMatchObject({ round: 2, pastScores: [80], score: null });

  expect((await published(id))!.results).toEqual([]);
  await publish(at(-500)).expect(200);
  const shown = (await published(id))!;
  expect(shown.results).toEqual([{ rank: 1, name: 'Nguyễn V. A.', round: 2, score: null }]);
  expect(JSON.stringify(shown)).not.toContain('Nguyễn Văn An');
});
