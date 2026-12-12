-- AlterTable
ALTER TABLE "ConsultantProfile" ADD COLUMN     "calendarFeedToken" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "ConsultantProfile_calendarFeedToken_key" ON "ConsultantProfile"("calendarFeedToken");

