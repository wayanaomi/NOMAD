ALTER TABLE "Product" ADD COLUMN "imageUrl" TEXT;
ALTER TABLE "CampaignCreative" ADD COLUMN "metaAdId" TEXT;
CREATE TABLE "MetaPage" (
  "id" TEXT NOT NULL,
  "metaIntegrationId" TEXT NOT NULL,
  "metaPageId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "category" TEXT,
  "accessTokenCiphertext" TEXT NOT NULL,
  "isSelected" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MetaPage_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MetaPage_metaIntegrationId_metaPageId_key" ON "MetaPage"("metaIntegrationId", "metaPageId");
CREATE INDEX "MetaPage_metaIntegrationId_idx" ON "MetaPage"("metaIntegrationId");
ALTER TABLE "MetaPage" ADD CONSTRAINT "MetaPage_metaIntegrationId_fkey" FOREIGN KEY ("metaIntegrationId") REFERENCES "MetaIntegration"("id") ON DELETE CASCADE ON UPDATE CASCADE;
