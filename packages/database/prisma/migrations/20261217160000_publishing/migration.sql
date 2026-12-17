ALTER TYPE "BlockKind" ADD VALUE 'PRODUCT';

ALTER TABLE "site_pages"
    ADD COLUMN "category" TEXT,
    ADD COLUMN "tags" TEXT[],
    ADD COLUMN "publish_at" TIMESTAMPTZ(3),
    ADD COLUMN "show_prices" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "page_revisions" (
    "id" UUID NOT NULL,
    "page_id" UUID NOT NULL,
    "snapshot" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "page_revisions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "page_revisions_page_id_created_at_idx" ON "page_revisions"("page_id", "created_at");
