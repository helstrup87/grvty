-- AlterTable
ALTER TABLE "ConsultantProfile" ADD COLUMN     "calendarConfirmedAt" TIMESTAMP(3),
ADD COLUMN     "weekCheck" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "CalendarException" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "role" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CalendarException_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CalendarException_date_idx" ON "CalendarException"("date");

-- CreateIndex
CREATE UNIQUE INDEX "CalendarException_userId_date_key" ON "CalendarException"("userId", "date");

-- AddForeignKey
ALTER TABLE "CalendarException" ADD CONSTRAINT "CalendarException_userId_fkey" FOREIGN KEY ("userId") REFERENCES "ConsultantProfile"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

