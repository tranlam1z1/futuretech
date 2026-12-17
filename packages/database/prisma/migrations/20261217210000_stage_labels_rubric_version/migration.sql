CREATE TABLE "stage_labels" (
    "stage" "LeadStage" NOT NULL,
    "label" TEXT NOT NULL,
    CONSTRAINT "stage_labels_pkey" PRIMARY KEY ("stage")
);
ALTER TABLE "rubric_templates" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;
