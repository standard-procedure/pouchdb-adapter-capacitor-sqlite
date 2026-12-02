import type { CapacitorConfig } from '@capacitor/cli';

// A small Capacitor app used only to run the test suite and benchmark on
// the iOS simulator and Android emulator (npm run test:pouchdb --
// --device=ios|android). It isn't part of the published package.
const config: CapacitorConfig = {
  appId: 'com.standardprocedure.pouchdbadaptertest',
  appName: 'PouchDB SQLite Adapter Tests',
  webDir: 'test/app/www',
  ios: { path: 'test/app/ios' },
  android: { path: 'test/app/android' },
  plugins: {
    // The test pages hide the splash screen once they've loaded.
    SplashScreen: { launchAutoHide: false },
  },
};

// Device runs load the test page from the runner's Vite server.
if (process.env.CAP_SERVER_URL) {
  config.server = { url: process.env.CAP_SERVER_URL, cleartext: true };
}

// Benchmark runs turn off Capacitor's per-call logging, which otherwise
// dominates plugin call timings in debug builds.
if (process.env.CAP_LOGGING) {
  config.loggingBehavior = process.env.CAP_LOGGING as CapacitorConfig['loggingBehavior'];
}

export default config;
