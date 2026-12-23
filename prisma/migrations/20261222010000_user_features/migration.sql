-- User-facing streaming, interactions, and subscription extensions.
ALTER TYPE "PlanInterval" ADD VALUE 'DAY';
ALTER TYPE "PlanInterval" ADD VALUE 'WEEK';
ALTER TYPE "PlanInterval" ADD VALUE 'LIFETIME';
CREATE TYPE "SubscriptionSource" AS ENUM ('PAYMENT', 'ADMIN');
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'EXPIRED', 'DEMO', 'REFUNDED');
CREATE TYPE "CommentStatus" AS ENUM ('VISIBLE', 'HIDDEN', 'DELETED');

ALTER TABLE "Media" ADD COLUMN "artist" TEXT, ADD COLUMN "album" TEXT, ADD COLUMN "episodeTotal" INTEGER,
  ADD COLUMN "releaseDate" TIMESTAMP(3), ADD COLUMN "popularity" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "trending" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "featured" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "Media_popularity_trending_idx" ON "Media"("popularity", "trending");
ALTER TABLE "Episode" ADD COLUMN "season" INTEGER NOT NULL DEFAULT 1;
DROP INDEX "Episode_mediaId_number_key";
CREATE UNIQUE INDEX "Episode_mediaId_season_number_key" ON "Episode"("mediaId", "season", "number");
ALTER TABLE "MediaAsset" ADD COLUMN "isDemo" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Plan" ADD COLUMN "durationDays" INTEGER, ADD COLUMN "lifetime" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Subscription" ADD COLUMN "source" "SubscriptionSource" NOT NULL DEFAULT 'PAYMENT',
  ADD COLUMN "transactionId" TEXT, ALTER COLUMN "endsAt" DROP NOT NULL;
ALTER TABLE "WatchHistory" ADD COLUMN "key" TEXT NOT NULL DEFAULT 'main', ADD COLUMN "completed" BOOLEAN NOT NULL DEFAULT false;
UPDATE "WatchHistory" SET "key" = COALESCE("episodeId", 'main');
DROP INDEX "WatchHistory_userId_mediaId_episodeId_key";
CREATE UNIQUE INDEX "WatchHistory_userId_mediaId_key_key" ON "WatchHistory"("userId", "mediaId", "key");
ALTER TABLE "Comment" ADD COLUMN "status" "CommentStatus" NOT NULL DEFAULT 'VISIBLE',
  ADD COLUMN "moderatedAt" TIMESTAMP(3), ADD COLUMN "moderatedBy" TEXT;
DROP INDEX "Comment_mediaId_createdAt_idx";
CREATE INDEX "Comment_mediaId_status_createdAt_idx" ON "Comment"("mediaId", "status", "createdAt");

CREATE TABLE "PaymentTransaction" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "planId" TEXT NOT NULL, "amount" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'IDR', "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
  "provider" TEXT NOT NULL, "providerReference" TEXT, "checkoutUrl" TEXT, "demo" BOOLEAN NOT NULL DEFAULT false,
  "paidAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "PaymentTransaction_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PaymentTransaction_providerReference_key" ON "PaymentTransaction"("providerReference");
CREATE INDEX "PaymentTransaction_userId_createdAt_idx" ON "PaymentTransaction"("userId", "createdAt");
CREATE UNIQUE INDEX "Subscription_transactionId_key" ON "Subscription"("transactionId");
ALTER TABLE "PaymentTransaction" ADD CONSTRAINT "PaymentTransaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PaymentTransaction" ADD CONSTRAINT "PaymentTransaction_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "PaymentTransaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;
