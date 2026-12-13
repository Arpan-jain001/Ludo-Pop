# Ludo Pop for Android

The Expo app runs two games from local HTML inside a React Native WebView. A Node service runs online matches and stores data in MongoDB. The Android package is `in.arpanjain.ludopop`. The existing Expo slug and Firebase project are unchanged.

## Start on Windows

Use Node 24, PowerShell and two terminals. Start in the extracted root. Only create environment files if missing.

```powershell
Set-Location E:\LudoPop\backend
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm run start:local
```

This command uses a temporary MongoDB replica set and ignores the Atlas URI. The first run downloads MongoDB. Stop with Ctrl+C. For persistent storage follow [Atlas setup](MONGODB_SETUP.md) and run `npm start` instead. Back up and [migrate](MIGRATION_GUIDE.md) any previous SQLite data before switching.

```powershell
Set-Location E:\LudoPop\frontend
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
ipconfig
notepad .env
npm start -- --clear
```

Set `EXPO_PUBLIC_API_URL` to the server origin, for example `http://192.168.1.20:8080` on trusted development Wi-Fi. Use your PC IPv4 address. Check `/ready` in the phone browser. Open the QR code in Expo Go for SDK 58. Use HTTPS if cleartext is unavailable. Leaving the URL empty enables just local modes. Expo Go must load the Metro bundle first. Installed release builds embed it.

## Verify

```powershell
Set-Location E:\LudoPop\backend
npm test
Set-Location ..\frontend
npm test
npx tsc --noEmit
npx expo install --check
npx expo-doctor
npm run test:browser
npm run preview:bundle
Set-Location ..\backend
npm run test:browser
```

Chrome is required for browser checks. The backend tests use isolated replica sets and never use your Atlas URI. See [test results](TEST_REPORT.md) and [performance](PERFORMANCE_REPORT.md).

## Reference

- [Requirements](REQUIREMENTS.md), [environment](ENV_SETUP.md), [Google login](FIREBASE_SETUP.md)
- [Features](FEATURES.md), [architecture](ARCHITECTURE.md), [HTTP](API_DOCUMENTATION.md), [WebSocket](SOCKET_EVENTS.md)
- [Deployment and launch gates](DEPLOYMENT.md), [Android builds](APK_BUILD_GUIDE.md), [Play Store](PLAY_STORE_GUIDE.md), [changes](CHANGELOG.md)

Keep local secrets and backups outside distribution archives. This source delivery has no signing credentials, databases, installed packages or compiled APK/AAB.
