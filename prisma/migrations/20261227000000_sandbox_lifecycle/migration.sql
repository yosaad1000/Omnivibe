-- Additive migration: adds sandbox lifecycle tracking fields to Fragment.
-- Safe for existing rows: all new columns are nullable or have safe defaults.
-- Do NOT apply to production automatically; apply during approved deployment.

-- CreateEnum
CREATE TYPE "SandboxStatus" AS ENUM ('UNKNOWN', 'RUNNING', 'RESTORING', 'STOPPED', 'EXPIRED', 'ERROR');

-- AlterTable
ALTER TABLE "Fragment"
ADD COLUMN "sandboxId" TEXT,
ADD COLUMN "sandboxStatus" "SandboxStatus" NOT NULL DEFAULT 'UNKNOWN',
ADD COLUMN "sandboxCreatedAt" TIMESTAMP(3),
ADD COLUMN "sandboxExpiresAt" TIMESTAMP(3),
ADD COLUMN "sandboxLastActiveAt" TIMESTAMP(3),
ADD COLUMN "sandboxRestoredAt" TIMESTAMP(3),
ADD COLUMN "sandboxExtensions" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "Fragment_sandboxStatus_sandboxLastActiveAt_idx" ON "Fragment"("sandboxStatus", "sandboxLastActiveAt");
