import { z } from 'zod';

export const dependencyNames = ['database', 'redis', 'storage'] as const;
export type DependencyName = (typeof dependencyNames)[number];

/** `GET /api/v1/health/ready` success body. */
export const readinessSchema = z.object({
  status: z.literal('ok'),
  checks: z.object({ database: z.literal('up'), redis: z.literal('up'), storage: z.literal('up') }),
});
export type Readiness = z.infer<typeof readinessSchema>;

/** Error envelope of every API failure (architecture §7). */
export const apiErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  requestId: z.string(),
  details: z.array(z.unknown()),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

const password = z.string().min(1, 'Nhập mật khẩu').max(128, 'Tối đa 128 ký tự');

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Nhập email hoặc số điện thoại').max(254),
  password,
});
export type LoginInput = z.infer<typeof loginSchema>;

/** A 6-digit code from the authenticator app, or a recovery code. */
export const mfaCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^(\d{6}|[0-9a-fA-F]{5}(-?[0-9a-fA-F]{5}){3})$/, 'Mã gồm 6 chữ số hoặc mã khôi phục'),
});
export type MfaCodeInput = z.infer<typeof mfaCodeSchema>;

export const newPasswordSchema = z
  .string()
  .min(12, 'Mật khẩu cần ít nhất 12 ký tự')
  .max(128, 'Tối đa 128 ký tự');
export const changePasswordSchema = z.object({
  currentPassword: password,
  newPassword: newPasswordSchema,
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const stepSchema = z.enum(['MFA_VERIFY', 'PASSWORD_CHANGE', 'MFA_ENROLL']);
export const signInSchema = z.object({ nextStep: stepSchema.nullable() });
export const meSchema = signInSchema.extend({
  id: z.string(),
  name: z.string(),
  roles: z.array(z.object({ role: z.string(), branchId: z.string().nullable() })),
  permissions: z.array(z.string()),
});
export type Me = z.infer<typeof meSchema>;
export const mfaEnrollmentSchema = z.object({
  secret: z.string(),
  otpauthUrl: z.string(),
  qrDataUrl: z.string(),
});
export const recoveryCodesSchema = signInSchema.extend({ recoveryCodes: z.array(z.string()) });

// --- Accounts, branches, audit -------------------------------------------------

export const roleSchema = z.enum([
  'DIRECTOR',
  'BRANCH_MANAGER',
  'MARKETING',
  'ADMISSIONS',
  'CUSTOMER_CARE',
  'ACADEMIC',
  'ACCOUNTANT',
  'TEACHER',
  'TEACHING_ASSISTANT',
  'EDITOR',
  'PARENT',
  'STUDENT',
  'ADMIN',
]);
export type RoleName = z.infer<typeof roleSchema>;

export const grantSchema = z.object({ role: roleSchema, branchId: z.uuid().nullable() });
export type GrantInput = z.infer<typeof grantSchema>;

export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
});
export type PageQuery = z.infer<typeof pageQuerySchema>;

export const auditQuerySchema = pageQuerySchema.omit({ search: true }).extend({
  action: z.string().max(100).optional(),
  actorId: z.uuid().optional(),
  objectId: z.string().max(100).optional(),
});
export type AuditQuery = z.infer<typeof auditQuerySchema>;

const version = z.number().int().min(1);
const personName = z.string().trim().min(1, 'Nhập họ tên').max(100, 'Tối đa 100 ký tự');
/** Empty form fields mean "none". */
const contact = z
  .string()
  .trim()
  .max(254)
  .transform((value) => value || undefined)
  .optional();

export const createUserSchema = z.object({
  name: personName,
  email: contact,
  phone: contact,
  roles: z.array(grantSchema).max(50),
});
export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = z.object({
  name: personName,
  email: contact,
  phone: contact,
  version,
});
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const setRolesSchema = z.object({ roles: z.array(grantSchema).max(50), version });
export type SetRolesInput = z.infer<typeof setRolesSchema>;

const branchName = z.string().trim().min(1, 'Nhập tên cơ sở').max(100, 'Tối đa 100 ký tự');
const address = z.string().trim().max(200, 'Tối đa 200 ký tự').optional();

export const createBranchSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{2,20}$/, 'Mã gồm 2–20 chữ, số hoặc dấu gạch ngang'),
  name: branchName,
  address,
});
export type CreateBranchInput = z.infer<typeof createBranchSchema>;

export const updateBranchSchema = z.object({
  name: branchName,
  address,
  active: z.boolean(),
  version,
});
export type UpdateBranchInput = z.infer<typeof updateBranchSchema>;

const page = <T extends z.ZodType>(item: T) =>
  z.object({
    items: z.array(item),
    page: z.number(),
    pageSize: z.number(),
    total: z.number(),
  });

export const userSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  disabled: z.boolean(),
  mustChangePassword: z.boolean(),
  mfaEnabled: z.boolean(),
  version: z.number(),
  roles: z.array(z.object({ role: roleSchema, branchId: z.string().nullable() })),
});
export type UserView = z.infer<typeof userSchema>;
export const userPageSchema = page(userSchema);
export const temporaryPasswordSchema = z.object({ temporaryPassword: z.string() });
export const createdUserSchema = temporaryPasswordSchema.extend({ user: userSchema });

export const branchSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  address: z.string().nullable(),
  active: z.boolean(),
  version: z.number(),
});
export type BranchView = z.infer<typeof branchSchema>;
export const branchPageSchema = page(branchSchema);

export const auditEventSchema = z.object({
  id: z.string(),
  actorId: z.string().nullable(),
  actorName: z.string().nullable(),
  action: z.string(),
  objectType: z.string(),
  objectId: z.string().nullable(),
  requestId: z.string().nullable(),
  createdAt: z.string(),
});
export type AuditEventView = z.infer<typeof auditEventSchema>;
export const auditPageSchema = page(auditEventSchema);

// --- Students and guardians ----------------------------------------------------

const MAX_AGE_YEARS = 30;
const birthDate = z.iso.date('Ngày sinh không hợp lệ').refine((value) => {
  const age = (Date.now() - Date.parse(value)) / (365.25 * 24 * 60 * 60 * 1000);
  return age >= 0 && age <= MAX_AGE_YEARS;
}, 'Ngày sinh không hợp lệ');
const note = z.string().trim().max(500, 'Tối đa 500 ký tự').optional();

export const studentInputSchema = z.object({
  name: personName,
  birthDate,
  school: note,
  grade: z.string().trim().max(30, 'Tối đa 30 ký tự').optional(),
  interests: note,
  abilities: note,
  branchId: z.uuid('Chọn cơ sở'),
});
export type StudentInput = z.infer<typeof studentInputSchema>;
export const updateStudentSchema = studentInputSchema.extend({ active: z.boolean(), version });
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;

export const relationshipSchema = z.enum(['FATHER', 'MOTHER', 'OTHER']);
export type RelationshipName = z.infer<typeof relationshipSchema>;

const guardianContact = {
  name: personName,
  phone: z.string().trim().min(1, 'Nhập số điện thoại').max(20),
  email: contact,
};
export const addGuardianSchema = z.object({
  ...guardianContact,
  relationship: relationshipSchema,
  /** Confirms that a record already using this phone number is the same person. */
  useExisting: z.boolean().optional(),
});
export type AddGuardianInput = z.infer<typeof addGuardianSchema>;
export const updateGuardianSchema = z.object({ ...guardianContact, version });
export type UpdateGuardianInput = z.infer<typeof updateGuardianSchema>;

export const studentSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  birthDate: z.string(),
  school: z.string().nullable(),
  grade: z.string().nullable(),
  interests: z.string().nullable(),
  abilities: z.string().nullable(),
  branchId: z.string(),
  active: z.boolean(),
  version: z.number(),
});
export type StudentView = z.infer<typeof studentSchema>;
export const studentPageSchema = page(studentSchema);

export const studentDetailSchema = studentSchema.extend({
  guardians: z.array(
    z.object({
      linkId: z.string(),
      guardianId: z.string(),
      name: z.string(),
      phone: z.string(),
      email: z.string().nullable(),
      relationship: relationshipSchema,
      verified: z.boolean(),
      hasAccount: z.boolean(),
      version: z.number(),
    }),
  ),
});
export type StudentDetail = z.infer<typeof studentDetailSchema>;

export const issueAccountSchema = z.object({
  /** Confirms adding the parent role to the account that already uses this phone number. */
  attachExisting: z.boolean().optional(),
});
export type IssueAccountInput = z.infer<typeof issueAccountSchema>;

/** `null`: the parent role was added to an account that already has a password. */
export const issuedAccountSchema = z.object({ temporaryPassword: z.string().nullable() });

/** What a parent or the student sees: no internal notes. */
export const childSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  birthDate: z.string(),
  school: z.string().nullable(),
  grade: z.string().nullable(),
  branchName: z.string(),
});
export type ChildView = z.infer<typeof childSchema>;
export const childrenSchema = z.object({ items: z.array(childSchema) });

export const signInCodeSchema = z.object({
  code: z.string(),
  qrDataUrl: z.string(),
  expiresAt: z.string(),
});
export const studentSignInSchema = z.object({
  code: z.string().trim().min(1, 'Nhập mã').max(20),
});
export type StudentSignInInput = z.infer<typeof studentSignInSchema>;
