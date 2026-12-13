# Environment setup

```powershell
Set-Location E:\LudoPop
foreach ($folder in 'backend','frontend') {
  if (!(Test-Path "$folder\.env")) { Copy-Item "$folder\.env.example" "$folder\.env" }
}
notepad backend\.env
notepad frontend\.env
```

## Backend

| Key | Value |
|---|---|
| PORT | 8080 locally, use the deployment port on Render |
| NODE_ENV | development or production |
| MONGODB_URI | Private Atlas SRV URI with an explicit database name. Required for persistent startup |
| FIREBASE_PROJECT_ID | ludo-pop-99522 |
| FIREBASE_API_KEY | Firebase Web API key used for account deletion |
| FIREBASE_AUTH_DOMAIN | ludo-pop-99522.firebaseapp.com |
| FIREBASE_APP_ID | Firebase Web app ID |
| ALLOWED_ORIGINS | Comma-separated exact origins, including the API origin used by the WebView. No trailing slash. Required HTTPS in production |
| LOG_LEVEL | info, or error to silence startup info |

Production requires the Firebase values, approved origins and Atlas TLS. Development supports guest play with the project ID. A legacy DB_FILE is only used by the migration CLI. Node process variables take precedence over files. Server errors omit connection strings and request bodies.

## Frontend

| Key | Value |
|---|---|
| EXPO_PUBLIC_API_URL | HTTPS origin only, no /api path. Development accepts HTTP. Empty or invalid disables online play |
| EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID | Web OAuth client ID for native Google login |
| EXPO_PUBLIC_FIREBASE_API_KEY | Firebase Web API key in the same project |

All EXPO_PUBLIC values are readable in the installed app. Never copy an Atlas URI, service account JSON, refresh token or signing key here. Missing OAuth configuration leaves guest play available. Restart Metro after edits. Rebuild native packages for release changes. See [EAS variables](APK_BUILD_GUIDE.md).
