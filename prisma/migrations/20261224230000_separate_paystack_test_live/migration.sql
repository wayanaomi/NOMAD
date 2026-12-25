CREATE TYPE "PremiumPaymentMode" AS ENUM ('TEST', 'LIVE', 'MANUAL');

ALTER TABLE "Subscription"
ADD COLUMN "paymentMode" "PremiumPaymentMode" NOT NULL DEFAULT 'TEST';

-- Retain Test subscription history while allowing a separate Live subscription.
DROP INDEX IF EXISTS "Subscription_userId_key";
CREATE INDEX "Subscription_userId_createdAt_idx" ON "Subscription"("userId", "createdAt");

ALTER TABLE "SubscriptionPayment"
ADD COLUMN "paymentMode" "PremiumPaymentMode" NOT NULL DEFAULT 'TEST';

-- Existing provider-managed Paystack activity was processed using Test Mode.
-- Manual grants remain explicitly non-payment records and are never revenue.
UPDATE "Subscription"
SET "paymentMode" = 'MANUAL'
WHERE "provider" = 'MANUAL';

UPDATE "SubscriptionPayment"
SET "paymentMode" = 'TEST'
WHERE "provider" = 'PAYSTACK';

CREATE INDEX "Subscription_paymentMode_status_idx"
ON "Subscription"("paymentMode", "status");

CREATE INDEX "SubscriptionPayment_paymentMode_status_idx"
ON "SubscriptionPayment"("paymentMode", "status");
