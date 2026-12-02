import { copyFileSync, mkdirSync } from 'node:fs';
import { defineConfig } from 'vite';

// Used by the test pages (test/pouchdb-suite, test/bench) and Vitest.
// Apps using the adapter need the same two settings in their own config;
// see the README.

// jeep-sqlite (the plugin's web implementation) loads sql.js's WebAssembly
// binary from /assets/sql-wasm.wasm. Copy it into the public dir. (In the
// `config` hook: Vite lists public files when the server starts, so a copy
// made later isn't served until the next run.)
export function copySqlWasm() {
  return {
    name: 'copy-sql-wasm',
    config() {
      mkdirSync('test/public/assets', { recursive: true });
      copyFileSync('node_modules/sql.js/dist/sql-wasm.wasm', 'test/public/assets/sql-wasm.wasm');
    },
  };
}

// Some CommonJS dependencies (e.g. `immediate`, used by
// @neighbourhoodie/websql) reference Node's `global`.
export const define = { global: 'globalThis' };

export default defineConfig({
  define,
  publicDir: 'test/public',
  plugins: [copySqlWasm()],
});
