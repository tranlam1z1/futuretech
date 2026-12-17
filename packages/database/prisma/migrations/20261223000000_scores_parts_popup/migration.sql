-- LMS-29: scores by session. LMS-15: parts list of a build guide. WEB-19: what opens a popup.
ALTER TABLE "assignments" ADD COLUMN "session_id" UUID;
ALTER TABLE "lesson_versions" ADD COLUMN "parts" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "site_blocks" ADD COLUMN "popup_trigger" TEXT NOT NULL DEFAULT 'LOAD';
