# MongoDB Atlas setup

1. Sign in to [Atlas](https://www.mongodb.com/docs/atlas/getting-started/). Create or select a project and deploy a cluster near your backend. Use separate development, staging and production databases.
2. Under Database Access create an application user with readWrite limited to the intended database. Save the password securely. Under Network Access allow your current development IP and the hosting service's documented outbound IPs as applicable. Avoid unrestricted access.
3. Select Connect, Drivers, Node.js and copy the SRV URI into `backend/.env` only. Use a percent-encoded password. Put the database name between the host slash and query. A placeholder shape is `mongodb+srv://USER:PASSWORD@HOST/ludopop_stage?retryWrites=true&w=majority`.
4. Use a fresh staging database for the first [migration](MIGRATION_GUIDE.md). The server creates model indexes automatically without dropping custom indexes. Use a replica set supporting transactions.
5. Start the server, then use a second PowerShell window to check it.

```powershell
Set-Location E:\LudoPop\backend
notepad .env
npm start
```

```powershell
Invoke-RestMethod http://localhost:8080/health
Invoke-RestMethod http://localhost:8080/ready
Invoke-RestMethod 'http://localhost:8080/api/account?game=global'
```

If readiness fails, check DNS, IP access, database user rights, URI encoding and TLS. In Atlas inspect unique indexes and the Room expiresAt index. Test backups and restore to an isolated database before release. Do not use the production URI for experiments.
