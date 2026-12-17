import { toCsv } from '../../integrations/domain/csv.js';
import type { CreateLeadInput, PublicLeadInput, UpdateLeadInput } from '@futuretech/contracts';
import type { Prisma } from '@futuretech/database';
import { recordAudit } from '../../identity/application/audit.js';
import type { Db, IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { type Page, paging } from '../../identity/application/users.js';
import { normalizeIdentifier } from '../../identity/domain/identifier.js';
import { type Stage } from '../domain/pipeline.js';
import {
  addEvent,
  assignableIds,
  contactOf,
  conflict,
  day,
  findDuplicates,
  findLead,
  guarded,
  lockContact,
  lockContacts,
  leadCode,
  leadScope,
  mayIn,
  namesOf,
  nextAssignee,
  requireBranch,
  summary,
  type LeadRow,
} from './shared.js';
import { notifyUser } from '../../notifications/application/notify.js';
import { enrolledStudentId } from './enrolled.js';
import { holdTrialSlot } from './trial-slots.js';

type Utm = CreateLeadInput['utm'];
interface NewLead {
  branchId: string;
  parentName: string;
  phone?: string;
  email?: string;
  childName?: string;
  childBirthDate?: string;
  program?: string;
  note?: string;
  utm?: Utm;
}

const fresh = (input: NewLead, contact: { phone: string | null; email: string | null }) => ({
  branchId: input.branchId,
  parentName: input.parentName,
  ...contact,
  childName: input.childName ?? null,
  childBirthDate: input.childBirthDate ? new Date(`${input.childBirthDate}T00:00:00Z`) : null,
  program: input.program ?? null,
  note: input.note ?? null,
  utmSource: input.utm?.source ?? null,
  utmMedium: input.utm?.medium ?? null,
  utmCampaign: input.utm?.campaign ?? null,
  utmContent: input.utm?.content ?? null,
  utmTerm: input.utm?.term ?? null,
});

/** Creates a lead and gives it to the next officer. The caller holds the contact lock. */
async function insert(
  db: Db,
  input: NewLead,
  contact: { phone: string | null; email: string | null },
  source: LeadRow['source'],
  actorId: string | null,
  consent: boolean,
) {
  const assigneeId = await nextAssignee(db, input.branchId, { source, program: input.program });
  const row = await db.lead.create({
    data: {
      ...fresh(input, contact),
      source,
      consent,
      consentAt: consent ? new Date() : null,
      assigneeId,
      assignedAt: assigneeId ? new Date() : null,
      createdBy: actorId,
    },
  });
  await addEvent(db, row.id, 'CREATED', actorId, null, { source, assigneeId });
  if (assigneeId && assigneeId !== actorId) {
    await notifyUser(db, assigneeId, {
      title: 'Bạn được giao lead',
      body: `Lead #${row.number} · ${row.parentName}`,
      dedupeKey: `lead-new:${row.id}`,
    });
  }
  return row;
}

export async function createLead(
  ctx: IdentityContext,
  actor: Actor,
  input: CreateLeadInput,
  meta: RequestMeta,
) {
  const contact = contactOf(input);
  return ctx.prisma.$transaction(async (tx) => {
    await requireBranch(tx, actor, 'leads:work', input.branchId);
    await lockContact(tx, input.branchId, contact);
    const duplicates = await findDuplicates(tx, input.branchId, contact);
    if (duplicates.length > 0 && !input.allowDuplicate) {
      throw conflict(
        'DUPLICATE_LEAD',
        'Đã có hồ sơ cùng số điện thoại hoặc email',
        duplicates.map((d) => ({
          id: d.id,
          code: leadCode(d.number),
          parentName: d.parentName,
          stage: d.stage,
        })),
      );
    }
    const row = await insert(tx, input, contact, input.source, actor.userId, false);
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'lead.created',
      objectType: 'lead',
      objectId: row.id,
      branchId: row.branchId,
      data: { source: row.source },
    });
    return summary(row, await namesOf(tx, [row.assigneeId]));
  });
}

/** The website form. A known contact only adds a line to its timeline; nothing is revealed. */
export async function submitPublicLead(
  ctx: IdentityContext,
  input: PublicLeadInput,
  meta: RequestMeta,
): Promise<void> {
  if (input.website) return; // a person never fills the trap field
  const contact = contactOf(input);
  await ctx.prisma.$transaction(async (tx) => {
    const branch = await tx.branch.findFirst({
      where: { code: { equals: input.branchCode.trim(), mode: 'insensitive' }, active: true },
    });
    // An unknown code looks the same as a known one: a stranger learns nothing about branches.
    if (!branch) return;
    await lockContact(tx, branch.id, contact);
    if (input.trialSlotId) await holdTrialSlot(tx, input.trialSlotId, branch.id);
    // A class that has closed or moved since the page was loaded is dropped, not an error:
    // the sign-up itself must not be lost.
    const wanted = input.classId
      ? await tx.schoolClass.findFirst({
          where: { id: input.classId, branchId: branch.id, active: true },
          include: { course: { select: { name: true } } },
        })
      : null;
    const wantedLine = wanted
      ? `Đăng ký lớp: ${wanted.name} (${wanted.code}), khai giảng ${wanted.startDate
          .toISOString()
          .slice(0, 10)
          .split('-')
          .reverse()
          .join('/')}`
      : null;
    const [known] = await findDuplicates(tx, branch.id, contact);
    if (known) {
      // One line a day, and never the stranger's free text: the timeline cannot be cleaned up.
      const since = new Date(Date.now() - 24 * 3600_000);
      const recent = await tx.leadEvent.count({
        where: { leadId: known.id, kind: 'RESUBMITTED', createdAt: { gt: since } },
      });
      if (recent === 0) {
        await addEvent(tx, known.id, 'RESUBMITTED', null, null, {
          program: input.program ?? null,
          // A stranger may not move a known family's booking: staff read this and decide.
          trialSlotId: input.trialSlotId ?? null,
          class: wantedLine,
        });
      }
    } else {
      const lead = await insert(
        tx,
        {
          ...input,
          branchId: branch.id,
          program: input.program || wanted?.course.name,
          note: [wantedLine, input.note].filter(Boolean).join('\n') || undefined,
        },
        contact,
        'WEBSITE',
        null,
        true,
      );
      await tx.lead.update({
        where: { id: lead.id },
        data: {
          trialSlotId: input.trialSlotId ?? null,
          childSchool: input.childSchool ?? null,
          childGrade: input.childGrade ?? null,
        },
      });
    }
    await recordAudit(tx, meta, {
      action: 'lead.public_submitted',
      objectType: 'lead',
      branchId: branch.id,
      data: { repeated: !!known },
    });
  });
}

/** About 3,500 statements for 500 rows: far past the default 5 seconds. */
const IMPORT_TRANSACTION = { timeout: 120_000, maxWait: 10_000 };

export async function importLeads(
  ctx: IdentityContext,
  actor: Actor,
  branchId: string,
  rows: {
    line: number;
    parentName: string;
    phone: string;
    email: string;
    childName: string;
    childBirthDate: string;
    program: string;
    note: string;
  }[],
  meta: RequestMeta,
) {
  const problems: { line: number; message: string }[] = [];
  const parsed = rows.flatMap((row) => {
    try {
      return [{ row, contact: contactOf(row) }];
    } catch (error) {
      problems.push({
        line: row.line,
        message: error instanceof Error ? error.message : 'Dòng không hợp lệ',
      });
      return [];
    }
  });
  if (problems.length > 0) return { created: 0, duplicates: 0, problems };
  return ctx.prisma.$transaction(async (tx) => {
    await requireBranch(tx, actor, 'leads:work', branchId);
    await lockContacts(
      tx,
      branchId,
      parsed.map((p) => p.contact),
    );
    let created = 0;
    let duplicates = 0;
    for (const { row, contact } of parsed) {
      if ((await findDuplicates(tx, branchId, contact)).length > 0) {
        duplicates++;
        continue;
      }
      await insert(
        tx,
        {
          branchId,
          parentName: row.parentName,
          childName: row.childName || undefined,
          childBirthDate: row.childBirthDate || undefined,
          program: row.program || undefined,
          note: row.note || undefined,
        },
        contact,
        'IMPORT',
        actor.userId,
        false,
      );
      created++;
    }
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'lead.imported',
      objectType: 'lead',
      branchId,
      data: { created, duplicates },
    });
    return { created, duplicates, problems: [] };
  }, IMPORT_TRANSACTION);
}

export async function listLeads(
  ctx: IdentityContext,
  actor: Actor,
  query: Page & {
    search?: string;
    branchId?: string;
    stage?: Stage;
    source?: LeadRow['source'];
    assigneeId?: string;
    mine?: '1';
    tag?: string;
  },
) {
  const searched = query.search ? normalizeIdentifier(query.search) : null;
  const text = query.search
    ? searched
      ? [
          {
            OR: [
              { phone: 'phone' in searched ? searched.phone : undefined },
              { email: 'email' in searched ? searched.email : undefined },
            ],
          },
        ]
      : [
          {
            OR: [
              { parentName: { contains: query.search, mode: 'insensitive' as const } },
              { childName: { contains: query.search, mode: 'insensitive' as const } },
            ],
          },
        ]
    : [];
  const where: Prisma.LeadWhereInput = {
    AND: [
      leadScope(actor, 'leads:read'),
      ...(query.branchId ? [{ branchId: query.branchId }] : []),
      ...(query.stage ? [{ stage: query.stage }] : []),
      ...(query.source ? [{ source: query.source }] : []),
      ...(query.mine
        ? [{ assigneeId: actor.userId }]
        : query.assigneeId
          ? [{ assigneeId: query.assigneeId }]
          : []),
      ...(query.tag ? [{ tags: { has: query.tag } }] : []),
      ...text,
    ],
  };
  const [rows, total] = await ctx.prisma.$transaction([
    ctx.prisma.lead.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      ...paging(query),
    }),
    ctx.prisma.lead.count({ where }),
  ]);
  const names = await namesOf(
    ctx.prisma,
    rows.map((r) => r.assigneeId),
  );
  return {
    items: rows.map((r) => summary(r, names)),
    total,
    page: query.page,
    pageSize: query.pageSize,
  };
}

export async function listAssignees(ctx: IdentityContext, actor: Actor, branchId: string) {
  if (!mayIn(actor, 'leads:read', branchId)) return { items: [] };
  const ids = await assignableIds(ctx.prisma, branchId);
  const names = await namesOf(ctx.prisma, ids);
  return {
    items: ids
      .map((id) => ({ id, name: names.get(id) ?? '' }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

export async function getLead(ctx: IdentityContext, actor: Actor, id: string) {
  const lead = await findLead(ctx.prisma, actor, id, 'leads:read');
  const merged = await ctx.prisma.lead.findMany({
    where: { mergedIntoId: id },
    select: { id: true },
  });
  const ids = [id, ...merged.map((m) => m.id)];
  const [events, trials, tasks, duplicates] = await Promise.all([
    ctx.prisma.leadEvent.findMany({
      where: { leadId: { in: ids } },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      take: 200,
    }),
    ctx.prisma.leadTrial.findMany({
      where: { leadId: { in: ids } },
      include: { session: { include: { class: true } } },
      orderBy: { session: { startsAt: 'desc' } },
    }),
    ctx.prisma.leadTask.findMany({ where: { leadId: { in: ids } }, orderBy: { dueAt: 'asc' } }),
    findDuplicates(ctx.prisma, lead.branchId, { phone: lead.phone, email: lead.email }, lead.id),
  ]);
  const names = await namesOf(ctx.prisma, [
    lead.assigneeId,
    ...events.map((e) => e.actorId),
    ...tasks.map((t) => t.assigneeId),
  ]);
  return {
    ...summary(lead, names),
    childBirthDate: lead.childBirthDate ? day(lead.childBirthDate) : null,
    childSchool: lead.childSchool,
    childGrade: lead.childGrade,
    note: lead.note,
    utm: {
      source: lead.utmSource,
      medium: lead.utmMedium,
      campaign: lead.utmCampaign,
      content: lead.utmContent,
      term: lead.utmTerm,
    },
    consent: lead.consent,
    lostReason: lead.lostReason as never,
    lostNote: lead.lostNote,
    studentId: await enrolledStudentId(ctx.prisma, lead),
    mergedIntoId: lead.mergedIntoId,
    duplicates: duplicates.map((d) => ({
      id: d.id,
      code: leadCode(d.number),
      parentName: d.parentName,
      stage: d.stage,
    })),
    events: events.map((e) => ({
      id: e.id,
      kind: e.kind,
      body: e.body,
      data: e.data ?? null,
      actorName: e.actorId ? (names.get(e.actorId) ?? null) : null,
      createdAt: e.createdAt.toISOString(),
    })),
    trials: trials.map((t) => ({
      id: t.id,
      leadId: t.leadId,
      leadCode: leadCode(lead.number),
      parentName: lead.parentName,
      sessionId: t.sessionId,
      className: t.session.class.name,
      startsAt: t.session.startsAt.toISOString(),
      endsAt: t.session.endsAt.toISOString(),
      status: t.status,
      result: t.result,
      version: t.version,
    })),
    tasks: tasks.map((t) => ({
      id: t.id,
      leadId: t.leadId,
      leadCode: leadCode(lead.number),
      parentName: lead.parentName,
      assigneeId: t.assigneeId,
      assigneeName: names.get(t.assigneeId) ?? '',
      title: t.title,
      dueAt: t.dueAt.toISOString(),
      doneAt: t.doneAt?.toISOString() ?? null,
      version: t.version,
    })),
    canWork: mayIn(actor, 'leads:work', lead.branchId),
    canAssign: mayIn(actor, 'leads:assign', lead.branchId),
  };
}

export async function updateLead(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  input: UpdateLeadInput,
  meta: RequestMeta,
) {
  const contact = contactOf(input);
  await ctx.prisma.$transaction(async (tx) => {
    const lead = await findLead(tx, actor, id, 'leads:work');
    if (contact.phone !== lead.phone || contact.email !== lead.email) {
      await lockContact(tx, lead.branchId, contact);
      const known = await findDuplicates(tx, lead.branchId, contact, id);
      if (known.length > 0 && !input.allowDuplicate) {
        throw conflict(
          'DUPLICATE_LEAD',
          'Đã có hồ sơ cùng số điện thoại hoặc email',
          known.map((d) => ({
            id: d.id,
            code: leadCode(d.number),
            parentName: d.parentName,
            stage: d.stage,
          })),
        );
      }
    }
    await guarded(tx, id, input.version, {
      parentName: input.parentName,
      ...contact,
      childName: input.childName ?? null,
      childBirthDate: input.childBirthDate ? new Date(`${input.childBirthDate}T00:00:00Z`) : null,
      program: input.program ?? null,
      note: input.note ?? null,
    });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'lead.updated',
      objectType: 'lead',
      objectId: id,
      branchId: lead.branchId,
    });
  });
  return getLead(ctx, actor, id);
}

const EXPORT_LIMIT = 5000;

/** Leads of the actor's branches as CSV. Personal data leaves the system, so it is audited. */
export async function exportLeads(ctx: IdentityContext, actor: Actor, meta: RequestMeta) {
  const rows = await ctx.prisma.lead.findMany({
    where: { AND: [leadScope(actor, 'leads:assign'), { mergedIntoId: null }] },
    include: { branch: { select: { code: true } } },
    orderBy: { createdAt: 'desc' },
    take: EXPORT_LIMIT,
  });
  await recordAudit(ctx.prisma, meta, {
    actorId: actor.userId,
    action: 'crm.leads_exported',
    objectType: 'lead',
    objectId: 'export',
    data: { count: rows.length },
  });
  const header = ['Mã', 'Cơ sở', 'Phụ huynh', 'Điện thoại', 'Email', 'Con', 'Chương trình'];
  header.push('Nguồn', 'Chiến dịch', 'Nội dung quảng cáo', 'Bước', 'Đồng ý liên hệ', 'Ngày tạo');
  return toCsv([
    header,
    ...rows.map((l) => [
      String(l.number),
      l.branch.code,
      l.parentName,
      l.phone ?? '',
      l.email ?? '',
      l.childName ?? '',
      l.program ?? '',
      l.source,
      l.utmCampaign ?? '',
      l.utmContent ?? '',
      l.stage,
      l.consent ? 'Có' : 'Không',
      l.createdAt.toISOString().slice(0, 10),
    ]),
  ]);
}
