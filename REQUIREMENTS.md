# Requirements

- Use Windows PowerShell, Node 24 (tested with 24.12.0), npm 11 and Git for source control. The supplied directory had no Git metadata.
- Install dependencies independently in `backend` and `frontend` using `npm ci`. Use the lockfiles. Set aside space for the MongoDB binary, Chrome tests and Android build caches.
- Production uses one Node process, TLS termination, WebSocket upgrades and an Atlas replica set. Local tests use mongodb-memory-server with a single node and no Redis. Standalone MongoDB cannot commit the result transactions.
- Frontend versions are Expo 58.1.3, React Native 0.88.2, React and React DOM 19.3.0. Match Expo Go to SDK 58. Use a signed Android build to test Google.
- For local native compilation install JDK 17, Android Studio, Android SDK Platform 37, Build Tools 37.0.0, platform-tools and NDK 27.1.12297006. These versions come from the installed React Native Gradle catalog. Confirm JAVA_HOME, ANDROID_HOME and PATH.
- EAS builds need the correct existing Expo project, account and signing credentials. Production tests require a Play Console account, a test track and representative phones.

```powershell
node --version
npm --version
java -version
adb devices
Get-ChildItem "$env:ANDROID_HOME\platforms"
Get-PSDrive C,E
```
