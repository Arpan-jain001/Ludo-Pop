# Firebase Google login

1. Open your existing Firebase project `ludo-pop-99522`. In Authentication enable Google, select the support email and save. In project settings check the Android registration for `in.arpanjain.ludopop` and the project's Web app. Keep the existing project IDs.
2. Identify the certificates used for the actual builds. In `frontend` run the following. The debug command only applies if the local debug keystore exists. The second command prompts for a keystore location and password. Never paste a password into a command, log or ticket.

```powershell
Set-Location E:\LudoPop\frontend
if (Test-Path "$HOME\.android\debug.keystore") {
  keytool -list -v -alias androiddebugkey -keystore "$HOME\.android\debug.keystore"
}
$keyPath = Read-Host 'Path to an existing signing keystore'
keytool -list -v -keystore $keyPath
npx eas-cli@latest credentials --platform android
```

3. Inspect the existing EAS credentials without replacing them. Record SHA-1 and SHA-256 for development and preview. For a Play-installed app use the **app signing** certificate from Play Console. Register all applicable fingerprints in Firebase under the correct Android app. Confirm the package and certificate combinations are present as Android OAuth clients.
4. In Google Cloud credentials for that project copy the **Web application OAuth client ID**. In the Firebase Web app settings get the Web API key, domain and app ID. Configure [both environments](ENV_SETUP.md). Never put an OAuth client secret or Admin key in the app.
5. Use an HTTPS API and a [development or preview build](APK_BUILD_GUIDE.md). The native module is autolinked. The project exchanges Google tokens through Firebase Auth REST and does not require bundling a service account. Expo Go retains guest play.
6. Test a new and returning test user. Check nickname collisions, restart, token renewal, World standings, history, logout and account deletion. Sign in again just before deleting a dedicated test user. Check Firebase and MongoDB independently after removal.

The server verifies RS256 signatures against Google's remote public keys and checks issuer, audience, time, subject, provider and verified email. Firebase account deletion leaves the underlying Google account intact. References include [Firebase token checks](https://firebase.google.com/docs/auth/admin/verify-id-tokens), [Auth REST](https://firebase.google.com/docs/reference/rest/auth) and [Expo Google login](https://docs.expo.dev/guides/google-authentication/).
