# One-instance deployment on Render

1. Prepare a private repository under your control. Review ignored files and remove all secrets, database files and backups from any upload. This delivery did not publish or push code.
2. Create a Render Web Service from your approved repository. Use root directory `backend`, Node 24, build command `npm ci --omit=dev`, start command `npm start`. Alternatively use the included backend Dockerfile. Production does not require a persistent SQLite disk.
3. Keep one active instance. Prevent overlapping writers during cutover. The in-memory queue and timers are single-owner. Select a service plan with suitable availability. Add the service's outbound IPs to the dedicated Atlas allowlist.
4. Add the production [environment](ENV_SETUP.md) in the service settings. Use the provided PORT. Include the public HTTPS origin in ALLOWED_ORIGINS. Use a private MongoDB secret and a dedicated database user. Terminate TLS at a trusted proxy that sets X-Forwarded-Proto and sanitizes forwarding headers. Prevent direct access to the Node port.
5. Set `/ready` for readiness. Route [WebSocket upgrades](https://render.com/docs/websocket) at `/live`. Set the frontend origin to the same public HTTPS origin and rebuild. Confirm production HTTP is rejected and the public certificate is valid.
6. Verify with a staging service before promoting it. Use one browser or device per player.

```powershell
$origin = Read-Host 'HTTPS staging origin without a trailing slash'
Invoke-RestMethod "$origin/health"
Invoke-RestMethod "$origin/ready"
Invoke-RestMethod "$origin/api/account?game=global"
Start-Process "$origin/privacy"
```

## Production release checklist

- [ ] Verify Atlas access, connection pooling under load, indexes, migration totals and restore drill. Keep the old deployment and a consistent backup available.
- [ ] Use one writer. Test a restart during an active match, deployment drain, DNS failures, expired rooms, CORS, TLS, WSS and rate limits behind the actual proxy.
- [ ] Verify Google sign-in with each certificate, session renewal and deletion. Set an alert and recovery procedure for partial Firebase or MongoDB removal.
- [ ] Assign a moderator to review the reports collection before TTL expiry. Limit database access and provide support and account removal channels. Confirm privacy and retention wording with the operator.
- [ ] Measure on real phones and public networks. Load test queues and disconnect storms. Monitor readiness, errors, latency and pool pressure. Exclude authorization headers, messages, seat UUIDs and connection URIs from analytics.
- [ ] Verify signed preview APK and Play-distributed AAB, offline cold start, permissions, account controls, release notes, listings and staged rollback.

Stop or roll back on duplicate scoring, unexpected disconnects, inaccessible profiles or significant latency regressions. See [migration rollback](MIGRATION_GUIDE.md).
