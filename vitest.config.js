import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';
import { copySqlWasm, define } from './vite.config.js';

// Tests run in a real browser so @capacitor-community/sqlite uses its web
// implementation (jeep-sqlite + sql.js).
export default defineConfig({
  define,
  publicDir: 'test/public',
  plugins: [copySqlWasm()],
  test: {
    include: ['test/**/*.test.js'],
    setupFiles: ['test/setup.js'],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' }],
    },
  },
});
