-- Job applications from the website (WEB-11) and a handling deadline on complaints (CRM-22).
CREATE TABLE "job_applications" (
  "id" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "phone" TEXT,
  "position" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "cv_url" TEXT,
  "handled_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "job_applications_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "job_applications_created_at_idx" ON "job_applications"("created_at");
ALTER TABLE "tickets" ADD COLUMN "due_date" DATE;
