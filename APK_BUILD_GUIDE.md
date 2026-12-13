# Android build and device guide

## Prepare

Use the existing Expo project. Check linkage before running build commands. If the source copy has no EAS project ID, verify ownership and link to the existing project in EAS when prompted. Avoid creating a duplicate. Back up credentials securely. Do not replace an existing signing key.

```powershell
Set-Location E:\LudoPop\frontend
npm ci
npm test
npx tsc --noEmit
npx expo-doctor
npx expo install --check
npx expo export --platform android
npx eas-cli@latest login
npx eas-cli@latest whoami
npx eas-cli@latest project:info
```

Expo prebuild generates native source. In a disposable copy after `npm ci` run `npx expo prebuild --platform android --no-install`. Check the generated AndroidManifest.xml, app/build.gradle, foreground launcher and splash resources. Avoid prebuilding over hand-edited native code. Inspect the final merged release manifest as well.

## Configure EAS

The mobile app reads its settings at build time. The local `frontend/.env` is excluded by `.easignore`. Set all three public values in the EAS environment used by the build. Preview and production check them before dependency installation. For the deployed Render service use `https://ludo-pop.onrender.com` as the origin. Rebuild and install the new APK after changing settings.

Use the [Expo environment manager](https://docs.expo.dev/eas/environment-variables/manage/) or the commands below. Inspect existing values and only set missing or intentionally changed public values. Repeat with development, preview and production and the correct endpoint for each.

```powershell
$profile = 'preview'
npx eas-cli@latest env:list --environment $profile
$api = Read-Host 'HTTPS API origin'
$client = Read-Host 'Web OAuth client ID'
$webKey = Read-Host 'Firebase Web API key'
npx eas-cli@latest env:set --environment $profile --name EXPO_PUBLIC_API_URL --value $api --visibility plaintext
npx eas-cli@latest env:set --environment $profile --name EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID --value $client --visibility plaintext
npx eas-cli@latest env:set --environment $profile --name EXPO_PUBLIC_FIREBASE_API_KEY --value $webKey --visibility plaintext
```

## Build intentionally

The following commands send project sources to EAS. Run only when ready. Use the existing signing configuration. Select one profile for each build. The post-install script regenerates the WebView bundle.

```powershell
npx eas-cli@latest build --platform android --profile development
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform android --profile production
```

Development uses expo-dev-client. Run `npm run bundle` then `npx expo start --dev-client`. Preview creates an internal [installable APK](https://docs.expo.dev/build-reference/apk/). Production creates an AAB using remote version management. Use the Play internal track for installed AAB testing.

## Physical device

1. Use a dedicated Android test device with USB debugging enabled and approve only your computer. Download the signed preview APK and check its source.
2. Run the following on Windows. Do not uninstall or clear a user's app to resolve a signing mismatch.

```powershell
adb devices
$apk = Read-Host 'Full path to preview APK'
adb install -r $apk
adb shell monkey -p in.arpanjain.ludopop 1
adb shell dumpsys gfxinfo in.arpanjain.ludopop framestats
```

3. Launch offline in airplane mode and play both local modes. Re-enable connectivity. On two to four phones check creation, copy/share, World matching, chat mute and block, rotation of seats, timed moves, backgrounding, recovery before 45 seconds, CPU takeover later, rankings and PNG sharing. Check small screens, keyboard, Back, safe areas, vibration, audio and memory after repeated games.
4. Check Google login, refresh, logout, signed-in history and deletion with disposable accounts. Follow [Firebase setup](FIREBASE_SETUP.md).
