CREATE TABLE IF NOT EXISTS playtests (
  id TEXT PRIMARY KEY,
  received INTEGER NOT NULL,
  payload TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS playtests_time ON playtests(received);
