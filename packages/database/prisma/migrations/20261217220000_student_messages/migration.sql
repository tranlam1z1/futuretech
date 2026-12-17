-- Teacher and parent talk about one pupil; a REVIEW is the periodic comment (LMS-29, LMS-35).
CREATE TABLE "student_messages" (
  "id" UUID NOT NULL,
  "student_id" UUID NOT NULL,
  "author_id" UUID NOT NULL,
  "from_family" BOOLEAN NOT NULL,
  "review" BOOLEAN NOT NULL DEFAULT false,
  "body" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_messages_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_messages_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "student_messages_student_id_created_at_idx" ON "student_messages"("student_id", "created_at");
