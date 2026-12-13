CREATE TABLE matches(code TEXT PRIMARY KEY, slot INTEGER UNIQUE, v INTEGER NOT NULL, data TEXT NOT NULL, touched INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX stale ON matches(touched);
