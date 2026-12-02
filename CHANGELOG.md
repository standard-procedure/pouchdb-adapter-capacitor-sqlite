# Changelog

## 0.1.0 (unreleased)

First version, extracted from the spike that proved it.

* PouchDB adapter `capacitor-sqlite`, built on PouchDB's WebSQL adapter core
  (copied from PouchDB master at `f1212d0`) and `@neighbourhoodie/websql`.
* Batching to cut native bridge calls: single-row INSERTs via `executeSet`,
  identical SELECTs combined into one query, and revision lookups for
  `revsDiff`/`bulkGet` in one `WHERE id IN (…)` query. `batchInserts` and
  `batchSelects` options to switch the first two off.
* Works around the iOS plugin cutting strings short at NUL characters.
* Reopens databases whose native connections survived a web view reload.
* PouchDB's integration suite, run in Chromium and on the iOS simulator and
  Android emulator, plus a benchmark against IndexedDB.
