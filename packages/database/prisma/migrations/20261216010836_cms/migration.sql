-- CreateEnum
CREATE TYPE "PageKind" AS ENUM ('PAGE', 'POST', 'COURSE');

-- CreateEnum
CREATE TYPE "PageStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateTable
CREATE TABLE "site_pages" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "kind" "PageKind" NOT NULL,
    "course_id" UUID,
    "title" TEXT NOT NULL,
    "summary" TEXT,
    "body" TEXT NOT NULL DEFAULT '',
    "seo_title" TEXT,
    "seo_description" TEXT,
    "status" "PageStatus" NOT NULL DEFAULT 'DRAFT',
    "published" JSONB,
    "published_at" TIMESTAMPTZ(3),
    "published_by" UUID,
    "created_by" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "site_pages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "site_settings" (
    "key" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updated_by" UUID,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "site_settings_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "site_pages_slug_key" ON "site_pages"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "site_pages_course_id_key" ON "site_pages"("course_id");

-- CreateIndex
CREATE INDEX "site_pages_kind_status_published_at_idx" ON "site_pages"("kind", "status", "published_at");

-- AddForeignKey
ALTER TABLE "site_pages" ADD CONSTRAINT "site_pages_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- What visitors see exists whenever a page is published.
ALTER TABLE "site_pages" ADD CONSTRAINT "site_pages_published_check"
  CHECK ("status" <> 'PUBLISHED' OR "published" IS NOT NULL);

-- Only a course page points at a course, and every course page does.
ALTER TABLE "site_pages" ADD CONSTRAINT "site_pages_course_check"
  CHECK (("kind" = 'COURSE') = ("course_id" IS NOT NULL));
