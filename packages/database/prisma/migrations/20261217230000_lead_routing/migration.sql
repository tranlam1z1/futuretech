-- Which officer gets a new lead from a source or about a programme (CRM-05).
CREATE TABLE "lead_routing_rules" (
  "id" UUID NOT NULL,
  "branch_id" UUID NOT NULL,
  "source" "LeadSource",
  "program" TEXT,
  "assignee_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "lead_routing_rules_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "lead_routing_rules_branch_id_idx" ON "lead_routing_rules"("branch_id");
