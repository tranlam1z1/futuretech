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

export const newPasswordSchema = z
  .string()
  .min(12, 'Mật khẩu cần ít nhất 12 ký tự')
  .max(128, 'Tối đa 128 ký tự');
export const changePasswordSchema = z.object({
  currentPassword: password,
  newPassword: newPasswordSchema,
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const stepSchema = z.enum(['PASSWORD_CHANGE']);
export const signInSchema = z.object({ nextStep: stepSchema.nullable() });
export const meSchema = signInSchema.extend({
  id: z.string(),
  name: z.string(),
  roles: z.array(z.object({ role: z.string(), branchId: z.string().nullable() })),
  permissions: z.array(z.string()),
});
export type Me = z.infer<typeof meSchema>;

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

// --- Curriculum -----------------------------------------------------------------

const title = z.string().trim().min(1, 'Nhập tiêu đề').max(150, 'Tối đa 150 ký tự');
const catalogCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9-]{2,20}$/, 'Mã gồm 2–20 chữ, số hoặc dấu gạch ngang');
const position = z.number().int().min(1).max(999);
const tags = z.array(z.string().trim().toLowerCase().min(1).max(30)).max(10);

export const programInputSchema = z.object({ code: catalogCode, name: title, area: title });
export const updateProgramSchema = z.object({
  name: title,
  area: title,
  active: z.boolean(),
  version,
});

const courseFields = {
  name: title,
  level: z.number().int().min(1).max(20),
  ageMin: z.number().int().min(3).max(25),
  ageMax: z.number().int().min(3).max(25),
  prerequisiteId: z.uuid().nullish(),
};
const ages = (v: { ageMin: number; ageMax: number }) => v.ageMin <= v.ageMax;
const agesMessage = { path: ['ageMax'], message: 'Tuổi đến phải không nhỏ hơn tuổi từ' };
export const courseInputSchema = z
  .object({ programId: z.uuid(), code: catalogCode, ...courseFields })
  .refine(ages, agesMessage);
export const updateCourseSchema = z
  .object({ ...courseFields, active: z.boolean(), version })
  .refine(ages, agesMessage);
export const courseTeachersSchema = z.object({ userIds: z.array(z.uuid()).max(100) });

export const copyCourseSchema = z.object({ code: catalogCode, name: courseFields.name });
export const copiedCourseSchema = z.object({ id: z.uuid() });
export const chapterInputSchema = z.object({ title });
export const updateChapterSchema = z.object({ title, position });
export const lessonInputSchema = z.object({ title, tags: tags.default([]) });
export const updateLessonSchema = z.object({ title, position, tags });

export const lessonQuerySchema = pageQuerySchema.extend({ tag: z.string().max(30).optional() });

export const itemKindSchema = z.enum(['FILE', 'LINK', 'YOUTUBE']);
export const lessonItemSchema = z.object({
  kind: itemKindSchema,
  title,
  url: z.string().max(2000).nullish(),
  resourceId: z.uuid().nullish(),
});
export const saveVersionSchema = z.object({
  title,
  content: z.string().max(200_000, 'Nội dung quá dài'),
  items: z.array(lessonItemSchema).max(50),
  /** Parts list of a build guide. Left out: unchanged. */
  parts: z.array(z.string().trim().min(1).max(200)).max(200).optional(),
  revision: version,
});
export const publishVersionSchema = z.object({ revision: version });
export const rejectVersionSchema = z.object({
  revision: version,
  note: z.string().trim().min(1).max(500),
});

export const resourceInputSchema = z.object({
  fileName: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .refine((v) => !/[\\/\p{Cc}]/u.test(v), 'Tên tệp không hợp lệ'),
  mimeType: z.string().max(100),
  size: z.number().int().positive(),
});

export const lessonStatusSchema = z.enum(['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED']);
export type LessonStatusName = z.infer<typeof lessonStatusSchema>;

export const courseSchema = z.object({
  id: z.string(),
  programId: z.string(),
  code: z.string(),
  name: z.string(),
  level: z.number(),
  ageMin: z.number(),
  ageMax: z.number(),
  prerequisiteId: z.string().nullable(),
  active: z.boolean(),
  version: z.number(),
});
export type CourseView = z.infer<typeof courseSchema>;
export const programSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  area: z.string(),
  active: z.boolean(),
  version: z.number(),
});
export const programTreeSchema = z.object({
  items: z.array(programSchema.extend({ courses: z.array(courseSchema) })),
});
export type ProgramTree = z.infer<typeof programTreeSchema>;

const person = z.object({ id: z.string(), name: z.string() });
export const teachersSchema = z.object({ items: z.array(person) });
export const courseDetailSchema = courseSchema.extend({
  programName: z.string(),
  teachers: z.array(person),
  chapters: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      position: z.number(),
      lessons: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          position: z.number(),
          tags: z.array(z.string()),
          published: z.boolean(),
          openStatus: lessonStatusSchema.nullable(),
        }),
      ),
    }),
  ),
});
export type CourseDetail = z.infer<typeof courseDetailSchema>;

export const lessonSummaryPageSchema = page(
  z.object({
    id: z.string(),
    title: z.string(),
    tags: z.array(z.string()),
    courseId: z.string(),
    courseName: z.string(),
  }),
);
export const lessonDetailSchema = z.object({
  id: z.string(),
  title: z.string(),
  tags: z.array(z.string()),
  courseId: z.string(),
  courseName: z.string(),
  versions: z.array(
    z.object({
      id: z.string(),
      number: z.number(),
      status: lessonStatusSchema,
      authorName: z.string(),
      reviewNote: z.string().nullable(),
    }),
  ),
});
export type LessonDetail = z.infer<typeof lessonDetailSchema>;

export const versionSchema = z.object({
  id: z.string(),
  lessonId: z.string(),
  number: z.number(),
  status: lessonStatusSchema,
  title: z.string(),
  content: z.string(),
  parts: z.array(z.string()).optional(),
  revision: z.number(),
  reviewNote: z.string().nullable(),
  items: z.array(
    z.object({
      kind: itemKindSchema,
      title: z.string(),
      url: z.string().nullable(),
      youtubeId: z.string().nullable(),
      resourceId: z.string().nullable(),
      fileName: z.string().nullable(),
      mimeType: z.string().nullable(),
    }),
  ),
  canEdit: z.boolean(),
  canReview: z.boolean(),
  canArchive: z.boolean(),
  canDiscard: z.boolean(),
});
export type VersionView = z.infer<typeof versionSchema>;

export const uploadTicketSchema = z.object({ id: z.string(), uploadUrl: z.string() });
export const downloadSchema = z.object({ url: z.string() });
export const resourceSchema = z.object({
  id: z.string(),
  fileName: z.string(),
  mimeType: z.string(),
  size: z.number(),
  status: z.enum(['PENDING', 'READY']),
});

// --- Academic: rooms, classes, sessions, enrolments, attendance --------------------

export const roomInputSchema = z.object({
  branchId: z.uuid(),
  name: title,
  capacity: z.number().int().min(1).max(500).nullish(),
});
export const updateRoomSchema = z.object({
  name: title,
  capacity: z.number().int().min(1).max(500).nullish(),
  active: z.boolean(),
  version,
});
export const roomSchema = z.object({
  id: z.string(),
  branchId: z.string(),
  name: z.string(),
  capacity: z.number().nullable(),
  active: z.boolean(),
  version: z.number(),
});
export const roomListSchema = z.object({ items: z.array(roomSchema) });

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Giờ dạng HH:MM');
export const ruleSchema = z.object({
  weekday: z.number().int().min(1).max(7),
  start: clock,
  end: clock,
  roomId: z.uuid(),
});
export type RuleInput = z.infer<typeof ruleSchema>;

export const classInputSchema = z.object({
  branchId: z.uuid(),
  courseId: z.uuid(),
  code: catalogCode,
  name: title,
  capacity: z.number().int().min(1, 'Sĩ số từ 1').max(60, 'Sĩ số tối đa 60'),
  teacherId: z.uuid(),
  assistantIds: z.array(z.uuid()).max(10).default([]),
  startDate: z.iso.date(),
  sessions: z.number().int().min(1).max(200, 'Tối đa 200 buổi'),
  rules: z.array(ruleSchema).min(1, 'Cần ít nhất một khung giờ').max(14),
});
export type ClassInput = z.infer<typeof classInputSchema>;
export const updateClassSchema = z.object({
  name: title,
  capacity: z.number().int().min(1).max(60),
  active: z.boolean(),
  version,
  /** https link on an approved host; `null` removes it, omitted leaves it. */
  meetingUrl: z.url().max(500).nullable().optional(),
});
export const classTeachersSchema = z.object({
  teacherId: z.uuid(),
  assistantIds: z.array(z.uuid()).max(10).default([]),
});

export const addSessionSchema = z.object({
  startsAt: z.iso.datetime({ offset: true }),
  endsAt: z.iso.datetime({ offset: true }),
  roomId: z.uuid(),
  teacherId: z.uuid(),
});

export const sessionStatusSchema = z.enum([
  'PLANNED',
  'CONFIRMED',
  'TEACHING',
  'COMPLETED',
  'CANCELLED',
]);
export const sessionItemSchema = z.object({
  id: z.string(),
  classId: z.string(),
  className: z.string(),
  classCode: z.string(),
  number: z.number(),
  startsAt: z.string(),
  endsAt: z.string(),
  roomId: z.string(),
  roomName: z.string(),
  teacherId: z.string(),
  teacherName: z.string(),
  status: sessionStatusSchema,
  version: z.number(),
  meetingUrl: z.string().nullable().optional(),
});
export type SessionItem = z.infer<typeof sessionItemSchema>;
export const sessionPageSchema = page(sessionItemSchema);
export const scheduleSchema = z.object({ items: z.array(sessionItemSchema) });

const instant = z.iso.datetime({ offset: true });
export const sessionQuerySchema = z.object({
  from: instant,
  to: instant,
  classId: z.uuid().optional(),
  roomId: z.uuid().optional(),
  teacherId: z.uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(500).default(100),
});
export type SessionQuery = z.infer<typeof sessionQuerySchema>;
export const scheduleQuerySchema = z.object({ from: instant, to: instant });

export const updateSessionSchema = z.object({
  startsAt: instant,
  endsAt: instant,
  roomId: z.uuid(),
  teacherId: z.uuid(),
  reason: z.string().trim().min(1, 'Nhập lý do').max(300),
  version,
});
export const reasonSchema = z.object({ reason: z.string().trim().min(1, 'Nhập lý do').max(300) });

export const attendanceStatusSchema = z.enum([
  'PRESENT',
  'LATE',
  'ABSENT_EXCUSED',
  'ABSENT_UNEXCUSED',
]);
export const attendanceInputSchema = z.object({
  records: z
    .array(
      z.object({
        studentId: z.uuid(),
        status: attendanceStatusSchema,
        reason: z.string().trim().max(300).optional(),
      }),
    )
    .max(100),
});
export type AttendanceInput = z.infer<typeof attendanceInputSchema>;
export const makeupSchema = z.object({ studentId: z.uuid(), missedSessionId: z.uuid() });
export const absenceListSchema = z.object({
  items: z.array(
    z.object({
      studentId: z.string(),
      studentName: z.string(),
      sessionId: z.string(),
      sessionNumber: z.number(),
      startsAt: z.string(),
      excused: z.boolean(),
      makeups: z.array(
        z.object({
          sessionId: z.string(),
          className: z.string(),
          startsAt: z.string(),
          status: z.enum(['PRESENT', 'LATE', 'ABSENT_EXCUSED', 'ABSENT_UNEXCUSED', 'EXPECTED']),
          cancelled: z.boolean(),
        }),
      ),
    }),
  ),
});
export type AbsenceList = z.infer<typeof absenceListSchema>;

export const rosterRowSchema = z.object({
  studentId: z.string(),
  name: z.string(),
  code: z.string(),
  enrollmentId: z.string(),
  kind: z.enum(['REGULAR', 'MAKEUP']),
  status: z.enum(['PRESENT', 'LATE', 'ABSENT_EXCUSED', 'ABSENT_UNEXCUSED', 'EXPECTED']).nullable(),
  history: z.array(
    z.object({
      from: z.string().nullable(),
      to: z.string(),
      reason: z.string().nullable(),
      at: z.string(),
      byName: z.string(),
    }),
  ),
});
export const sessionDetailSchema = sessionItemSchema.extend({
  cancelReason: z.string().nullable(),
  roster: z.array(rosterRowSchema),
  canRecord: z.boolean(),
  canManage: z.boolean(),
});
export type SessionDetail = z.infer<typeof sessionDetailSchema>;

export const enrollInputSchema = z.object({
  studentId: z.uuid(),
  overrideWarnings: z.boolean().optional(),
});
export const transferSchema = z.object({
  toClassId: z.uuid(),
  reason: z.string().trim().min(1).max(300),
});
export const enrollmentStatusSchema = z.enum([
  'PENDING',
  'ACTIVE',
  'HOLD',
  'TRANSFERRED',
  'COMPLETED',
  'DROPPED',
]);
export const enrollmentSchema = z.object({
  id: z.string(),
  studentId: z.string(),
  studentName: z.string(),
  studentCode: z.string(),
  classId: z.string(),
  status: enrollmentStatusSchema,
  overrides: z.array(z.string()),
  reason: z.string().nullable(),
});
export type EnrollmentView = z.infer<typeof enrollmentSchema>;
export const enrollmentHistorySchema = z.object({
  items: z.array(
    z.object({ action: z.string(), at: z.string(), actorName: z.string().nullable() }),
  ),
});

export const classSummarySchema = z.object({
  id: z.string(),
  courseId: z.string(),
  code: z.string(),
  name: z.string(),
  branchId: z.string(),
  courseName: z.string(),
  teacherName: z.string(),
  capacity: z.number(),
  seatsTaken: z.number(),
  active: z.boolean(),
});
export const classPageSchema = page(classSummarySchema);
export const classDetailSchema = classSummarySchema.extend({
  courseId: z.string(),
  version: z.number(),
  startDate: z.string(),
  teacher: person,
  assistants: z.array(person),
  sessions: z.array(sessionItemSchema.extend({ lessonTitle: z.string().nullable() })),
  enrollments: z.array(enrollmentSchema),
  meetingUrl: z.string().nullable().optional(),
  canManage: z.boolean(),
});
export type ClassDetail = z.infer<typeof classDetailSchema>;

export const classStaffSchema = z.object({
  items: z.array(
    z.object({ id: z.string(), name: z.string(), role: z.enum(['TEACHER', 'TEACHING_ASSISTANT']) }),
  ),
});

// --- Teaching -----------------------------------------------------------------------

export const attachLessonSchema = z.object({ lessonId: z.uuid().nullable() });
export const progressSchema = z.object({
  doneSlides: z.array(z.number().int().min(0).max(199)).max(200),
  totalSlides: z.number().int().min(0).max(200),
  note: z.string().max(2000, 'Ghi chú tối đa 2000 ký tự').nullish(),
});
export type ProgressInput = z.infer<typeof progressSchema>;

export const hostInputSchema = z.object({
  host: z.string().trim().min(1, 'Nhập tên miền').max(253),
  name: title,
  subdomains: z.boolean().default(false),
});
export const updateHostSchema = z.object({
  name: title,
  subdomains: z.boolean(),
  active: z.boolean(),
  version,
});
export const hostSchema = z.object({
  id: z.string(),
  host: z.string(),
  name: z.string(),
  subdomains: z.boolean(),
  active: z.boolean(),
  version: z.number(),
});
export type HostView = z.infer<typeof hostSchema>;
export const hostListSchema = z.object({ items: z.array(hostSchema) });

export const attachedSchema = z.object({
  sessionId: z.string(),
  lessonId: z.string().nullable(),
  lessonTitle: z.string().nullable(),
});
export const autoAttachSchema = z.object({ assigned: z.number(), skipped: z.number() });

const lessonItemView = z.object({
  kind: itemKindSchema,
  title: z.string(),
  url: z.string().nullable(),
  youtubeId: z.string().nullable(),
  resourceId: z.string().nullable(),
  fileName: z.string().nullable(),
  mimeType: z.string().nullable(),
  /** For a link: its host is approved. Videos and files do not need approval. */
  allowed: z.boolean(),
});
export const sessionLessonSchema = z.discriminatedUnion('assigned', [
  z.object({ assigned: z.literal(false) }),
  z.object({
    assigned: z.literal(true),
    lessonId: z.string(),
    lessonTitle: z.string(),
    pinned: z.boolean(),
    version: z
      .object({
        id: z.string(),
        number: z.number(),
        title: z.string(),
        content: z.string(),
        items: z.array(lessonItemView),
      })
      .nullable(),
    canTeach: z.boolean(),
    progress: z
      .object({
        doneSlides: z.array(z.number()),
        totalSlides: z.number(),
        note: z.string().nullable(),
      })
      .nullable(),
  }),
]);
export type SessionLesson = z.infer<typeof sessionLessonSchema>;
export type LessonItemView = z.infer<typeof lessonItemView>;

export const dashboardSchema = z.object({
  today: z.array(sessionItemSchema),
  pendingAttendance: z.array(sessionItemSchema),
  withoutLesson: z.array(sessionItemSchema),
  /** Started, past their end time and not yet marked finished. */
  unfinished: z.array(sessionItemSchema),
  toGrade: z.array(
    z.object({
      assignmentId: z.string(),
      title: z.string(),
      className: z.string(),
      waiting: z.number(),
    }),
  ),
  /** Active students absent twice or more in the last 30 days. */
  needSupport: z.array(
    z.object({
      studentId: z.string(),
      name: z.string(),
      classId: z.string(),
      className: z.string(),
      absences: z.number(),
    }),
  ),
  classes: z.array(
    z.object({
      id: z.string(),
      code: z.string(),
      name: z.string(),
      courseName: z.string(),
      seatsTaken: z.number(),
      capacity: z.number(),
    }),
  ),
});
export type Dashboard = z.infer<typeof dashboardSchema>;

// --- CRM: leads ----------------------------------------------------------------------

export const leadStageSchema = z.enum([
  'NEW',
  'CONTACTED',
  'TRIAL_BOOKED',
  'TRIALED',
  'REGISTERED',
  'ENROLLED',
  'LOST',
]);
export type LeadStageName = z.infer<typeof leadStageSchema>;
export const leadSourceSchema = z.enum([
  'WEBSITE',
  'MANUAL',
  'IMPORT',
  'HOTLINE',
  'FACEBOOK',
  'ZALO',
  'TIKTOK',
  'REFERRAL',
  'OTHER',
]);
export const lostReasonSchema = z.enum([
  'PRICE',
  'SCHEDULE',
  'DISTANCE',
  'NO_NEED',
  'CHOSE_OTHER',
  'NO_ANSWER',
  'OTHER',
]);
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Tối đa ${max} ký tự`)
    .transform((value) => value || undefined)
    .optional();
const phoneInput = z
  .string()
  .trim()
  .max(20, 'Tối đa 20 ký tự')
  .transform((value) => value || undefined)
  .optional();
const leadBirthDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày sinh dạng YYYY-MM-DD')
  .transform((value) => value)
  .optional()
  .or(z.literal('').transform(() => undefined));
const utmSchema = z
  .object({
    source: optional(100),
    medium: optional(100),
    campaign: optional(150),
    content: optional(150),
    term: optional(150),
  })
  .optional();
const tagSchema = z.string().trim().min(1).max(40);
const leadFields = {
  parentName: personName,
  phone: phoneInput,
  email: contact,
  childName: optional(100),
  childBirthDate: leadBirthDate,
  program: optional(150),
  note: optional(1000),
};

/** The public website form. `website` is a trap for bots: people never fill it. */
export const publicLeadSchema = z.object({
  captchaToken: z.string().max(4000).optional(),
  ...leadFields,
  branchCode: z.string().trim().min(1).max(40),
  consent: z.literal(true, { error: 'Cần đồng ý để chúng tôi liên hệ' }),
  utm: utmSchema,
  trialSlotId: z.uuid().optional(),
  /** The opening class the family wants to join. Staff confirm seats and fees. */
  classId: z.uuid().optional(),
  childSchool: optional(150),
  childGrade: optional(20),
  website: z.string().max(200).optional(),
});
export type PublicLeadInput = z.infer<typeof publicLeadSchema>;

export const createLeadSchema = z.object({
  ...leadFields,
  branchId: z.uuid(),
  source: leadSourceSchema.exclude(['WEBSITE', 'IMPORT']),
  utm: utmSchema,
  /** Creates a second record although the same phone or email is already known. */
  allowDuplicate: z.boolean().optional(),
});
export type CreateLeadInput = z.infer<typeof createLeadSchema>;

export const updateLeadSchema = z.object({
  ...leadFields,
  version,
  /** Keeps a phone or email that another lead of the branch already has. */
  allowDuplicate: z.boolean().optional(),
});
export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;

export const leadListQuerySchema = pageQuerySchema.extend({
  branchId: z.uuid().optional(),
  stage: leadStageSchema.optional(),
  source: leadSourceSchema.optional(),
  assigneeId: z.uuid().optional(),
  mine: z.enum(['1']).optional(),
  tag: z.string().trim().max(40).optional(),
});
export type LeadListQuery = z.infer<typeof leadListQuerySchema>;

export const moveLeadSchema = z.object({
  stage: leadStageSchema,
  lostReason: lostReasonSchema.optional(),
  lostNote: optional(300),
  version,
});
export const assignLeadSchema = z.object({ assigneeId: z.uuid().nullable(), version });
export const tagsSchema = z.object({ tags: z.array(tagSchema).max(10), version });
export const leadEventInputSchema = z.object({
  kind: z.enum(['NOTE', 'CALL', 'MESSAGE', 'EMAIL']),
  body: z.string().trim().min(1, 'Nhập nội dung').max(2000, 'Tối đa 2000 ký tự'),
});
export const mergeLeadSchema = z.object({ intoId: z.uuid() });
export const enrollLeadSchema = z.object({
  childName: personName.optional(),
  childBirthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày sinh dạng YYYY-MM-DD')
    .optional(),
  relationship: relationshipSchema,
  /** Confirms that a guardian record already using this phone is the same person. */
  useExisting: z.boolean().optional(),
  /** An existing profile picked by the officer instead of creating one. */
  studentId: z.uuid().optional(),
  /** Confirms a new profile although one with the same name and birth date exists. */
  createNew: z.boolean().optional(),
  version,
});
export const studentMatchQuerySchema = z.object({
  childName: z.string().max(100).optional(),
  childBirthDate: z.union([z.iso.date(), z.literal('')]).optional(),
});
export const studentMatchesSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      code: z.string(),
      name: z.string(),
      birthDate: z.string(),
      sameChild: z.boolean(),
    }),
  ),
});
export const leadAdmissionSchema = z.object({
  enrollments: z.array(
    z.object({ classId: z.string(), className: z.string(), status: z.string() }),
  ),
  /** `null` when the reader may not see money. */
  contracts: z
    .array(
      z.object({ id: z.string(), planName: z.string(), total: z.number(), status: z.string() }),
    )
    .nullable(),
});
export const importLeadsSchema = z.object({
  branchId: z.uuid(),
  csv: z.string().min(1).max(300_000, 'Tệp quá lớn'),
});

export const leadSummarySchema = z.object({
  id: z.string(),
  code: z.string(),
  branchId: z.string(),
  parentName: z.string(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  childName: z.string().nullable(),
  program: z.string().nullable(),
  source: leadSourceSchema,
  stage: leadStageSchema,
  assigneeId: z.string().nullable(),
  assigneeName: z.string().nullable(),
  tags: z.array(z.string()),
  version: z.number(),
  createdAt: z.string(),
});
export type LeadSummary = z.infer<typeof leadSummarySchema>;
export const leadPageSchema = page(leadSummarySchema);

export const leadEventSchema = z.object({
  id: z.string(),
  kind: z.string(),
  body: z.string().nullable(),
  data: z.unknown().nullable(),
  actorName: z.string().nullable(),
  createdAt: z.string(),
});
export const trialSchema = z.object({
  id: z.string(),
  leadId: z.string(),
  leadCode: z.string(),
  parentName: z.string(),
  sessionId: z.string(),
  className: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  status: z.enum(['SCHEDULED', 'ATTENDED', 'NO_SHOW', 'CANCELLED']),
  result: z.string().nullable(),
  version: z.number(),
});
export type TrialView = z.infer<typeof trialSchema>;
export const taskSchema = z.object({
  id: z.string(),
  leadId: z.string().nullable(),
  leadCode: z.string().nullable(),
  parentName: z.string().nullable(),
  assigneeId: z.string(),
  assigneeName: z.string(),
  title: z.string(),
  dueAt: z.string(),
  doneAt: z.string().nullable(),
  version: z.number(),
});
export type TaskView = z.infer<typeof taskSchema>;

export const leadDetailSchema = leadSummarySchema.extend({
  childBirthDate: z.string().nullable(),
  childSchool: z.string().nullable().optional(),
  childGrade: z.string().nullable().optional(),
  note: z.string().nullable(),
  utm: z.object({
    source: z.string().nullable(),
    medium: z.string().nullable(),
    campaign: z.string().nullable(),
    content: z.string().nullable(),
    term: z.string().nullable(),
  }),
  consent: z.boolean(),
  lostReason: lostReasonSchema.nullable(),
  lostNote: z.string().nullable(),
  studentId: z.string().nullable(),
  mergedIntoId: z.string().nullable(),
  /** Other open leads of the branch with the same phone or email. */
  duplicates: z.array(
    z.object({ id: z.string(), code: z.string(), parentName: z.string(), stage: leadStageSchema }),
  ),
  events: z.array(leadEventSchema),
  trials: z.array(trialSchema),
  tasks: z.array(taskSchema),
  canWork: z.boolean(),
  canAssign: z.boolean(),
});
export type LeadDetail = z.infer<typeof leadDetailSchema>;

export const bookTrialSchema = z.object({ sessionId: z.uuid() });
export const recordTrialSchema = z.object({
  status: z.enum(['ATTENDED', 'NO_SHOW', 'CANCELLED']),
  result: optional(1000),
  version,
});
export const trialListQuerySchema = z.object({
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
  branchId: z.uuid().optional(),
});
export const trialListSchema = z.object({ items: z.array(trialSchema) });

export const createTaskSchema = z.object({
  leadId: z.uuid().optional(),
  branchId: z.uuid().optional(),
  assigneeId: z.uuid(),
  title: z.string().trim().min(1, 'Nhập việc cần làm').max(200),
  dueAt: z.iso.datetime(),
});
export const taskDoneSchema = z.object({ done: z.boolean(), version });
export const taskQuerySchema = z.object({
  scope: z.enum(['mine', 'branch']).default('mine'),
  done: z.enum(['0', '1']).default('0'),
});
export const taskListSchema = z.object({ items: z.array(taskSchema) });
export const assigneesSchema = z.object({
  items: z.array(z.object({ id: z.string(), name: z.string() })),
});
export const importResultSchema = z.object({
  created: z.number(),
  duplicates: z.number(),
  problems: z.array(z.object({ line: z.number(), message: z.string() })),
});
export const publicLeadResultSchema = z.object({ ok: z.literal(true) });
export const trialSessionsSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      className: z.string(),
      courseName: z.string(),
      number: z.number(),
      startsAt: z.string(),
      endsAt: z.string(),
    }),
  ),
});

// --- Website and CMS -------------------------------------------------------------------

export const pageKindSchema = z.enum(['PAGE', 'POST', 'COURSE']);
const pageSlug = z
  .string()
  .trim()
  .min(1, 'Nhập đường dẫn')
  .max(80, 'Tối đa 80 ký tự')
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Chỉ chữ thường không dấu, số và dấu gạch ngang');
const pageContent = {
  title: z.string().trim().min(1, 'Nhập tiêu đề').max(150, 'Tối đa 150 ký tự'),
  summary: optional(300),
  body: z.string().max(100_000, 'Nội dung quá dài'),
  seoTitle: optional(70),
  seoDescription: optional(160),
};
export const createPageSchema = z
  .object({ kind: pageKindSchema, slug: pageSlug, courseId: z.uuid().optional(), ...pageContent })
  .refine((page) => (page.kind === 'COURSE') === !!page.courseId, {
    message: 'Trang khóa học cần chọn khóa; trang khác không gắn khóa',
    path: ['courseId'],
  });
export type CreatePageInput = z.infer<typeof createPageSchema>;
export const updatePageSchema = z.object({ ...pageContent, version });
export type UpdatePageInput = z.infer<typeof updatePageSchema>;
export const publishPageSchema = z.object({ version });
export const pageListQuerySchema = pageQuerySchema.extend({
  kind: pageKindSchema.optional(),
  status: z.enum(['DRAFT', 'PUBLISHED']).optional(),
});

export const pageViewSchema = z.object({
  id: z.string(),
  slug: z.string(),
  kind: pageKindSchema,
  courseId: z.string().nullable(),
  courseName: z.string().nullable(),
  title: z.string(),
  summary: z.string().nullable(),
  body: z.string(),
  seoTitle: z.string().nullable(),
  seoDescription: z.string().nullable(),
  status: z.enum(['DRAFT', 'PUBLISHED']),
  publishedAt: z.string().nullable(),
  /** The draft differs from what visitors see. */
  changed: z.boolean(),
  version: z.number(),
  updatedAt: z.string(),
});
export type PageView = z.infer<typeof pageViewSchema>;
export const pagePageSchema = page(pageViewSchema);

const internalPath = z
  .string()
  .trim()
  .max(120)
  .regex(/^\/(?!\/)[A-Za-z0-9\-._~/%?=&#]*$/, 'Đường dẫn nội bộ, bắt đầu bằng /');
const httpsUrl = z
  .string()
  .trim()
  .max(300)
  .regex(/^https:\/\/[^\s]+$/, 'Địa chỉ phải bắt đầu bằng https://');
const orNone = <T extends z.ZodType>(schema: T) =>
  z.union([schema, z.literal('').transform(() => undefined)]).optional();
export const siteSettingsSchema = z.object({
  brandName: z.string().trim().min(1, 'Nhập tên thương hiệu').max(60),
  tagline: optional(150),
  phone: optional(30),
  email: optional(120),
  address: optional(250),
  mapUrl: orNone(httpsUrl),
  social: z
    .object({
      facebook: orNone(httpsUrl),
      youtube: orNone(httpsUrl),
      zalo: orNone(httpsUrl),
      tiktok: orNone(httpsUrl),
      messenger: orNone(httpsUrl),
    })
    .default({}),
  menu: z.array(z.object({ label: z.string().trim().min(1).max(40), path: internalPath })).max(8),
  footerText: optional(500),
  tracking: z
    .object({
      ga4: orNone(
        z
          .string()
          .trim()
          .regex(/^G-[A-Z0-9]{4,12}$/, 'Mã GA4 dạng G-XXXXXXX'),
      ),
      gtm: orNone(
        z
          .string()
          .trim()
          .regex(/^GTM-[A-Z0-9]{4,10}$/, 'Mã GTM dạng GTM-XXXXXX'),
      ),
      metaPixel: orNone(
        z
          .string()
          .trim()
          .regex(/^\d{8,20}$/, 'Mã Pixel gồm 8–20 chữ số'),
      ),
      tiktokPixel: orNone(
        z
          .string()
          .trim()
          .regex(/^[A-Z0-9]{10,30}$/, 'Mã TikTok Pixel gồm 10–30 ký tự in hoa và số'),
      ),
      /** Search Console ownership token; rendered as a meta tag, not a script. */
      googleVerification: orNone(
        z
          .string()
          .trim()
          .regex(/^[A-Za-z0-9_-]{20,100}$/, 'Mã xác minh Search Console không hợp lệ'),
      ),
    })
    .default({}),
});
export type SiteSettings = z.infer<typeof siteSettingsSchema>;
/** Version 0 is "never saved": the first save starts from it. */
export const updateSiteSettingsSchema = z.object({
  settings: siteSettingsSchema,
  version: z.number().int().min(0),
});
export const siteSettingsViewSchema = z.object({
  settings: siteSettingsSchema,
  version: z.number(),
});

const publicCourse = z.object({
  name: z.string(),
  level: z.number(),
  ageMin: z.number(),
  ageMax: z.number(),
  programName: z.string(),
});
export const publicPageSchema = z.object({
  slug: z.string(),
  kind: pageKindSchema,
  title: z.string(),
  summary: z.string().nullable(),
  body: z.string(),
  seoTitle: z.string().nullable(),
  seoDescription: z.string().nullable(),
  publishedAt: z.string(),
  category: z.string().nullish(),
  tags: z.array(z.string()).nullish(),
  course: publicCourse.nullable(),
});
export type PublicPage = z.infer<typeof publicPageSchema>;
export const publicPageListQuerySchema = z.object({
  kind: z.enum(['POST', 'COURSE']),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
  category: z.string().max(60).optional(),
  tag: z.string().max(30).optional(),
  lang: z.enum(['vi', 'en']).default('vi'),
});
export const publicPageQuerySchema = publicPageListQuerySchema.pick({ lang: true });
export const publicPageListSchema = z.object({
  items: z.array(publicPageSchema.omit({ body: true })),
  page: z.number(),
  pageSize: z.number(),
  total: z.number(),
});
export const publicSitemapSchema = z.object({
  items: z.array(z.object({ slug: z.string(), kind: pageKindSchema, publishedAt: z.string() })),
});
export const cmsCoursesSchema = z.object({
  items: z.array(
    z.object({ id: z.string(), name: z.string(), programName: z.string(), hasPage: z.boolean() }),
  ),
});
export const publicBranchesSchema = z.object({
  items: z.array(z.object({ code: z.string(), name: z.string(), address: z.string().nullable() })),
});
export const publicScheduleQuerySchema = z.object({ branchId: z.uuid().optional() });
export const publicScheduleSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      className: z.string(),
      courseName: z.string(),
      branchCode: z.string(),
      branchName: z.string(),
      branchAddress: z.string().nullable(),
      startDate: z.string(),
      hasSeats: z.boolean(),
    }),
  ),
});

// --- Assessment (F09) -----------------------------------------------------------------

export const questionKindSchema = z.enum([
  'SINGLE',
  'TRUE_FALSE',
  'FILL_BLANK',
  'ORDERING',
  'ESSAY',
  'CODE',
]);
const questionFields = {
  kind: questionKindSchema,
  prompt: z.string().trim().min(1, 'Nhập câu hỏi').max(2000, 'Tối đa 2000 ký tự'),
  options: z
    .array(z.string().trim().min(1, 'Lựa chọn không được trống').max(300))
    .max(8)
    .default([]),
  /** SINGLE: index, TRUE_FALSE: boolean, FILL_BLANK: accepted answers, ESSAY: null. */
  answer: z.union([z.number().int(), z.boolean(), z.array(z.string().max(200)).max(10)]).nullish(),
  points: z.number().int().min(1, 'Tối thiểu 1 điểm').max(100),
};
export const questionInputSchema = z.object(questionFields);
export const updateQuestionSchema = z.object({
  ...questionFields,
  active: z.boolean(),
  version,
});
export const questionSchema = z.object({
  id: z.string(),
  courseId: z.string(),
  kind: questionKindSchema,
  prompt: z.string(),
  options: z.array(z.string()),
  answer: z.unknown(),
  points: z.number(),
  active: z.boolean(),
  version: z.number(),
});
export type Question = z.infer<typeof questionSchema>;
export const questionListSchema = z.object({ items: z.array(questionSchema) });

const rubricSchema = z
  .array(
    z.object({
      name: z.string().trim().min(1, 'Nhập tên tiêu chí').max(80),
      max: z.number().int().min(1).max(100),
    }),
  )
  .min(1)
  .max(10);
const assignmentFields = {
  kind: z.enum(['QUIZ', 'PROJECT']),
  chapterId: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  sessionId: z
    .uuid()
    .nullish()
    .transform((v) => v ?? null),
  title,
  instructions: z
    .string()
    .trim()
    .max(5000)
    .nullish()
    .transform((v) => v || null),
  dueAt: instant.nullish().transform((v) => v ?? null),
  timeLimitMin: z
    .number()
    .int()
    .min(1)
    .max(300)
    .nullish()
    .transform((v) => v ?? null),
  maxAttempts: z.number().int().min(1).max(10).default(1),
  shuffle: z.boolean().default(false),
  questionIds: z.array(z.uuid()).max(100).default([]),
  rubric: rubricSchema.nullish().transform((v) => v ?? null),
};
export const assignmentInputSchema = z.object(assignmentFields);
export const updateAssignmentSchema = z.object({ ...assignmentFields, version });

export const assignmentSchema = z.object({
  id: z.string(),
  classId: z.string(),
  kind: z.enum(['QUIZ', 'PROJECT']),
  chapterId: z.string().nullable(),
  sessionId: z.string().nullable().optional(),
  title: z.string(),
  instructions: z.string().nullable(),
  dueAt: z.string().nullable(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED']),
  timeLimitMin: z.number().nullable(),
  maxAttempts: z.number(),
  shuffle: z.boolean(),
  questionIds: z.array(z.string()),
  questions: z.array(
    z.object({
      id: z.string(),
      kind: questionKindSchema,
      prompt: z.string(),
      options: z.array(z.string()),
      answer: z.unknown(),
      points: z.number(),
    }),
  ),
  rubric: z.array(z.object({ name: z.string(), max: z.number() })).nullable(),
  maxScore: z.number(),
  version: z.number(),
  submitted: z.number(),
  graded: z.number(),
});
export type Assignment = z.infer<typeof assignmentSchema>;
export const assignmentDetailSchema = assignmentSchema.extend({
  className: z.string(),
  classCode: z.string(),
  courseId: z.string(),
});
export const assignmentListSchema = z.object({ items: z.array(assignmentSchema) });

export const submissionSchema = z.object({
  id: z.string(),
  studentId: z.string(),
  studentName: z.string(),
  attempt: z.number(),
  status: z.enum(['IN_PROGRESS', 'SUBMITTED', 'GRADED']),
  late: z.boolean(),
  submittedAt: z.string().nullable(),
  answers: z.record(z.string(), z.unknown()),
  text: z.string().nullable(),
  link: z.string().nullable(),
  autoScore: z.number().nullable(),
  manualScores: z.record(z.string(), z.number()),
  score: z.number().nullable(),
  comment: z.string().nullable(),
  published: z.boolean(),
  version: z.number(),
});
export type SubmissionRow = z.infer<typeof submissionSchema>;
export const submissionListSchema = z.object({ items: z.array(submissionSchema) });

export const gradeSchema = z.object({
  manualScores: z.record(z.string(), z.number().int().min(0).max(100)).default({}),
  comment: z
    .string()
    .trim()
    .max(2000, 'Tối đa 2000 ký tự')
    .nullish()
    .transform((v) => v || null),
  version,
});
export const publishedCountSchema = z.object({ published: z.number() });

export const gradebookSchema = z.object({
  assignments: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      kind: z.enum(['QUIZ', 'PROJECT']),
      status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED']),
      maxScore: z.number(),
    }),
  ),
  rows: z.array(
    z.object({
      enrollmentId: z.string(),
      studentId: z.string(),
      studentName: z.string(),
      cells: z.array(
        z.object({
          assignmentId: z.string(),
          score: z.number().nullable(),
          published: z.boolean(),
        }),
      ),
      averagePercent: z.number().nullable(),
      /** Published scores grouped by the chapter of their assignment. */
      chapters: z.array(z.object({ title: z.string(), percent: z.number().nullable() })),
      sessions: z
        .array(z.object({ number: z.number(), percent: z.number().nullable() }))
        .optional(),
    }),
  ),
});
export const chapterOptionsSchema = z.object({
  items: z.array(z.object({ id: z.string(), title: z.string() })),
});

// Student side: the answer key never appears here.
const attemptSchema = z.object({
  id: z.string(),
  attempt: z.number(),
  status: z.enum(['IN_PROGRESS', 'SUBMITTED', 'GRADED']),
  late: z.boolean(),
  startedAt: z.string().nullable(),
  submittedAt: z.string().nullable(),
  text: z.string().nullable(),
  link: z.string().nullable(),
  answers: z.record(z.string(), z.unknown()),
  graded: z.boolean(),
  score: z.number().nullable(),
  comment: z.string().nullable(),
});
export const ownAssignmentListSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      className: z.string(),
      kind: z.enum(['QUIZ', 'PROJECT']),
      title: z.string(),
      status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED']),
      dueAt: z.string().nullable(),
      maxScore: z.number(),
      attemptsUsed: z.number(),
      maxAttempts: z.number(),
      inProgress: z.boolean(),
      submitted: z.boolean(),
      bestScore: z.number().nullable(),
    }),
  ),
});
export const ownAssignmentSchema = z.object({
  id: z.string(),
  kind: z.enum(['QUIZ', 'PROJECT']),
  title: z.string(),
  instructions: z.string().nullable(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED']),
  dueAt: z.string().nullable(),
  timeLimitMin: z.number().nullable(),
  maxAttempts: z.number(),
  maxScore: z.number(),
  rubric: z.array(z.object({ name: z.string(), max: z.number() })),
  questions: z.array(
    z.object({
      id: z.string(),
      kind: questionKindSchema,
      prompt: z.string(),
      options: z.array(z.string()),
      points: z.number(),
    }),
  ),
  attempts: z.array(attemptSchema),
});
export type OwnAssignment = z.infer<typeof ownAssignmentSchema>;

export const submitWorkSchema = z.object({
  answers: z
    .record(
      z.string(),
      z.union([z.number(), z.boolean(), z.string().max(5000), z.array(z.string().max(300)).max(8)]),
    )
    .optional(),
  text: z.string().trim().max(5000, 'Tối đa 5000 ký tự').nullish(),
  link: z.string().trim().max(500).nullish(),
});

export const gradeListSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      className: z.string(),
      title: z.string(),
      kind: z.enum(['QUIZ', 'PROJECT']),
      attempt: z.number(),
      score: z.number(),
      maxScore: z.number(),
      comment: z.string().nullable(),
      publishedAt: z.string(),
    }),
  ),
});

const certificateRef = z.object({
  id: z.string(),
  code: z.string(),
  issuedAt: z.string(),
  revoked: z.boolean(),
  revokeReason: z.string().nullable(),
});
export const certificateRuleSchema = z.object({
  minAttendance: z.number().int().min(0).max(100).default(80),
  minAverage: z.number().int().min(0).max(100).default(50),
});
export const classCertificatesSchema = z.object({
  rule: z.object({ minAttendance: z.number(), minAverage: z.number() }),
  items: z.array(
    z.object({
      enrollmentId: z.string(),
      studentName: z.string(),
      attendanceRate: z.number(),
      averageScore: z.number(),
      graded: z.number(),
      finalScore: z.number(),
      problems: z.array(z.string()),
      certificate: certificateRef.nullable(),
    }),
  ),
});
export const certificateSchema = certificateRef;
export const revokeCertificateSchema = z.object({
  reason: z.string().trim().min(1, 'Nhập lý do thu hồi').max(500),
});
export const ownCertificatesSchema = z.object({
  items: z.array(
    certificateRef.extend({
      className: z.string(),
      courseName: z.string(),
      attendanceRate: z.number(),
      averageScore: z.number(),
    }),
  ),
});

// --- Notifications and parent portal (F10) --------------------------------------------

export const notificationKindSchema = z.enum([
  'GRADES_PUBLISHED',
  'CERTIFICATE_ISSUED',
  'REPORT_PUBLISHED',
  'ANNOUNCEMENT',
  'REMINDER',
]);
export const notificationListSchema = z.object({
  unread: z.number(),
  items: z.array(
    z.object({
      id: z.string(),
      kind: notificationKindSchema,
      title: z.string(),
      body: z.string(),
      childName: z.string().nullable(),
      read: z.boolean(),
      createdAt: z.string(),
    }),
  ),
});
export const markReadSchema = z.object({
  ids: z.union([z.literal('all'), z.array(z.uuid()).min(1).max(100)]),
});
export const updatedCountSchema = z.object({ updated: z.number() });

export const announcementInputSchema = z.object({
  title: z.string().trim().min(1, 'Nhập tiêu đề').max(150, 'Tối đa 150 ký tự'),
  body: z.string().trim().min(1, 'Nhập nội dung').max(2000, 'Tối đa 2000 ký tự'),
});
export const announcementResultSchema = z.object({ id: z.string(), recipients: z.number() });
export const announcementListSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      body: z.string(),
      recipients: z.number(),
      createdAt: z.string(),
    }),
  ),
});

export const reportInputSchema = z.object({
  summary: z.string().trim().min(1, 'Nhập nội dung buổi học').max(2000, 'Tối đa 2000 ký tự'),
  comments: z
    .array(
      z.object({
        studentId: z.uuid(),
        comment: z
          .string()
          .trim()
          .max(1000, 'Tối đa 1000 ký tự')
          .nullish()
          .transform((v) => v || null),
      }),
    )
    .max(200)
    .default([]),
});
export const reportResultSchema = z.object({ students: z.number(), notified: z.number() });
export const sessionReportsSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      studentId: z.string(),
      studentName: z.string(),
      summary: z.string(),
      comment: z.string().nullable(),
      publishedAt: z.string(),
    }),
  ),
});

export const childProgressSchema = z.object({
  attendance: z.object({
    total: z.number(),
    present: z.number(),
    items: z.array(
      z.object({
        id: z.string(),
        className: z.string(),
        sessionNumber: z.number(),
        startsAt: z.string(),
        status: z.enum(['PRESENT', 'LATE', 'ABSENT_EXCUSED', 'ABSENT_UNEXCUSED', 'EXPECTED']),
      }),
    ),
  }),
  reports: z.array(
    z.object({
      id: z.string(),
      className: z.string(),
      sessionNumber: z.number(),
      summary: z.string(),
      comment: z.string().nullable(),
      publishedAt: z.string(),
    }),
  ),
});

// --- F11: import, export and progress report -----------------------------------------

export const sheetLinkSchema = z.object({ url: z.string().trim().min(1).max(1000) });
export const sheetTextSchema = z.object({ text: z.string() });
/** An .xlsx file in base64; the request body limit is 1 MB. */
export const workbookSchema = z.object({
  data: z.string().min(1).max(950_000, 'Tệp Excel quá lớn (tối đa khoảng 700 KB)'),
});
export const importStudentsSchema = z.object({
  source: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_-]{1,40}$/, 'Nguồn chỉ gồm chữ thường, số, - và _ (tối đa 40 ký tự)'),
  branchId: z.uuid('Chọn cơ sở'),
  text: z.string().min(1, 'Chọn file CSV').max(1_000_000, 'File quá lớn (tối đa 1 MB)'),
  /** `false` is a dry run: nothing is written. */
  commit: z.boolean(),
});
export const studentImportResultSchema = z.object({
  jobId: z.string().nullable(),
  committed: z.boolean(),
  rows: z.number(),
  created: z.number(),
  existing: z.number(),
  errors: z.number(),
  items: z.array(
    z.object({
      line: z.number(),
      externalId: z.string(),
      status: z.enum(['CREATE', 'EXISTS', 'ERROR']),
      message: z.string().optional(),
      warning: z.string().optional(),
    }),
  ),
});
export const importJobListSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      source: z.string(),
      branchId: z.string(),
      mode: z.enum(['DRY_RUN', 'COMMIT']),
      rows: z.number(),
      created: z.number(),
      existing: z.number(),
      errors: z.number(),
      createdAt: z.string(),
    }),
  ),
});
export const exportResultSchema = z.object({
  filename: z.string(),
  count: z.number(),
  csv: z.string(),
});

const rate = z.number().nullable();
export const classProgressListSchema = z.object({
  items: z.array(
    z.object({
      classId: z.string(),
      className: z.string(),
      courseName: z.string(),
      students: z.number(),
      sessionsHeld: z.number(),
      assignments: z.number(),
      attendanceRate: rate,
      completionRate: rate,
      averageScore: rate,
      learnedHours: z.number(),
    }),
  ),
});
export const studentProgressListSchema = z.object({
  classId: z.string(),
  className: z.string(),
  sessionsHeld: z.number(),
  assignments: z.number(),
  students: z.array(
    z.object({
      studentId: z.string(),
      name: z.string(),
      attendanceRate: rate,
      completed: z.number(),
      completionRate: rate,
      averageScore: rate,
      learnedHours: z.number(),
    }),
  ),
});

// --- F12: business reports ---------------------------------------------------------------

const reportDay = z.iso.date('Ngày dạng YYYY-MM-DD');
export const reportQuerySchema = z
  .object({ from: reportDay.optional(), to: reportDay.optional(), branchId: z.uuid().optional() })
  .refine((q) => !q.from || !q.to || q.from <= q.to, 'Ngày bắt đầu phải trước ngày kết thúc');

const periodSchema = z.object({ from: z.string(), to: z.string() });
/** `null` means "not applicable" or "no data yet", never zero. */
const maybe = z.number().nullable();
export const executiveDashboardSchema = z.object({
  period: periodSchema,
  leads: z.object({
    total: z.number(),
    enrolled: z.number(),
    lost: z.number(),
    conversionRate: maybe,
  }),
  funnel: z.array(z.object({ stage: z.string(), count: z.number() })),
  byBranch: z.array(
    z.object({
      branchId: z.string(),
      name: z.string(),
      leads: z.number(),
      enrolled: z.number(),
      conversionRate: maybe,
    }),
  ),
  capacity: z.object({
    classes: z.number(),
    seats: z.number(),
    enrolled: z.number(),
    fillRate: maybe,
  }),
  renewal: z.object({ base: z.number(), renewed: z.number(), rate: maybe }),
  /** Signed vs collected; `null` when the account may not read finance. */
  revenue: z.object({ contracted: z.number(), collected: z.number() }).nullable(),
});
export const consultantReportSchema = z.object({
  period: periodSchema,
  items: z.array(
    z.object({
      userId: z.string().nullable(),
      name: z.string(),
      leads: z.number(),
      calls: z.number(),
      enrolled: z.number(),
      conversionRate: maybe,
      revenue: z.number().nullable(),
    }),
  ),
});
const channelRow = z.object({
  name: z.string(),
  leads: z.number(),
  enrolled: z.number(),
  conversionRate: maybe,
  costPerLead: z.number().nullable(),
  cac: z.number().nullable(),
});
export const channelReportSchema = z.object({
  period: periodSchema,
  bySource: z.array(channelRow),
  byCampaign: z.array(channelRow),
});

// --- F07: tuition, contracts, receipts ---------------------------------------------------

const dong = (label: string) =>
  z
    .number()
    .int(`${label} là số nguyên đồng`)
    .min(0, `${label} không âm`)
    .max(2_000_000_000, `${label} quá lớn`);
const positiveDong = z
  .number()
  .int('Số tiền là số nguyên đồng')
  .min(1, 'Số tiền phải lớn hơn 0')
  .max(2_000_000_000, 'Số tiền quá lớn');
const billingDay = z.iso.date('Ngày dạng YYYY-MM-DD');
const feeUnit = z.enum(['COURSE', 'SESSION']);

export const feePlanInputSchema = z.object({
  branchId: z.uuid().nullable(),
  courseId: z.uuid('Chọn khóa học'),
  name: z.string().trim().min(1, 'Nhập tên gói').max(100),
  unit: feeUnit,
  amount: dong('Học phí'),
  validFrom: billingDay,
  validTo: billingDay.nullable(),
  active: z.boolean(),
});
export const updateFeePlanSchema = feePlanInputSchema.extend({ version });
export const feePlanSchema = z.object({
  id: z.string(),
  branchId: z.string().nullable(),
  courseId: z.string(),
  courseName: z.string(),
  name: z.string(),
  unit: feeUnit,
  amount: z.number(),
  validFrom: z.string(),
  validTo: z.string().nullable(),
  active: z.boolean(),
  version: z.number(),
});
export const feePlanListSchema = z.object({ items: z.array(feePlanSchema) });

const discountKind = z.enum(['PROMO', 'SIBLING', 'EARLY', 'OTHER']);
export const discountInputSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'Nhập mã')
    .max(40)
    .regex(/^[\p{L}0-9_-]+$/u, 'Mã chỉ gồm chữ, số, - và _'),
  name: z.string().trim().min(1, 'Nhập tên ưu đãi').max(100),
  kind: discountKind,
  type: z.enum(['FIXED', 'PERCENT']),
  value: dong('Giá trị'),
  validFrom: billingDay,
  validTo: billingDay.nullable(),
  active: z.boolean(),
});
export const updateDiscountSchema = discountInputSchema.extend({ version });
export const discountSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  kind: discountKind,
  type: z.enum(['FIXED', 'PERCENT']),
  value: z.number(),
  validFrom: z.string(),
  validTo: z.string().nullable(),
  active: z.boolean(),
  version: z.number(),
});
export const discountListSchema = z.object({ items: z.array(discountSchema) });

export const contractDraftSchema = z.object({
  enrollmentId: z.uuid('Chọn học viên'),
  feePlanId: z.uuid('Chọn gói học phí'),
  quantity: z.number().int().min(1, 'Tối thiểu 1 buổi').max(500).default(1),
  discountId: z.uuid().nullable().optional(),
});
export const confirmContractSchema = z.object({
  version,
  signerName: z.string().trim().max(100).optional(),
  schedule: z
    .array(z.object({ dueDate: billingDay, amount: dong('Số tiền') }))
    .max(12, 'Tối đa 12 đợt'),
});
export const cancelContractSchema = z.object({
  version,
  reason: z.string().trim().min(3, 'Nhập lý do').max(300),
});

const receivableStatusSchema = z.enum(['OPEN', 'PARTIAL', 'PAID', 'OVERDUE']);
const paymentMethod = z.enum(['CASH', 'TRANSFER', 'OTHER']);
const paymentRow = z.object({
  id: z.string(),
  number: z.number(),
  kind: z.enum(['PAYMENT', 'REFUND']),
  amount: z.number(),
  method: paymentMethod,
  reference: z.string().nullable(),
  reason: z.string().nullable(),
  receivedAt: z.string(),
});
export const billingContractSchema = z.object({
  id: z.string(),
  number: z.number(),
  status: z.enum(['DRAFT', 'CONFIRMED', 'CANCELLED']),
  studentId: z.string(),
  studentName: z.string(),
  classId: z.string(),
  className: z.string(),
  branchId: z.string(),
  planName: z.string(),
  unit: feeUnit,
  unitAmount: z.number(),
  quantity: z.number(),
  discountName: z.string().nullable(),
  discountAmount: z.number(),
  listAmount: z.number(),
  total: z.number(),
  signerName: z.string().nullable(),
  confirmedAt: z.string().nullable(),
  cancelReason: z.string().nullable(),
  version: z.number(),
  receivables: z.array(
    z.object({
      id: z.string(),
      seq: z.number(),
      dueDate: z.string(),
      amount: z.number(),
      paid: z.number(),
      status: receivableStatusSchema,
      payments: z.array(paymentRow),
    }),
  ),
});
export const billingContractListSchema = page(billingContractSchema);

export const paymentInputSchema = z.object({
  amount: positiveDong,
  method: paymentMethod,
  reference: z.string().trim().max(100).optional(),
  /** One per click of "Ghi thu": sending it twice records one receipt. */
  idempotencyKey: z.string().min(8).max(100),
});
export const refundInputSchema = paymentInputSchema.extend({
  reason: z.string().trim().min(3, 'Nhập lý do hoàn phí').max(300),
});
export const paymentResultSchema = paymentRow.extend({
  receivableId: z.string(),
  duplicate: z.boolean(),
});
/** D-065 refund policy: a suggestion for the whole contract, not a limit. */
export const refundQuoteSchema = z.object({
  contractId: z.string(),
  paid: z.number().int(),
  rule: z.enum(['NOT_STARTED', 'BEFORE_HALF', 'PAST_HALF']),
  amount: z.number().int(),
  sessionsBought: z.number().int(),
  sessionsUsed: z.number().int(),
});
export const contractQuerySchema = pageQuerySchema.extend({
  status: z.enum(['DRAFT', 'CONFIRMED', 'CANCELLED']).optional(),
  classId: z.uuid().optional(),
  branchId: z.uuid().optional(),
});
export const receivableQuerySchema = pageQuerySchema.extend({
  status: receivableStatusSchema.optional(),
  branchId: z.uuid().optional(),
});
export const receivableListSchema = page(
  z.object({
    id: z.string(),
    contractId: z.string(),
    contractNumber: z.number(),
    studentName: z.string(),
    className: z.string(),
    branchId: z.string(),
    seq: z.number(),
    dueDate: z.string(),
    amount: z.number(),
    paid: z.number(),
    status: receivableStatusSchema,
  }),
).extend({ outstanding: z.number(), overdue: z.number() });
const moneyRow = z.object({
  id: z.string(),
  name: z.string(),
  contracted: z.number(),
  collected: z.number(),
  refunded: z.number(),
  outstanding: z.number(),
  overdue: z.number(),
});
export const financeReportSchema = z.object({
  period: z.object({ from: z.string(), to: z.string() }),
  totals: z.object({
    contracted: z.number(),
    collected: z.number(),
    refunded: z.number(),
    outstanding: z.number(),
    overdue: z.number(),
  }),
  byBranch: z.array(moneyRow),
  byCourse: z.array(moneyRow),
});

export const feeCoursesSchema = z.object({
  items: z.array(z.object({ id: z.string(), code: z.string(), name: z.string() })),
});
export * from './showcase.js';
export * from './operations.js';
export * from './family.js';
export * from './growth.js';
export * from './learning.js';
export * from './publishing.js';

// --- Teacher and parent messages (LMS-29, LMS-35) ----------------------------------------

export const studentMessageInputSchema = z.object({
  body: z.string().trim().min(1).max(2000),
  /** Staff only: mark as the periodic comment on the pupil. */
  review: z.boolean().optional(),
});
export type StudentMessageInput = z.infer<typeof studentMessageInputSchema>;
export const studentMessagesSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      authorName: z.string(),
      fromFamily: z.boolean(),
      review: z.boolean(),
      body: z.string(),
      createdAt: z.string(),
    }),
  ),
});

// --- Lead distribution rules (CRM-05) -----------------------------------------------------

export const routingRuleInputSchema = z
  .object({
    branchId: z.uuid(),
    source: leadSourceSchema.optional(),
    program: z.string().trim().min(2).max(100).optional(),
    assigneeId: z.uuid(),
  })
  .refine((v) => v.source || v.program, { message: 'Chọn nguồn hoặc chương trình' });
export type RoutingRuleInput = z.infer<typeof routingRuleInputSchema>;
export const routingRulesSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      branchName: z.string(),
      source: leadSourceSchema.nullable(),
      program: z.string().nullable(),
      assigneeName: z.string(),
    }),
  ),
});

// --- Job applications (WEB-11) ------------------------------------------------------------

export const jobApplicationInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().max(200),
  phone: z.string().trim().max(30).optional(),
  position: z.string().trim().min(2).max(150),
  message: z.string().trim().min(10).max(3000),
  cvUrl: z
    .url()
    .max(500)
    .regex(/^https:/, 'Liên kết phải bắt đầu bằng https')
    .optional(),
  consent: z.literal(true),
  /** Trap for bots: people never fill it. */
  website: z.string().max(200).optional(),
});
export type JobApplicationInput = z.infer<typeof jobApplicationInputSchema>;
export const jobApplicationsSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      email: z.string(),
      phone: z.string().nullable(),
      position: z.string(),
      message: z.string(),
      cvUrl: z.string().nullable(),
      handled: z.boolean(),
      createdAt: z.string(),
    }),
  ),
});

export const publicKeysSchema = z.object({
  captcha: z.string().nullable(),
  push: z.string().nullable(),
});
export const pushSubscriptionSchema = z.object({
  endpoint: z.string().max(1000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});
