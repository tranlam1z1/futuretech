import { recordAudit } from '../../identity/application/audit.js';
import type { IdentityContext, RequestMeta } from '../../identity/application/context.js';
import type { Actor } from '../../identity/application/sessions.js';
import { requireScope } from '../../identity/application/users.js';
import { conflict, day, invalid, isUnique, notFound, reaches } from './access.js';

const stale = () => conflict('STALE_VERSION', 'Dữ liệu đã được người khác sửa. Vui lòng tải lại.');
const asDate = (iso: string) => new Date(`${iso}T00:00:00Z`);

export interface PlanInput {
  branchId: string | null;
  courseId: string;
  name: string;
  unit: 'COURSE' | 'SESSION';
  amount: number;
  validFrom: string;
  validTo: string | null;
  active: boolean;
}

const planView = (p: {
  id: string;
  branchId: string | null;
  courseId: string;
  name: string;
  unit: 'COURSE' | 'SESSION';
  amount: number;
  validFrom: Date;
  validTo: Date | null;
  active: boolean;
  version: number;
  course: { name: string };
}) => ({
  id: p.id,
  branchId: p.branchId,
  courseId: p.courseId,
  courseName: p.course.name,
  name: p.name,
  unit: p.unit,
  amount: p.amount,
  validFrom: day(p.validFrom),
  validTo: p.validTo ? day(p.validTo) : null,
  active: p.active,
  version: p.version,
});

/** A price for every branch needs an organisation-wide grant; a branch price, that branch. */
function checkBranch(actor: Actor, branchId: string | null) {
  const scope = requireScope(actor, 'finance:manage');
  if (branchId === null ? scope !== 'all' : !reaches(scope, branchId)) throw notFound();
}

export async function listFeePlans(
  ctx: IdentityContext,
  actor: Actor,
  filter: { courseId?: string },
) {
  const scope = requireScope(actor, 'finance:read');
  const rows = await ctx.prisma.feePlan.findMany({
    where: {
      courseId: filter.courseId,
      ...(scope === 'all' ? {} : { OR: [{ branchId: null }, { branchId: { in: scope } }] }),
    },
    include: { course: { select: { name: true } } },
    orderBy: [{ course: { name: 'asc' } }, { validFrom: 'desc' }],
    take: 500,
  });
  return { items: rows.map(planView) };
}

export async function saveFeePlan(
  ctx: IdentityContext,
  actor: Actor,
  id: string | null,
  input: PlanInput & { version?: number },
  meta: RequestMeta,
) {
  checkBranch(actor, input.branchId);
  if (input.validTo && input.validTo < input.validFrom) {
    throw invalid('INVALID_WINDOW', 'Ngày kết thúc phải sau ngày bắt đầu');
  }
  return ctx.prisma.$transaction(async (tx) => {
    const course = await tx.course.findUnique({ where: { id: input.courseId } });
    if (!course) throw invalid('INVALID_COURSE', 'Khóa học không tồn tại');
    const data = {
      branchId: input.branchId,
      courseId: input.courseId,
      name: input.name,
      unit: input.unit,
      amount: input.amount,
      validFrom: asDate(input.validFrom),
      validTo: input.validTo ? asDate(input.validTo) : null,
      active: input.active,
    };
    let planId = id;
    if (id) {
      const before = await tx.feePlan.findUnique({ where: { id } });
      if (!before) throw notFound();
      checkBranch(actor, before.branchId);
      // Past revenue is reported under the plan's course, so the course cannot move.
      if (before.courseId !== input.courseId) {
        throw conflict('PLAN_COURSE_FIXED', 'Không đổi được khóa của gói giá. Hãy tạo gói mới.');
      }
      const { count } = await tx.feePlan.updateMany({
        where: { id, version: input.version },
        data: { ...data, version: { increment: 1 } },
      });
      if (count === 0) throw stale();
    } else {
      planId = (await tx.feePlan.create({ data })).id;
    }
    await recordAudit(tx, meta, {
      actorId: actor.userId,
      action: id ? 'fee_plan.updated' : 'fee_plan.created',
      objectType: 'fee_plan',
      objectId: planId,
      branchId: input.branchId,
      data: { amount: input.amount, active: input.active },
    });
    const row = await tx.feePlan.findUniqueOrThrow({
      where: { id: planId! },
      include: { course: { select: { name: true } } },
    });
    return planView(row);
  });
}

export interface DiscountInput {
  code: string;
  name: string;
  kind: 'PROMO' | 'SIBLING' | 'EARLY' | 'OTHER';
  type: 'FIXED' | 'PERCENT';
  value: number;
  validFrom: string;
  validTo: string | null;
  active: boolean;
}

const discountView = (d: {
  id: string;
  code: string;
  name: string;
  kind: DiscountInput['kind'];
  type: DiscountInput['type'];
  value: number;
  validFrom: Date;
  validTo: Date | null;
  active: boolean;
  version: number;
}) => ({
  id: d.id,
  code: d.code,
  name: d.name,
  kind: d.kind,
  type: d.type,
  value: d.value,
  validFrom: day(d.validFrom),
  validTo: d.validTo ? day(d.validTo) : null,
  active: d.active,
  version: d.version,
});

export async function listDiscounts(ctx: IdentityContext, actor: Actor) {
  requireScope(actor, 'finance:read');
  const rows = await ctx.prisma.discount.findMany({ orderBy: { code: 'asc' }, take: 500 });
  return { items: rows.map(discountView) };
}

/** Discounts are shared by every branch, so only an organisation-wide grant changes them. */
export async function saveDiscount(
  ctx: IdentityContext,
  actor: Actor,
  id: string | null,
  input: DiscountInput & { version?: number },
  meta: RequestMeta,
) {
  if (requireScope(actor, 'finance:manage') !== 'all') throw notFound();
  if (input.type === 'PERCENT' && input.value > 100) {
    throw invalid('INVALID_VALUE', 'Phần trăm giảm tối đa 100');
  }
  if (input.validTo && input.validTo < input.validFrom) {
    throw invalid('INVALID_WINDOW', 'Ngày kết thúc phải sau ngày bắt đầu');
  }
  const data = {
    code: input.code.trim().toUpperCase(),
    name: input.name,
    kind: input.kind,
    type: input.type,
    value: input.value,
    validFrom: asDate(input.validFrom),
    validTo: input.validTo ? asDate(input.validTo) : null,
    active: input.active,
  };
  try {
    return await ctx.prisma.$transaction(async (tx) => {
      let discountId = id;
      if (id) {
        const { count } = await tx.discount.updateMany({
          where: { id, version: input.version },
          data: { ...data, version: { increment: 1 } },
        });
        if (count === 0) throw stale();
      } else {
        discountId = (await tx.discount.create({ data })).id;
      }
      await recordAudit(tx, meta, {
        actorId: actor.userId,
        action: id ? 'discount.updated' : 'discount.created',
        objectType: 'discount',
        objectId: discountId,
        data: { type: input.type, value: input.value, active: input.active },
      });
      return discountView(await tx.discount.findUniqueOrThrow({ where: { id: discountId! } }));
    });
  } catch (error) {
    if (isUnique(error)) throw conflict('DISCOUNT_EXISTS', 'Mã ưu đãi đã tồn tại');
    throw error;
  }
}

/** Courses a price can be set for, for accounts that cannot read the curriculum. */
export async function listPriceableCourses(ctx: IdentityContext, actor: Actor) {
  requireScope(actor, 'finance:read');
  const rows = await ctx.prisma.course.findMany({
    where: { active: true },
    select: { id: true, code: true, name: true },
    orderBy: { name: 'asc' },
    take: 500,
  });
  return { items: rows };
}
