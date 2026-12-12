-- AlterTable
ALTER TABLE "ConsultantProfile" ADD COLUMN     "cvDraft" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "topSkills" TEXT[];

-- CreateTable
CREATE TABLE "ProfileExperience" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "organisation" TEXT,
    "startDate" DATE,
    "endDate" DATE,
    "description" TEXT,
    "results" TEXT[],
    "isCase" BOOLEAN NOT NULL DEFAULT false,
    "source" TEXT NOT NULL DEFAULT 'SELF',
    "confirmed" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProfileExperience_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProfileExperience_profileId_idx" ON "ProfileExperience"("profileId");

-- AddForeignKey
ALTER TABLE "ProfileExperience" ADD CONSTRAINT "ProfileExperience_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "ConsultantProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

