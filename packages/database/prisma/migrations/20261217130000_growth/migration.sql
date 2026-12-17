CREATE TABLE "lead_attachments" (
    "id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "ready" BOOLEAN NOT NULL DEFAULT false,
    "uploaded_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "lead_attachments_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "lead_attachments_key_key" ON "lead_attachments"("key");
CREATE INDEX "lead_attachments_lead_id_idx" ON "lead_attachments"("lead_id");

CREATE TABLE "referrals" (
    "id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "reward_note" TEXT,
    "rewarded_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "referrals_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "referrals_lead_id_key" ON "referrals"("lead_id");
CREATE INDEX "referrals_student_id_idx" ON "referrals"("student_id");

CREATE TABLE "student_transfers" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "from_branch_id" UUID NOT NULL,
    "to_branch_id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "student_transfers_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "student_transfers_student_id_idx" ON "student_transfers"("student_id");

CREATE TABLE "kpi_targets" (
    "id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "month" TEXT NOT NULL,
    "metric" TEXT NOT NULL,
    "target" INTEGER NOT NULL,
    CONSTRAINT "kpi_targets_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "kpi_targets_target_check" CHECK ("target" >= 0)
);
CREATE UNIQUE INDEX "kpi_targets_branch_id_month_metric_key" ON "kpi_targets"("branch_id", "month", "metric");

CREATE TABLE "workflow_rules" (
    "id" UUID NOT NULL,
    "stage" "LeadStage" NOT NULL,
    "after_days" INTEGER NOT NULL,
    "task_title" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "workflow_rules_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "workflow_runs" (
    "rule_id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "workflow_runs_pkey" PRIMARY KEY ("rule_id", "lead_id")
);
