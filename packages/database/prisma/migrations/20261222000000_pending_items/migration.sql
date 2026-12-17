ALTER TABLE "stage_labels" ADD COLUMN "hidden" BOOLEAN NOT NULL DEFAULT false;
ALTER TYPE "AttachmentOwner" ADD VALUE 'SUBMISSION';
ALTER TYPE "AttachmentOwner" ADD VALUE 'REPORT';
CREATE TABLE "push_subscriptions" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "endpoint" TEXT NOT NULL,
  "p256dh" TEXT NOT NULL,
  "auth" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "push_subscriptions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "push_subscriptions_endpoint_key" ON "push_subscriptions"("endpoint");
CREATE INDEX "push_subscriptions_user_id_idx" ON "push_subscriptions"("user_id");
ALTER TABLE "notifications" ADD COLUMN "pushed_at" TIMESTAMPTZ(3);
-- Notices written before push existed must not all be sent at once.
UPDATE "notifications" SET "pushed_at" = CURRENT_TIMESTAMP;
