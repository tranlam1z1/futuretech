ALTER TABLE "leads" ADD COLUMN "child_school" TEXT, ADD COLUMN "child_grade" TEXT;
ALTER TYPE "BlockKind" ADD VALUE 'POPUP';
ALTER TABLE "site_blocks" ADD COLUMN "path" TEXT;

CREATE TYPE "AttachmentOwner" AS ENUM ('STUDENT', 'CONTRACT', 'PAYMENT', 'STAFF');
CREATE TABLE "file_attachments" (
  "id" UUID NOT NULL,
  "owner" "AttachmentOwner" NOT NULL,
  "owner_id" UUID NOT NULL,
  "key" TEXT NOT NULL,
  "file_name" TEXT NOT NULL,
  "mime_type" TEXT NOT NULL,
  "size" INTEGER NOT NULL,
  "ready" BOOLEAN NOT NULL DEFAULT false,
  "uploaded_by" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "file_attachments_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "file_attachments_key_key" ON "file_attachments"("key");
CREATE INDEX "file_attachments_owner_owner_id_idx" ON "file_attachments"("owner", "owner_id");

CREATE TYPE "EquipmentCheckKind" AS ENUM ('COUNT', 'MAINTENANCE');
CREATE TABLE "equipment_checks" (
  "id" UUID NOT NULL,
  "equipment_id" UUID NOT NULL,
  "kind" "EquipmentCheckKind" NOT NULL,
  "counted" INTEGER,
  "expected" INTEGER,
  "note" TEXT,
  "created_by" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "equipment_checks_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "equipment_checks_equipment_id_created_at_idx" ON "equipment_checks"("equipment_id", "created_at");
ALTER TABLE "equipment_checks" ADD CONSTRAINT "equipment_checks_equipment_id_fkey"
  FOREIGN KEY ("equipment_id") REFERENCES "equipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TYPE "StaffDocumentKind" AS ENUM ('CONTRACT', 'CERTIFICATE');
CREATE TABLE "staff_documents" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "kind" "StaffDocumentKind" NOT NULL,
  "name" TEXT NOT NULL,
  "starts_on" DATE,
  "ends_on" DATE,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "staff_documents_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "staff_documents_user_id_idx" ON "staff_documents"("user_id");
