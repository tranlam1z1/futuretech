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
    .regex(/^(\d{6}|[0-9a-fA-F]{5}-?[0-9a-fA-F]{5})$/, 'Mã gồm 6 chữ số hoặc mã khôi phục'),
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
