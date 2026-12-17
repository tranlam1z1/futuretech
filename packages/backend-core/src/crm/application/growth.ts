import { randomUUID } from 'node:crypto';
import type {
  CreateAttachmentInput,
  ReferralInput,
  WorkflowRuleInput,
} from '@futuretech/contracts';
import type { PrismaClient } from '@futuretech/database';
import type { Storage } from '../../curriculum/application/storage.js';
import { matchesSignature, uploadProblem } from '../../curriculum/domain/files.js';
import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { DomainError } from '../../identity/domain/errors.js';
import { enrolledStudentId } from './enrolled.js';
import { findLead, leadScope, mayIn } from './shared.js';

const notFound = () => new DomainError('not_found', 'NOT_FOUND', 'Không tìm thấy dữ liệu');
const invalid = (message: string) => new DomainError('validation', 'VALIDATION', message);

/** A transparent rule of thumb, not a model: each line says why it counts. */
export function scoreLead(
  lead: {
    consent: boolean;
    phone: string | null;
    email: string | null;
    childBirthDate: Date | null;
    program: string | null;
    source: string;
    stage: string;
  },
  trials: readonly { status: string }[],
) {
  const rules: [boolean, number, string][] = [
    [!!lead.phone, 15, 'Có số điện thoại'],
    [!!lead.email, 5, 'Có email'],
    [lead.consent, 10, 'Đồng ý được liên hệ'],
    [!!lead.childBirthDate, 10, 'Biết tuổi của con'],
    [!!lead.program, 10, 'Đã chọn chương trình'],
    [lead.source === 'REFERRAL', 15, 'Được giới thiệu'],
    [trials.some((t) => t.status === 'SCHEDULED'), 15, 'Đã đặt học thử'],
    [trials.some((t) => t.status === 'ATTENDED'), 30, 'Đã học thử'],
    [lead.stage === 'REGISTERED', 20, 'Đã đăng ký'],
  ];
  const hit = rules.filter(([yes]) => yes);
  const lost = lead.stage === 'LOST';
  const score = lost
    ? 0
    : Math.min(
        100,
        hit.reduce((sum, [, points]) => sum + points, 0),
      );
  return {
    score,
    level: score >= 60 ? ('HOT' as const) : score >= 35 ? ('WARM' as const) : ('COLD' as const),
    reasons: lost ? ['Lead đã mất'] : hit.map(([, points, why]) => `${why} (+${points})`),
  };
}

export async function getLeadExtras(ctx: IdentityContext, actor: Actor, id: string) {
  const lead = await findLead(ctx.prisma, actor, id, 'leads:read');
  const [trials, referral, attachments, studentId] = await Promise.all([
    ctx.prisma.leadTrial.findMany({ where: { leadId: id }, select: { status: true } }),
    ctx.prisma.referral.findUnique({ where: { leadId: id } }),
    ctx.prisma.leadAttachment.findMany({
      where: { leadId: id, ready: true },
      orderBy: { createdAt: 'desc' },
    }),
    enrolledStudentId(ctx.prisma, lead),
  ]);
  const referrer = referral
    ? await ctx.prisma.student.findUnique({
        where: { id: referral.studentId },
        select: { name: true },
      })
    : null;
  const history: { at: string; text: string }[] = [];
  if (studentId) {
    // Money and complaints appear only to someone who may see them elsewhere.
    if (mayIn(actor, 'finance:read', lead.branchId)) {
      const payments = await ctx.prisma.payment.findMany({
        where: { receivable: { contract: { studentId } } },
        orderBy: { receivedAt: 'desc' },
        take: 50,
      });
      history.push(
        ...payments.map((p) => ({
          at: p.receivedAt.toISOString(),
          text: `${p.kind === 'PAYMENT' ? 'Đóng học phí' : 'Hoàn phí'} ${p.amount.toLocaleString('vi-VN')} đ`,
        })),
      );
    }
    // Study timetable of the family's child, one line per class joined.
    if (mayIn(actor, 'students:read', lead.branchId)) {
      const enrollments = await ctx.prisma.enrollment.findMany({
        where: { studentId },
        include: { class: { select: { name: true, startDate: true } } },
        take: 50,
      });
      history.push(
        ...enrollments.map((e) => ({
          at: e.class.startDate.toISOString(),
          text: `Lịch học: lớp ${e.class.name}, khai giảng ${e.class.startDate
            .toISOString()
            .slice(0, 10)
            .split('-')
            .reverse()
            .join('/')}`,
        })),
      );
    }
    if (mayIn(actor, 'support:work', lead.branchId)) {
      const tickets = await ctx.prisma.ticket.findMany({ where: { studentId }, take: 50 });
      history.push(
        ...tickets.map((t) => ({ at: t.createdAt.toISOString(), text: `Phản hồi: ${t.subject}` })),
      );
    }
  }
  return {
    ...scoreLead(lead, trials),
    referral:
      referral && referrer
        ? {
            studentName: referrer.name,
            rewardNote: referral.rewardNote,
            rewardedAt: referral.rewardedAt?.toISOString() ?? null,
          }
        : null,
    attachments: attachments.map((a) => ({
      id: a.id,
      fileName: a.fileName,
      size: a.size,
      createdAt: a.createdAt.toISOString(),
    })),
    history: history.sort((a, b) => b.at.localeCompare(a.at)),
  };
}

export async function saveReferral(
  ctx: IdentityContext,
  actor: Actor,
  leadId: string,
  input: ReferralInput,
  meta: RequestMeta,
) {
  await findLead(ctx.prisma, actor, leadId, 'leads:work');
  const student = await ctx.prisma.student.findUnique({
    where: { number: input.studentNumber },
    select: { id: true },
  });
  if (!student) throw invalid('Không có học viên mang số này');
  const current = await ctx.prisma.referral.findUnique({ where: { leadId } });
  const values = {
    studentId: student.id,
    rewardNote: input.rewardNote,
    rewardedAt: input.rewarded ? (current?.rewardedAt ?? new Date()) : null,
  };
  await ctx.prisma.$transaction(async (tx) => {
    await tx.referral.upsert({ where: { leadId }, create: { leadId, ...values }, update: values });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'crm.referral_saved',
      objectType: 'lead',
      objectId: leadId,
    });
  });
  return getLeadExtras(ctx, actor, leadId);
}

export async function createAttachment(
  ctx: IdentityContext,
  storage: Storage,
  actor: Actor,
  leadId: string,
  input: CreateAttachmentInput,
) {
  await findLead(ctx.prisma, actor, leadId, 'leads:work');
  const problem = uploadProblem(input.mimeType, input.size);
  if (problem) throw invalid(problem);
  const key = `leads/${randomUUID()}`;
  const row = await ctx.prisma.leadAttachment.create({
    data: { ...input, key, leadId, uploadedBy: actor.userId },
  });
  return {
    id: row.id,
    uploadUrl: await storage.uploadUrl(`${key}.upload`, input.mimeType, input.size),
  };
}

async function attachmentOf(
  ctx: IdentityContext,
  actor: Actor,
  id: string,
  permission: 'leads:read' | 'leads:work',
) {
  const row = await ctx.prisma.leadAttachment.findUnique({ where: { id } });
  if (!row) throw notFound();
  await findLead(ctx.prisma, actor, row.leadId, permission);
  return row;
}

export async function completeAttachment(
  ctx: IdentityContext,
  storage: Storage,
  actor: Actor,
  id: string,
  meta: RequestMeta,
) {
  const row = await attachmentOf(ctx, actor, id, 'leads:work');
  if (row.ready) return;
  const copy = await storage.adopt(`${row.key}.upload`, row.key, row.mimeType);
  if (!copy) throw invalid('Chưa nhận được tệp');
  if (copy.size !== row.size || !matchesSignature(row.mimeType, copy.head)) {
    await storage.remove(row.key);
    throw invalid('Nội dung tệp không đúng loại đã khai');
  }
  await storage.remove(`${row.key}.upload`);
  await ctx.prisma.$transaction(async (tx) => {
    await tx.leadAttachment.update({ where: { id }, data: { ready: true } });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'crm.attachment_added',
      objectType: 'lead',
      objectId: row.leadId,
    });
  });
}

export async function attachmentLink(
  ctx: IdentityContext,
  storage: Storage,
  actor: Actor,
  id: string,
) {
  const row = await attachmentOf(ctx, actor, id, 'leads:read');
  if (!row.ready) throw notFound();
  return { url: await storage.downloadUrl(row) };
}

/** Open leads counted by the ways marketing wants to slice them. */
export async function leadSegments(ctx: IdentityContext, actor: Actor) {
  const leads = await ctx.prisma.lead.findMany({
    where: { AND: [leadScope(actor, 'leads:read'), { stage: { not: 'LOST' } }] },
    select: {
      childBirthDate: true,
      program: true,
      tags: true,
      branchId: true,
      studentId: true,
      branch: { select: { name: true } },
    },
    take: 20_000,
  });
  const counts = new Map<string, number>();
  const add = (dimension: string, value: string) => {
    const key = JSON.stringify([dimension, value]);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  };
  const year = new Date().getUTCFullYear();
  // Money is counted only for branches whose finances the reader may see.
  const paying = leads.flatMap((l) =>
    l.studentId && mayIn(actor, 'finance:read', l.branchId) ? [l.studentId] : [],
  );
  const payments = await ctx.prisma.payment.findMany({
    where: { receivable: { contract: { studentId: { in: paying } } } },
    select: {
      kind: true,
      amount: true,
      receivable: { select: { contract: { select: { studentId: true } } } },
    },
  });
  const paid = new Map<string, number>();
  for (const p of payments) {
    const id = p.receivable.contract.studentId;
    paid.set(id, (paid.get(id) ?? 0) + (p.kind === 'PAYMENT' ? p.amount : -p.amount));
  }
  for (const id of new Set(paying)) {
    const total = paid.get(id) ?? 0;
    add(
      'Giá trị đã đóng',
      total >= 20_000_000 ? 'Từ 20 triệu' : total >= 5_000_000 ? '5–20 triệu' : 'Dưới 5 triệu',
    );
  }
  for (const lead of leads) {
    const age = lead.childBirthDate ? year - lead.childBirthDate.getUTCFullYear() : null;
    add(
      'Độ tuổi',
      age === null
        ? 'Chưa rõ'
        : age <= 7
          ? '5–7'
          : age <= 10
            ? '8–10'
            : age <= 14
              ? '11–14'
              : '15+',
    );
    add('Chương trình', lead.program ?? 'Chưa chọn');
    add('Khu vực', lead.branch.name);
    for (const tag of lead.tags) add('Thẻ', tag);
  }
  return {
    items: [...counts]
      .map(([key, total]) => {
        const [dimension, value] = JSON.parse(key) as [string, string];
        return { dimension, value, leads: total };
      })
      .sort((a, b) => a.dimension.localeCompare(b.dimension) || b.leads - a.leads),
  };
}

export async function listWorkflowRules(ctx: IdentityContext, actor: Actor) {
  requireScope(actor, 'leads:assign');
  const rows = await ctx.prisma.workflowRule.findMany({ orderBy: { createdAt: 'asc' } });
  return {
    items: rows.map((r) => ({
      id: r.id,
      stage: r.stage as WorkflowRuleInput['stage'],
      afterDays: r.afterDays,
      taskTitle: r.taskTitle,
      active: r.active,
    })),
  };
}

/** Rules apply to every branch, so only someone who assigns leads everywhere may change them. */
export async function saveWorkflowRule(
  ctx: IdentityContext,
  actor: Actor,
  input: WorkflowRuleInput,
  meta: RequestMeta,
  id?: string,
) {
  if (requireScope(actor, 'leads:assign') !== 'all') {
    throw new DomainError('forbidden', 'FORBIDDEN', 'Chỉ quản trị toàn hệ thống đặt quy tắc');
  }
  await ctx.prisma.$transaction(async (tx) => {
    if (id && !(await tx.workflowRule.findUnique({ where: { id } }))) throw notFound();
    const row = id
      ? await tx.workflowRule.update({ where: { id }, data: input })
      : await tx.workflowRule.create({ data: input });
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: 'crm.workflow_saved',
      objectType: 'workflow_rule',
      objectId: row.id,
    });
  });
  return listWorkflowRules(ctx, actor);
}

/**
 * For the worker. A lead untouched in the rule's step for long enough gets the task once;
 * the run row is written in the same transaction, so two workers cannot both create it.
 */
export async function runWorkflows(prisma: PrismaClient, now = new Date()) {
  const rules = await prisma.workflowRule.findMany({ where: { active: true } });
  let created = 0;
  for (const rule of rules) {
    const done = await prisma.workflowRun.findMany({
      where: { ruleId: rule.id },
      select: { leadId: true },
    });
    const leads = await prisma.lead.findMany({
      where: {
        id: { notIn: done.map((d) => d.leadId) },
        stage: rule.stage,
        mergedIntoId: null,
        assigneeId: { not: null },
        updatedAt: { lt: new Date(now.getTime() - rule.afterDays * 24 * 3600_000) },
      },
      select: { id: true, branchId: true, assigneeId: true },
      take: 200,
    });
    for (const lead of leads) {
      await prisma
        .$transaction(async (tx) => {
          await tx.workflowRun.create({ data: { ruleId: rule.id, leadId: lead.id } });
          await tx.leadTask.create({
            data: {
              leadId: lead.id,
              branchId: lead.branchId,
              assigneeId: lead.assigneeId!,
              title: rule.taskTitle,
              dueAt: new Date(now.getTime() + 24 * 3600_000),
              createdBy: lead.assigneeId!,
            },
          });
          created += 1;
        })
        .catch((error: { code?: string }) => {
          if (error.code !== 'P2002') throw error;
        });
    }
  }
  return created;
}
