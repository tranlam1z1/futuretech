-- D-065: decisions the PO delegated on 2026-12-17. Additive only; no row is deleted.

-- B2b: a returning student's new lead points at the same profile.
DROP INDEX "leads_student_id_key";
CREATE INDEX "leads_student_id_idx" ON "leads"("student_id");
-- Leads enrolled before this kept the link only in their ENROLLED event; copy it over.
UPDATE "leads" AS l
SET "student_id" = (e."data"->>'studentId')::uuid
FROM (
  SELECT DISTINCT ON ("lead_id") "lead_id", "data"
  FROM "lead_events"
  WHERE "kind" = 'ENROLLED' AND "data" ? 'studentId'
  ORDER BY "lead_id", "created_at" DESC
) AS e
WHERE l."id" = e."lead_id"
  AND l."student_id" IS NULL
  AND EXISTS (SELECT 1 FROM "students" s WHERE s."id" = (e."data"->>'studentId')::uuid);

-- Q07: parental consent, and the pupils shown in public media.
CREATE TYPE "ConsentPurpose" AS ENUM ('PUBLIC_MEDIA');
CREATE TYPE "ConsentSource" AS ENUM ('PARENT_PORTAL', 'STAFF_RECORD');

ALTER TABLE "media_assets" ADD COLUMN     "student_ids" UUID[] DEFAULT ARRAY[]::UUID[],
ADD COLUMN     "withdrawn" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "student_consents" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "purpose" "ConsentPurpose" NOT NULL,
    "granted" BOOLEAN NOT NULL,
    "source" "ConsentSource" NOT NULL,
    "note" TEXT,
    "recorded_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_consents_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "student_consents_student_id_purpose_created_at_idx" ON "student_consents"("student_id", "purpose", "created_at");

ALTER TABLE "student_consents" ADD CONSTRAINT "student_consents_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
