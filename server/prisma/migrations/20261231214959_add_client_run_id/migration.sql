-- AlterTable
ALTER TABLE "GameSession" ADD COLUMN     "clientRunId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "GameSession_clientRunId_key" ON "GameSession"("clientRunId");
