-- CreateEnum
CREATE TYPE "QuestionKind" AS ENUM ('SINGLE', 'TRUE_FALSE', 'FILL_BLANK', 'ESSAY');

-- CreateEnum
CREATE TYPE "AssignmentKind" AS ENUM ('QUIZ', 'PROJECT');

-- CreateEnum
CREATE TYPE "AssignmentStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'CLOSED');

-- CreateEnum
CREATE TYPE "SubmissionStatus" AS ENUM ('IN_PROGRESS', 'SUBMITTED', 'GRADED');

-- CreateTable
CREATE TABLE "questions" (
    "id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "kind" "QuestionKind" NOT NULL,
    "prompt" TEXT NOT NULL,
    "options" TEXT[],
    "answer" JSONB,
    "points" INTEGER NOT NULL DEFAULT 1,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assignments" (
    "id" UUID NOT NULL,
    "class_id" UUID NOT NULL,
    "kind" "AssignmentKind" NOT NULL,
    "title" TEXT NOT NULL,
    "instructions" TEXT,
    "due_at" TIMESTAMPTZ(3),
    "status" "AssignmentStatus" NOT NULL DEFAULT 'DRAFT',
    "time_limit_min" INTEGER,
    "max_attempts" INTEGER NOT NULL DEFAULT 1,
    "shuffle" BOOLEAN NOT NULL DEFAULT false,
    "question_ids" UUID[],
    "questions" JSONB,
    "rubric" JSONB,
    "max_score" INTEGER NOT NULL DEFAULT 0,
    "created_by" UUID NOT NULL,
    "published_at" TIMESTAMPTZ(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "submissions" (
    "id" UUID NOT NULL,
    "assignment_id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "attempt" INTEGER NOT NULL,
    "status" "SubmissionStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submitted_at" TIMESTAMPTZ(3),
    "late" BOOLEAN NOT NULL DEFAULT false,
    "order" TEXT[],
    "answers" JSONB,
    "text" TEXT,
    "link" TEXT,
    "auto_score" INTEGER,
    "manual_scores" JSONB,
    "score" INTEGER,
    "comment" TEXT,
    "graded_by" UUID,
    "graded_at" TIMESTAMPTZ(3),
    "published_at" TIMESTAMPTZ(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "certificates" (
    "id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "attendance_rate" INTEGER NOT NULL,
    "average_score" INTEGER NOT NULL,
    "issued_by" UUID NOT NULL,
    "issued_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(3),
    "revoke_reason" TEXT,

    CONSTRAINT "certificates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "questions_course_id_active_idx" ON "questions"("course_id", "active");

-- CreateIndex
CREATE INDEX "assignments_class_id_status_idx" ON "assignments"("class_id", "status");

-- CreateIndex
CREATE INDEX "submissions_enrollment_id_idx" ON "submissions"("enrollment_id");

-- CreateIndex
CREATE UNIQUE INDEX "submissions_assignment_id_enrollment_id_attempt_key" ON "submissions"("assignment_id", "enrollment_id", "attempt");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_enrollment_id_key" ON "certificates"("enrollment_id");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_code_key" ON "certificates"("code");

-- AddForeignKey
ALTER TABLE "questions" ADD CONSTRAINT "questions_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "classes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "assignments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Constraints the application also checks; the database keeps them true on its own.
ALTER TABLE "questions" ADD CONSTRAINT "questions_points_check" CHECK ("points" BETWEEN 0 AND 100);
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_attempts_check" CHECK ("max_attempts" BETWEEN 1 AND 10);
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_time_check"
  CHECK ("time_limit_min" IS NULL OR ("kind" = 'QUIZ' AND "time_limit_min" BETWEEN 1 AND 300));
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_publish_check"
  CHECK (("status" = 'DRAFT') = ("published_at" IS NULL));
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_score_check" CHECK ("max_score" >= 0);
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_attempt_check" CHECK ("attempt" >= 1);
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_score_check" CHECK ("score" IS NULL OR "score" >= 0);
-- A grade can be public only once it exists.
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_publish_check"
  CHECK ("published_at" IS NULL OR ("score" IS NOT NULL AND "status" = 'GRADED'));
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_graded_check"
  CHECK (("status" = 'GRADED') = ("score" IS NOT NULL));
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_rates_check"
  CHECK ("attendance_rate" BETWEEN 0 AND 100 AND "average_score" BETWEEN 0 AND 100);
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_revoke_check"
  CHECK (("revoked_at" IS NULL) = ("revoke_reason" IS NULL));
