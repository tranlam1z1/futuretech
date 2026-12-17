CREATE TABLE "trial_slots" (
    "id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "title" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "trial_slots_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "trial_slots_branch_id_starts_at_idx" ON "trial_slots"("branch_id", "starts_at");
ALTER TABLE "leads" ADD COLUMN "trial_slot_id" UUID;
CREATE INDEX "leads_trial_slot_id_idx" ON "leads"("trial_slot_id");
