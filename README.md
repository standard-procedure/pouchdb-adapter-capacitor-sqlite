# pouchdb-adapter-capacitor-sqlite

A [PouchDB](https://pouchdb.com) adapter that stores data in SQLite on iOS,
Android and the web, through
[`@capacitor-community/sqlite`](https://github.com/capacitor-community/sqlite).

On iOS and Android, PouchDB's usual IndexedDB storage lives inside the web
view, where it is subject to size limits and can be cleared by the operating
system. This adapter keeps the data in a native SQLite database instead.

> **Status: early.** It passes PouchDB's own integration suite on the iOS
> simulator, Android emulator and Chromium, and is being proven in a few
> apps before an npm release. Install it from GitHub for now.

## How it works

PouchDB's WebSQL adapter core (`pouchdb-adapter-websql-core`) does the
PouchDB work in SQL. [`@neighbourhoodie/websql`](https://github.com/neighbourhoodie/node-websql)
turns its WebSQL calls into batches of statements. This package runs those
statements through the Capacitor plugin. It is the same design as PouchDB's
own `pouchdb-adapter-nodesqlite`.

Every plugin call crosses the native bridge, so the adapter cuts down the
number of calls:

* runs of single-row `INSERT`s go as one `executeSet` call;
* runs of identical `SELECT`s (such as per-document lookups) go as one query;
* the revision lookups at the start of each replication batch go as one
  `WHERE id IN (…)` query.

If a batched call fails, the statements are replayed one at a time, so
results and errors are the same as without batching.

## Requirements

* PouchDB 9.0.0 (`pouchdb-browser` or `pouchdb-core`).
* Capacitor 8 or 9, with `@capacitor-community/sqlite` 8.1.1 or later.
  (On Capacitor 9, `cap sync` warns that the plugin was built for Capacitor
  8. It works.)

## Installation

```sh
npm install github:standard-procedure/pouchdb-adapter-capacitor-sqlite#v0.1.0
npm install @capacitor-community/sqlite events
npx cap sync
```

The adapter uses PouchDB's internal packages, which must be **exactly** the
same version as PouchDB itself. They don't follow semver, so pin them all:

```json
"pouchdb-browser": "9.0.0",
"pouchdb-adapter-utils": "9.0.0",
"pouchdb-binary-utils": "9.0.0",
"pouchdb-errors": "9.0.0",
"pouchdb-json": "9.0.0",
"pouchdb-merge": "9.0.0",
"pouchdb-utils": "9.0.0"
```

### Bundler settings

Some of the CommonJS dependencies use Node's `global` and `events`. With
Vite:

```js
// vite.config.js
export default defineConfig({
  define: { global: 'globalThis' },
});
```

and add the `events` package (above).

### Running in a browser

In a browser (`ionic serve`, or a web build of the app) the plugin uses
[`jeep-sqlite`](https://github.com/jepiqueau/jeep-sqlite), which runs SQLite
compiled to WebAssembly and saves it to IndexedDB. That needs:

* `jeep-sqlite` and `sql.js` installed. Pin `sql.js` to the version
  `jeep-sqlite` was built against (`sql.js@1.11.0` for `jeep-sqlite` 2.8),
  or the WebAssembly file fails to load and the app hangs.
* `node_modules/sql.js/dist/sql-wasm.wasm` served at `/assets/sql-wasm.wasm`.
  With Vite, copy it into the public folder before the server starts:

  ```js
  // vite.config.js
  import { copyFileSync, mkdirSync } from 'node:fs';
  import { defineConfig } from 'vite';

  function copySqlWasm(publicDir = 'public') {
    return {
      name: 'copy-sql-wasm',
      config() {
        mkdirSync(`${publicDir}/assets`, { recursive: true });
        copyFileSync('node_modules/sql.js/dist/sql-wasm.wasm', `${publicDir}/assets/sql-wasm.wasm`);
      },
    };
  }

  export default defineConfig({
    define: { global: 'globalThis' },
    plugins: [copySqlWasm()],
  });
  ```

  Use your project's public folder (for example `src/public` if Vite's
  `root` is `src`), and add the copied file to `.gitignore`.
* a `<jeep-sqlite>` element and `initWebStore()` before opening databases
  (see below).

On iOS and Android none of this is used.

## Usage

```js
import { Capacitor } from '@capacitor/core';
import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite';
import PouchDB from 'pouchdb-browser';
import {
  ADAPTER_NAME,
  capacitorSQLiteAdapter,
} from '@standard-procedure/pouchdb-adapter-capacitor-sqlite';

const sqlite = new SQLiteConnection(CapacitorSQLite);

// Browser only: start jeep-sqlite.
if (!Capacitor.isNativePlatform()) {
  const { defineCustomElements } = await import('jeep-sqlite/loader');
  defineCustomElements(window);
  document.body.appendChild(document.createElement('jeep-sqlite'));
  await customElements.whenDefined('jeep-sqlite');
  await sqlite.initWebStore();
}

PouchDB.plugin(capacitorSQLiteAdapter(sqlite));

const db = new PouchDB('site-data', { adapter: ADAPTER_NAME });
```

`ADAPTER_NAME` is `'capacitor-sqlite'`. Each PouchDB database is a separate
SQLite file, `<name>SQLite.db`.

Pass in the app's own `SQLiteConnection` if it uses the plugin directly too:
the plugin allows only one connection per database name.

### Options

```js
capacitorSQLiteAdapter(sqlite, {
  batchInserts: true, // runs of single-row INSERTs as one executeSet call
  batchSelects: true, // runs of identical SELECTs as one UNION ALL query
});
```

Both default to `true`. They only reduce native bridge calls. Switch one off
if a platform's SQLite behaves differently with it, for example
`batchSelects: Capacitor.getPlatform() !== 'android'`.

### Replication

Use a bigger `batch_size` for the first sync of a large database:

```js
await PouchDB.replicate(remote, db, { batch_size: 500 });
```

On the test simulators this cuts a 5,000-document sync by a third on iOS and
by half on Android. PouchDB keeps up to 10 batches in memory, so for
databases with large documents or attachments use 100–200.

## Performance

5,000 documents of about 1 KB, median of 3 runs, in ms. iOS simulator
(iPhone 16e) and Android emulator, debug builds. Real phones are slower
overall, but the comparison holds.

| | iOS: this adapter | iOS: IndexedDB | Android: this adapter | Android: IndexedDB |
|---|---|---|---|---|
| `bulkDocs`, 5,000 docs | 593 | 386 | 701 | 662 |
| `allDocs` with `include_docs` | 50 | 46 | 229 | 188 |
| 200 `put`s, one at a time | 301 | 77 | 443 | 112 |
| Replicate 5,000 from CouchDB | 1,545 | 1,241 | 2,498 | 2,637 |
| … with `batch_size: 500` | 1,053 | 923 | 1,276 | 1,477 |

Single `put`s are slower (5 bridge calls each, about 1.5–2 ms), which is fine
for user edits. Long pauses on the main thread are shorter than IndexedDB's.

## Known issues

* `destroy()` drops the tables but leaves the empty SQLite file behind
  (this is how the WebSQL core works).
* The iOS plugin cuts bound strings short at the first NUL character. The
  adapter escapes U+0000–U+0002 to work around it; this is transparent to
  apps.
* When iOS or Android reloads the web view, the native connections stay
  open. The adapter closes and reopens them as needed.

## Development

```sh
npm install
npm test                      # unit tests, in headless Chromium
npm run couchdb               # start the throwaway CouchDB (Docker, port 5985)
npm run test:pouchdb          # PouchDB's integration suite, in Chromium
npm run test:pouchdb -- --device=ios      # …on the booted iOS simulator
npm run test:pouchdb -- --device=android  # …on the running Android emulator
npm run test:pouchdb -- --bench [--device=ios|android] [--runs=3] [--batchSizes=100,500]
```

All the runner's options are listed at the top of
`test/pouchdb-suite/run.mjs`. Device runs install a small test app
(`test/app`, app id `com.standardprocedure.pouchdbadaptertest`) that loads
the test page from the runner, so the booted simulator or emulator needs
nothing else. Run the suite on all three platforms after upgrading PouchDB,
Capacitor or the plugin.

Expected results: 1,417 passed, 2 failed and 21 skipped on each platform.
The 2 failures test a PouchDB feature added after 9.0.0
(see `test/pouchdb-suite/known-failures.json`).

### Copied code

* `vendor/pouchdb-adapter-websql-core` is PouchDB's WebSQL adapter core,
  which isn't published to npm at a version that works with PouchDB 9.
* `test/pouchdb-suite/upstream` is PouchDB's own integration suite.

Both are unmodified copies; each folder's `VENDORED.md` records the
upstream commit and how to update it.

## Licence

MIT, see `LICENSE`. The copied PouchDB code in `vendor/` and
`test/pouchdb-suite/upstream/` keeps its Apache-2.0 licence (see the
`LICENSE` file in each folder).
