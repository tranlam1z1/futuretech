CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');

CREATE TABLE "tickets" (
    "id" UUID NOT NULL,
    "number" SERIAL NOT NULL,
    "branch_id" UUID NOT NULL,
    "student_id" UUID,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
    "urgent" BOOLEAN NOT NULL DEFAULT false,
    "assignee_id" UUID,
    "created_by" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "tickets_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "tickets_number_key" ON "tickets"("number");
CREATE INDEX "tickets_branch_id_status_idx" ON "tickets"("branch_id", "status");

CREATE TABLE "ticket_notes" (
    "id" UUID NOT NULL,
    "ticket_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ticket_notes_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ticket_notes_ticket_id_idx" ON "ticket_notes"("ticket_id");
ALTER TABLE "ticket_notes" ADD CONSTRAINT "ticket_notes_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "campaigns" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "cost" INTEGER NOT NULL DEFAULT 0,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "campaigns_values_check" CHECK ("cost" >= 0 AND "end_date" >= "start_date")
);
CREATE UNIQUE INDEX "campaigns_code_key" ON "campaigns"("code");

CREATE TABLE "equipment" (
    "id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "equipment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "equipment_quantity_check" CHECK ("quantity" >= 0)
);
CREATE UNIQUE INDEX "equipment_branch_id_code_key" ON "equipment"("branch_id", "code");

CREATE TABLE "equipment_loans" (
    "id" UUID NOT NULL,
    "equipment_id" UUID NOT NULL,
    "borrower" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "out_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "due_date" DATE,
    "returned_at" TIMESTAMPTZ(3),
    "note" TEXT,
    "created_by" UUID NOT NULL,
    CONSTRAINT "equipment_loans_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "equipment_loans_quantity_check" CHECK ("quantity" > 0)
);
CREATE INDEX "equipment_loans_equipment_id_returned_at_idx" ON "equipment_loans"("equipment_id", "returned_at");
ALTER TABLE "equipment_loans" ADD CONSTRAINT "equipment_loans_equipment_id_fkey" FOREIGN KEY ("equipment_id") REFERENCES "equipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "staff_profiles" (
    "user_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "department" TEXT,
    "hired_on" DATE,
    "note" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "staff_profiles_pkey" PRIMARY KEY ("user_id")
);

CREATE TABLE "timesheets" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "work_date" DATE NOT NULL,
    "minutes" INTEGER NOT NULL,
    "note" TEXT,
    "approved_by" UUID,
    "approved_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "timesheets_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "timesheets_minutes_check" CHECK ("minutes" > 0 AND "minutes" <= 1440)
);
CREATE UNIQUE INDEX "timesheets_user_id_work_date_key" ON "timesheets"("user_id", "work_date");
CREATE INDEX "timesheets_work_date_idx" ON "timesheets"("work_date");

CREATE TABLE "forum_posts" (
    "id" UUID NOT NULL,
    "class_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "parent_id" UUID,
    "body" TEXT NOT NULL,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "forum_posts_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "forum_posts_class_id_created_at_idx" ON "forum_posts"("class_id", "created_at");
ALTER TABLE "forum_posts" ADD CONSTRAINT "forum_posts_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "forum_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
