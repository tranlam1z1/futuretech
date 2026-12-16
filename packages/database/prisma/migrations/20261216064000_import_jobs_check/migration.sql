-- A run cannot report more records than it read, nor negative counts.
ALTER TABLE "import_jobs" ADD CONSTRAINT "import_jobs_counts_check"
  CHECK (rows >= 0 AND created >= 0 AND existing >= 0 AND errors >= 0 AND created + existing + errors <= rows);
