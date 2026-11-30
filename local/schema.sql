PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS client (
  id TEXT PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE UNIQUE, contact TEXT NOT NULL,
  email TEXT NOT NULL, phone TEXT NOT NULL, createdAt TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tariff (
  code TEXT PRIMARY KEY, name TEXT NOT NULL, base INTEGER NOT NULL CHECK(base >= 0), perKm INTEGER NOT NULL CHECK(perKm > 0)
);
CREATE TABLE IF NOT EXISTS estimate (
  id TEXT PRIMARY KEY, createdAt TEXT NOT NULL, route TEXT NOT NULL, tariff TEXT NOT NULL,
  distanceCharge INTEGER NOT NULL, total INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS quote (
  number INTEGER PRIMARY KEY AUTOINCREMENT, estimateId TEXT UNIQUE NOT NULL REFERENCES estimate(id),
  clientId TEXT NOT NULL REFERENCES client(id), clientName TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('pending','accepted','declined')),
  notes TEXT NOT NULL, createdAt TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS quote_client_date ON quote(clientId,createdAt);
CREATE TABLE IF NOT EXISTS movement (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('income','expense')), concept TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK(amount > 0), date TEXT NOT NULL, createdAt TEXT NOT NULL,
  quoteNumber INTEGER UNIQUE REFERENCES quote(number)
);
CREATE INDEX IF NOT EXISTS movement_date ON movement(date);
