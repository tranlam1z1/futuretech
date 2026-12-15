-- CreateTable
CREATE TABLE "session_lessons" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "lesson_id" UUID NOT NULL,
    "version_id" UUID,
    "assigned_by" UUID NOT NULL,
    "pinned_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_lessons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_logs" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "done_slides" INTEGER[],
    "total_slides" INTEGER NOT NULL,
    "note" TEXT,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "learning_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "allowed_hosts" (
    "id" UUID NOT NULL,
    "host" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "subdomains" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "allowed_hosts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "session_lessons_session_id_key" ON "session_lessons"("session_id");

-- CreateIndex
CREATE UNIQUE INDEX "learning_logs_session_id_key" ON "learning_logs"("session_id");

-- CreateIndex
CREATE UNIQUE INDEX "allowed_hosts_host_key" ON "allowed_hosts"("host");

-- AddForeignKey
ALTER TABLE "session_lessons" ADD CONSTRAINT "session_lessons_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "class_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_lessons" ADD CONSTRAINT "session_lessons_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_lessons" ADD CONSTRAINT "session_lessons_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "lesson_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_logs" ADD CONSTRAINT "learning_logs_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "class_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A pin comes with its time.
ALTER TABLE "session_lessons" ADD CONSTRAINT "session_lessons_pin_check"
  CHECK (("version_id" IS NULL) = ("pinned_at" IS NULL));

-- A session that has started keeps the version it was taught with, for good.
CREATE FUNCTION session_lessons_pinned() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.version_id IS NOT NULL THEN
    IF TG_OP = 'DELETE' OR NEW.version_id IS DISTINCT FROM OLD.version_id
       OR NEW.lesson_id <> OLD.lesson_id OR NEW.session_id <> OLD.session_id THEN
      RAISE EXCEPTION 'a pinned session lesson cannot change';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER session_lessons_keep_pin
  BEFORE UPDATE OR DELETE ON "session_lessons"
  FOR EACH ROW EXECUTE FUNCTION session_lessons_pinned();
