# Implementation Status

Last updated: 2026-12-03

## Repository and safety
- Dayora is an independent copy in `kage049754/Dayora`; the upstream `Shimizu019/Dayflow` repository remains unchanged.
- Improvement work is isolated on `dayora/critical-high-improvements`; `main` has not been modified.
- Original MIT license and upstream attribution are retained.
- Android application ID remains `com.dayflow.app` to avoid changing installed-app identity or stranding existing local data. The visible application label is Dayora.

## Completed in this branch
- Added `src/database/backupService.ts` with a versioned JSON format, table/column allow-list validation, and transactional replacement restore for expenses, savings goals, tasks, schedule activities, weekly classes, application preferences and activity history.
- Connected JSON export/import to Settings, including a destructive restore confirmation and a database reload after restore.
- Added GitHub Actions checks for TypeScript, lint, web production build and Android debug APK generation.
- Updated visible app branding to Dayora while preserving the Android application ID.
- Confirmed the database already contains versioned schema migrations (current schema version 6). The initial audit's statement that migrations were absent was incorrect.
- CI run 47144222650 passed both web and Android jobs. Web typecheck, lint and production build passed; Android SDK setup, web build, Capacitor sync and `gradle assembleDebug` passed.
- Downloaded Android artifact 15745409261 (`dayora-debug-apk`), confirmed the ZIP integrity, APK structure, DEX payloads and APK v2 signing block. The APK is a debug build, not a production release.

## Verification
- Latest successful workflow: https://github.com/kage049754/Dayora/actions/runs/47144222650
- APK artifact: https://github.com/kage049754/Dayora/actions/runs/47144222650/artifacts/15745409261
- Web distribution artifact: https://github.com/kage049754/Dayora/actions/runs/47144222650/artifacts/15746071424
- Downloaded APK SHA-256: `231178b0ff0f7174004dae72cff5969aa01892ed827edbbe4d57495ea8cd5a4b`.
- No physical Android device install or runtime test has been performed.
- Release signing is not configured with an owner-controlled keystore. No signing secrets have been added.

## Known limitations and remaining work
- Backup currently excludes timetable photo binaries and OCR scan tables; the Settings screen states this explicitly.
- Backup/restore passed build checks only and still needs Android runtime/recovery testing.
- Local notifications, recurring tasks/events, monthly/category budgets and reports, and alternating/rotating timetables are not implemented yet.
- The web build reports a large-chunk advisory (>500 kB); production build still succeeds.
- GitHub Actions emits a Node 20 deprecation advisory for some pinned third-party actions; update action versions after compatibility review.
