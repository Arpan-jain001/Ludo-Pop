// Run before EAS installs dependencies. Local offline builds remain available.
const profile = process.env.EAS_BUILD_PROFILE
if (profile === 'preview' || profile === 'production') {
  const checks = {
    EXPO_PUBLIC_API_URL: /^https:\/\/[a-z0-9.-]+(:\d+)?\/*$/i,
    EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: /^[\w-]+\.apps\.googleusercontent\.com$/,
    EXPO_PUBLIC_FIREBASE_API_KEY: /^\S+$/,
  }
  const invalid = Object.keys(checks).filter(name => !checks[name].test(process.env[name] || ''))
  if (invalid.length) {
    throw new Error(`Missing or invalid EAS ${profile} settings: ${invalid.join(', ')}. Check APK_BUILD_GUIDE.md.`)
  }
}
