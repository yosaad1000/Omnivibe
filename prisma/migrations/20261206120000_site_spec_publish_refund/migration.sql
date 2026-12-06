-- Site plans, durable preview metadata, and idempotent credit refunds.

ALTER TABLE "Project" ADD COLUMN "siteSpec" JSONB;
ALTER TABLE "Project" ADD COLUMN "sandboxId" TEXT;
ALTER TABLE "Project" ADD COLUMN "publishedSlug" TEXT;
ALTER TABLE "Project" ADD COLUMN "publishedAt" TIMESTAMP(3);
ALTER TABLE "Project" ADD COLUMN "publishedFragmentId" TEXT;
ALTER TABLE "Project" ADD COLUMN "showBadge" BOOLEAN NOT NULL DEFAULT true;

CREATE UNIQUE INDEX "Project_publishedSlug_key" ON "Project"("publishedSlug");

ALTER TABLE "Fragment" ADD COLUMN "liveSandboxUrl" TEXT;
ALTER TABLE "Fragment" ADD COLUMN "siteSpec" JSONB;
ALTER TABLE "Fragment" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;

CREATE TABLE "CreditRefund" (
    "eventId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CreditRefund_pkey" PRIMARY KEY ("eventId")
);
