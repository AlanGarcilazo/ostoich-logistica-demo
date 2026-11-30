CREATE TABLE "Client" (
  "id" UUID PRIMARY KEY, "name" TEXT NOT NULL, "contact" TEXT NOT NULL,
  "email" TEXT NOT NULL, "phone" TEXT NOT NULL, "createdAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE UNIQUE INDEX "Client_name_folded" ON "Client" (LOWER(TRIM("name")));

CREATE TABLE "Tariff" (
  "code" TEXT PRIMARY KEY, "name" TEXT NOT NULL, "base" INTEGER NOT NULL CHECK ("base" >= 0),
  "perKm" INTEGER NOT NULL CHECK ("perKm" > 0)
);
CREATE TABLE "Estimate" (
  "id" UUID PRIMARY KEY, "createdAt" TIMESTAMPTZ(3) NOT NULL, "route" JSONB NOT NULL,
  "serviceCode" TEXT NOT NULL, "serviceName" TEXT NOT NULL, "base" INTEGER NOT NULL,
  "perKm" INTEGER NOT NULL, "distanceCharge" INTEGER NOT NULL,
  "total" INTEGER NOT NULL CHECK ("total" = "base" + "distanceCharge")
);
CREATE TABLE "Quote" (
  "number" SERIAL PRIMARY KEY, "clientId" UUID NOT NULL, "clientName" TEXT NOT NULL,
  "estimateId" UUID NOT NULL UNIQUE, "status" TEXT NOT NULL CHECK ("status" IN ('pending','accepted','declined')),
  "notes" TEXT NOT NULL, "createdAt" TIMESTAMPTZ(3) NOT NULL,
  FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY ("estimateId") REFERENCES "Estimate"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "Quote_clientId_createdAt_idx" ON "Quote" ("clientId","createdAt");
CREATE TABLE "Movement" (
  "id" UUID PRIMARY KEY, "kind" TEXT NOT NULL CHECK ("kind" IN ('income','expense')),
  "amount" INTEGER NOT NULL CHECK ("amount" > 0), "concept" TEXT NOT NULL,
  "date" VARCHAR(10) NOT NULL, "createdAt" TIMESTAMPTZ(3) NOT NULL, "quoteNumber" INTEGER UNIQUE,
  FOREIGN KEY ("quoteNumber") REFERENCES "Quote"("number") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "Movement_date_idx" ON "Movement" ("date");
