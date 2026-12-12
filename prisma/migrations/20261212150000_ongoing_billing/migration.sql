-- Løbende med loft: ny prismodel og opsigelse på opgaven
ALTER TYPE "PricingModel" ADD VALUE 'ONGOING';

ALTER TABLE "Assignment" ADD COLUMN "noticeGivenAt" TIMESTAMP(3),
ADD COLUMN "noticeGivenById" TEXT,
ADD COLUMN "endsAt" DATE;
