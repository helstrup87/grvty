-- Teammodel "ledende sælger": modtager af udbetalingen fastlåses på fakturagrundlaget.
ALTER TABLE "InvoiceBasis" ADD COLUMN "leadUserId" TEXT, ADD COLUMN "leadOrgId" TEXT;
ALTER TABLE "InvoiceBasis" ADD CONSTRAINT "InvoiceBasis_leadUserId_fkey" FOREIGN KEY ("leadUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "InvoiceBasis" ADD CONSTRAINT "InvoiceBasis_leadOrgId_fkey" FOREIGN KEY ("leadOrgId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;
