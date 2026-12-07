-- CreateTable
CREATE TABLE "AvailabilityDate" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "lawyerId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "startMin" INTEGER,
    "endMin" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AvailabilityDate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AvailabilityDate_tenantId_lawyerId_date_idx" ON "AvailabilityDate"("tenantId", "lawyerId", "date");

-- AddForeignKey
ALTER TABLE "AvailabilityDate" ADD CONSTRAINT "AvailabilityDate_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AvailabilityDate" ADD CONSTRAINT "AvailabilityDate_lawyerId_fkey" FOREIGN KEY ("lawyerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Franja completa y válida, o ninguna (día sin atención)
ALTER TABLE "AvailabilityDate" ADD CONSTRAINT "AvailabilityDate_range_check" CHECK (
  ("startMin" IS NULL AND "endMin" IS NULL)
  OR ("startMin" >= 0 AND "endMin" <= 1440 AND "startMin" < "endMin")
);
