# Play Console release

1. Confirm ownership of `in.arpanjain.ludopop`, the existing app listing, upload key and Play App Signing key. Check the next unused version code and the signing fingerprints. Follow the [build guide](APK_BUILD_GUIDE.md).
2. From PowerShell start the intended release only after approval.

```powershell
Set-Location E:\LudoPop\frontend
npm test
npx eas-cli@latest build --platform android --profile production
Start-Process 'https://play.google.com/console'
```

3. Download the AAB securely. In the correct Play Console application create an internal test release, upload the bundle, review warnings, add release notes and select authorized testers. Use [Google's release instructions](https://support.google.com/googleplay/android-developer/answer/9859348) for the current screens.
4. Register the Play signing certificate in Firebase. Install from the tester link. Verify online authentication, offline cold launch, results, reporting, account deletion and upgrade from a prior signed build. Review pre-launch reports and final permissions.
5. Prepare the existing assets/play-store.png, phone screenshots and accurate listing text. Complete applicable content rating, app access, audience, ads, data safety, privacy and account deletion declarations. Supply working public policy and removal URLs, a real support address and moderation coverage. Review current target API and testing eligibility in your console.
6. Resolve outstanding console checks. After release approval, choose a staged rollout, monitor crashes, ANRs and server health, and halt if major regressions appear. No release was submitted by this work.
