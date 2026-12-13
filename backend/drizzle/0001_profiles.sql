CREATE TABLE profiles(uid TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE);
--> statement-breakpoint
CREATE TABLE finishes(matchkey TEXT NOT NULL, uid TEXT NOT NULL, game TEXT NOT NULL, place INTEGER NOT NULL, PRIMARY KEY(matchkey,uid));
--> statement-breakpoint
CREATE INDEX bygame ON finishes(game,uid,place);
