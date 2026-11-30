BEGIN;
CREATE TABLE "Workspace" ("id" TEXT PRIMARY KEY, "expiresAt" TIMESTAMPTZ(3));
CREATE INDEX "Workspace_expiresAt_idx" ON "Workspace" ("expiresAt");
INSERT INTO "Workspace" ("id") VALUES ('local');

ALTER TABLE "Client" ADD "workspaceId" TEXT NOT NULL DEFAULT 'local' REFERENCES "Workspace"("id") ON DELETE CASCADE;
ALTER TABLE "Tariff" ADD "workspaceId" TEXT NOT NULL DEFAULT 'local' REFERENCES "Workspace"("id") ON DELETE CASCADE;
ALTER TABLE "Estimate" ADD "workspaceId" TEXT NOT NULL DEFAULT 'local' REFERENCES "Workspace"("id") ON DELETE CASCADE;
ALTER TABLE "Quote" ADD "workspaceId" TEXT NOT NULL DEFAULT 'local' REFERENCES "Workspace"("id") ON DELETE CASCADE;
ALTER TABLE "Movement" ADD "workspaceId" TEXT NOT NULL DEFAULT 'local' REFERENCES "Workspace"("id") ON DELETE CASCADE;

DROP INDEX "Client_name_folded";
CREATE UNIQUE INDEX "Client_name_folded" ON "Client" ("workspaceId", LOWER(TRIM("name")));
ALTER TABLE "Client" ADD UNIQUE ("workspaceId", "id");
ALTER TABLE "Estimate" ADD UNIQUE ("workspaceId", "id");
ALTER TABLE "Quote" ADD UNIQUE ("workspaceId", "number");

ALTER TABLE "Tariff" DROP CONSTRAINT "Tariff_pkey", ADD PRIMARY KEY ("workspaceId", "code");
ALTER TABLE "Movement" DROP CONSTRAINT "Movement_pkey", ADD PRIMARY KEY ("workspaceId", "id");
ALTER TABLE "Quote" DROP CONSTRAINT "Quote_estimateId_key", ADD UNIQUE ("workspaceId", "estimateId");
ALTER TABLE "Movement" DROP CONSTRAINT "Movement_quoteNumber_key", ADD UNIQUE ("workspaceId", "quoteNumber");

ALTER TABLE "Quote" DROP CONSTRAINT "Quote_clientId_fkey", DROP CONSTRAINT "Quote_estimateId_fkey",
  ADD FOREIGN KEY ("workspaceId", "clientId") REFERENCES "Client" ("workspaceId", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD FOREIGN KEY ("workspaceId", "estimateId") REFERENCES "Estimate" ("workspaceId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Movement" DROP CONSTRAINT "Movement_quoteNumber_fkey",
  ADD FOREIGN KEY ("workspaceId", "quoteNumber") REFERENCES "Quote" ("workspaceId", "number") ON DELETE CASCADE ON UPDATE CASCADE;
COMMIT;
