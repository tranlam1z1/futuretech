-- CreateEnum
CREATE TYPE "LeadStage" AS ENUM ('NEW', 'CONTACTED', 'TRIAL_BOOKED', 'TRIALED', 'REGISTERED', 'ENROLLED', 'LOST');

-- CreateEnum
CREATE TYPE "LeadSource" AS ENUM ('WEBSITE', 'MANUAL', 'IMPORT', 'HOTLINE', 'FACEBOOK', 'ZALO', 'TIKTOK', 'REFERRAL', 'OTHER');

-- CreateEnum
CREATE TYPE "LeadEventKind" AS ENUM ('CREATED', 'NOTE', 'CALL', 'MESSAGE', 'EMAIL', 'STAGE', 'ASSIGNED', 'MERGED', 'RESUBMITTED', 'TRIAL', 'TASK', 'ENROLLED', 'TAGS');

-- CreateEnum
CREATE TYPE "TrialStatus" AS ENUM ('SCHEDULED', 'ATTENDED', 'NO_SHOW', 'CANCELLED');

-- CreateTable
CREATE TABLE "leads" (
    "id" UUID NOT NULL,
    "number" SERIAL NOT NULL,
    "branch_id" UUID NOT NULL,
    "parent_name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "child_name" TEXT,
    "child_birth_date" DATE,
    "program" TEXT,
    "note" TEXT,
    "source" "LeadSource" NOT NULL,
    "utm_source" TEXT,
    "utm_medium" TEXT,
    "utm_campaign" TEXT,
    "utm_content" TEXT,
    "utm_term" TEXT,
    "consent" BOOLEAN NOT NULL DEFAULT false,
    "consent_at" TIMESTAMPTZ(3),
    "assignee_id" UUID,
    "assigned_at" TIMESTAMPTZ(3),
    "stage" "LeadStage" NOT NULL DEFAULT 'NEW',
    "lost_reason" TEXT,
    "lost_note" TEXT,
    "tags" TEXT[],
    "student_id" UUID,
    "merged_into_id" UUID,
    "created_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lead_events" (
    "id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "kind" "LeadEventKind" NOT NULL,
    "body" TEXT,
    "data" JSONB,
    "actor_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lead_trials" (
    "id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "status" "TrialStatus" NOT NULL DEFAULT 'SCHEDULED',
    "result" TEXT,
    "recorded_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_trials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lead_tasks" (
    "id" UUID NOT NULL,
    "lead_id" UUID,
    "branch_id" UUID NOT NULL,
    "assignee_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "due_at" TIMESTAMPTZ(3) NOT NULL,
    "done_at" TIMESTAMPTZ(3),
    "created_by" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "leads_number_key" ON "leads"("number");

-- CreateIndex
CREATE UNIQUE INDEX "leads_student_id_key" ON "leads"("student_id");

-- CreateIndex
CREATE INDEX "leads_branch_id_stage_idx" ON "leads"("branch_id", "stage");

-- CreateIndex
CREATE INDEX "leads_branch_id_phone_idx" ON "leads"("branch_id", "phone");

-- CreateIndex
CREATE INDEX "leads_branch_id_email_idx" ON "leads"("branch_id", "email");

-- CreateIndex
CREATE INDEX "leads_assignee_id_stage_idx" ON "leads"("assignee_id", "stage");

-- CreateIndex
CREATE INDEX "lead_events_lead_id_created_at_idx" ON "lead_events"("lead_id", "created_at");

-- CreateIndex
CREATE INDEX "lead_trials_session_id_idx" ON "lead_trials"("session_id");

-- CreateIndex
CREATE UNIQUE INDEX "lead_trials_lead_id_session_id_key" ON "lead_trials"("lead_id", "session_id");

-- CreateIndex
CREATE INDEX "lead_tasks_assignee_id_done_at_due_at_idx" ON "lead_tasks"("assignee_id", "done_at", "due_at");

-- CreateIndex
CREATE INDEX "lead_tasks_branch_id_idx" ON "lead_tasks"("branch_id");

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_merged_into_id_fkey" FOREIGN KEY ("merged_into_id") REFERENCES "leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_events" ADD CONSTRAINT "lead_events_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_trials" ADD CONSTRAINT "lead_trials_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_trials" ADD CONSTRAINT "lead_trials_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "class_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_tasks" ADD CONSTRAINT "lead_tasks_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
