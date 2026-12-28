/**
 * Capacitor Android Wrapper Configuration for Aura
 * Ready for optional native Android APK / AAB packaging without affecting the Vite PWA build.
 *
 * Setup steps (run in a local terminal with Node.js & Android Studio installed):
 *   npm install -D @capacitor/cli
 *   npm install @capacitor/core @capacitor/android
 *   npm run build
 *   npx cap add android
 *   npx cap sync android
 *   npx cap open android
 */
const config = {
  appId: 'com.mohannadgamal.aura',
  appName: 'Aura',
  webDir: 'dist',
  bundledWebRuntime: false,
  backgroundColor: '#090B12',
  android: {
    allowMixedContent: true,
    backgroundColor: '#090B12',
    buildOptions: {
      releaseType: 'APK',
    },
  },
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: '#090B12',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#090B12',
    },
  },
};

export default config;
