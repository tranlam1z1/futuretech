CREATE TABLE "material_access" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "item_title" TEXT NOT NULL,
    "opened_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "material_access_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "material_access_session_id_student_id_idx" ON "material_access"("session_id", "student_id");

CREATE TABLE "survey_responses" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "wants_reenroll" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "survey_responses_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "survey_responses_rating_check" CHECK ("rating" BETWEEN 1 AND 5)
);
CREATE INDEX "survey_responses_branch_id_created_at_idx" ON "survey_responses"("branch_id", "created_at");
