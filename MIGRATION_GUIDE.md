# SQLite migration

The original SQLite server used Node's built-in SQLite library. Production code now imports Mongoose. SQLite is only read by the migration and fixture tooling. Legacy SQL definitions remain for compatibility.

1. Stop all old writers, including old deployment instances. Retain the original database, WAL and SHM together. Use the SQLite online backup made by this tool as the consistent restore image.
2. In PowerShell select the exact file. The path defaults to DB_FILE or game.sqlite. Every mode opens it read-only, creates a unique backup in backend/backups and runs integrity and schema checks. Keep backups private and copy one to protected storage.
3. Configure an empty staging replica set in the backend environment. Dry run never connects to MongoDB. Apply inserts missing keys in one transaction and verifies mapped fields before commit. Verify reads the target records and checks the source mappings. Connection initialization may create missing indexes.

```powershell
Set-Location E:\LudoPop\backend
npm ci
npm run migrate -- --dry-run .\game.sqlite
npm run migrate -- --apply .\game.sqlite
npm run migrate -- --verify .\game.sqlite
Get-ChildItem .\backups
```

4. Check counts, a profile, both boards and a recovered room before enabling traffic. Repeat against the intended Atlas target only after staging validation and a backup. Use identical input for retries. A changed existing record aborts instead of overwriting it. Verification checks the imported subset, not unrelated existing rows. Avoid replaying an old backup after users have changed or deleted profiles.
5. Profiles receive stable legacy player IDs. Finishes group by match key with exact places and rebuild totals. SQLite did not record historical finish timestamps or always retain seat counts. These remain unknown. Expired rooms remain in backup only. The server clears waiting World queues on restart so stale players cannot be matched. Active snapshots and Friends rooms use normal timeout rules.
6. On a failed import, leave the old service offline until rollback is decided. For rollback point the previous server version at a separate copy of the backup. Preserve the failed target for investigation. If new games have been played since cutover, reconcile those writes before any rollback.

The importer targets modest local databases like this project's. It builds a plan in memory and uses one transaction. Large imports need a rehearsed batch strategy. No command deletes the original SQLite file.
