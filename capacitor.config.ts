/**
 * Capacitor Android Wrapper Configuration for Aura
 * Used automatically by GitHub Actions (.github/workflows/build-android-apk.yml)
 * to build the installable Aura.apk without requiring Android Studio locally.
 *
 * Manual local build (requires Node.js, JDK 21, and Android Studio):
 *   npm install --no-save @capacitor/core@7 @capacitor/cli@7 @capacitor/android@7
 *   npm run build
 *   npx cap add android
 *   npx cap sync android
 *   npx cap open android
 */
const config = {
  appId: 'com.mohannadgamal.aura',
  appName: 'Aura',
  webDir: 'dist',
  backgroundColor: '#090B12',
  android: {
    allowMixedContent: true,
    backgroundColor: '#090B12',
    captureInput: true,
    webContentsDebuggingEnabled: false,
    buildOptions: {
      releaseType: 'APK',
    },
  },
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 0,
      launchAutoHide: true,
      backgroundColor: '#121318',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#121318',
    },
  },
};

export default config;
