-- Admin dashboard, account security, content management and audit trail.
ALTER TABLE "User" ADD COLUMN "blockedAt" TIMESTAMP(3), ADD COLUMN "blockedReason" TEXT,
  ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "passwordChangedAt" TIMESTAMP(3);
CREATE INDEX "User_blockedAt_idx" ON "User"("blockedAt");
ALTER TABLE "Media" ADD COLUMN "cast" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], ADD COLUMN "rightsConfirmed" BOOLEAN NOT NULL DEFAULT false;
UPDATE "Media" SET "rightsConfirmed" = true WHERE "id" IN ('time','moon','palace','city','spring','rain','night','desert','dusk','jazz','focus','golden');
ALTER TABLE "Episode" ADD COLUMN "thumbnailUrl" TEXT, ADD COLUMN "description" TEXT;
ALTER TABLE "MediaAsset" ADD COLUMN "originalName" TEXT;
ALTER TABLE "Subscription" ADD COLUMN "custom" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "label" TEXT,
  ADD COLUMN "grantedById" TEXT, ADD COLUMN "grantedByUsername" TEXT, ADD COLUMN "note" TEXT,
  ADD COLUMN "revokedAt" TIMESTAMP(3), ADD COLUMN "revokedById" TEXT, ADD COLUMN "revokedByUsername" TEXT;
CREATE TABLE "AuditLog" (
  "id" TEXT NOT NULL, "actorId" TEXT, "actorUsername" TEXT NOT NULL, "action" TEXT NOT NULL,
  "targetType" TEXT NOT NULL, "targetId" TEXT, "details" JSONB, "ip" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");
CREATE INDEX "AuditLog_actorUsername_idx" ON "AuditLog"("actorUsername");
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE TABLE "AppSetting" (
  "key" TEXT NOT NULL, "value" TEXT NOT NULL, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AppSetting_pkey" PRIMARY KEY ("key")
);
