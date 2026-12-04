# Implementation Status

Last updated: 2026-12-04

## Repository and safety
- Dayora is an independent copy in kage049754/Dayora; upstream Shimizu019/Dayflow remains untouched.
- Work is isolated on dayora/critical-high-improvements; main is unchanged.
- Original MIT license and upstream attribution are retained.
- User-visible app name is Dayora. Android application ID com.dayflow.app and database name dayflow_db remain unchanged.
- npm package internal name remains dayflow.

## Implemented
- Week A/Week B rotating timetable with a configurable anchor date, per-class week pattern, current-week selection and A/B preview; existing classes migrate to Every week.
- Alternating-week class reminders are scheduled as dated notifications for the next 14 days; every-week classes retain weekly repeating reminders.
- Recurring task and event rules (daily, weekly, monthly, optional end date); completing a recurring task advances its next due date; schedule view expands event instances.
- Schema version 8 migration preserves existing records with non-recurring defaults; backup v2 includes recurrence metadata while v1 imports remain compatible.
- Automated recurrence date, monthly-anchor, end-date and recurring-notification tests; all passed in CI run 37.
- Versioned JSON backup export/validation/restore for core planner records.
- Backup v2 includes monthly budgets, timetable image metadata and bytes, OCR scans and OCR entries.
- Backup validation checks table/column allowlists, MIME types, size caps, base64 length, image metadata associations and SHA-256 checksums.
- Restore stages and verifies image files before the SQLite replacement transaction; old image files are cleaned after commit. Version-1 imports remain supported and preserve newer tables/media.
- Settings includes export/import and version-aware destructive confirmation.
- Monthly overall/category budgets, Wallet UI, spending calculations and schema version 7 migration.
- 15 Node tests for backup validation and budget calculations.
- 6 Python/SQLite tests for migration schema constraints, uniqueness and index.
- CI runs Node tests, Python tests, typecheck, lint, web build and Android debug APK build.
- Visible branding changed to Dayora.

## Latest CI and APK evidence
- CI run 37 for rotating timetable commit `9ced8b0aa2ded755a8e854fe2a01f34dcc3c8256` passed: 8 Python migration tests, Node tests, TypeScript typecheck, Oxlint, Vite production build, Android Gradle debug APK build and notification manifest checks. https://github.com/kage049754/Dayora/actions/runs/47262489469
- Android artifact ID 15807217392 (37,233,573 bytes); ZIP SHA-256 `e295d28f2acf956525dab64fb7cd304a4d2914b32d175c65114ecef5511fd721`; extracted APK SHA-256 `1aae8b3f4db1f48d0110073c206fdd42ebfa5026fb4063bd8562eb7254c4ddfa`.
- APK static verification: valid ZIP/APK archive; package `com.dayflow.app`, versionCode 7/versionName 1.0.6, minSdk 24/targetSdk 36; 13 DEX files; native libraries for arm64-v8a, armeabi-v7a, x86 and x86_64. This is not emulator/device execution.
- Web artifact ID 15807752854; uploaded successfully.
- Baseline CI run 35 passed before the rotating timetable changes: https://github.com/kage049754/Dayora/actions/runs/47261122362. It passed 23 Node tests, 7 Python migration tests, typecheck, lint, Vite build, Android debug APK build and APK manifest/architecture checks.
- Baseline debug APK artifact ID 15806441878; SHA-256 `a6c3ad22922bbcab9f081d76a2af87703bff5bd5b4a72d9b383f901e97b84e53`. Static APK checks only; no emulator or physical-device test.
- CI run 38 failed before any jobs were created. The APK verification shell block was corrupted by the previous edit; this commit replaces the complete workflow file with a clean block. Rerun required.
- Baseline CI run 30 passed before recurrence changes: https://github.com/kage049754/Dayora/actions/runs/47156153734. CI run 32: Android web build and Capacitor sync passed; Android APK build was still running when the web test job failed. Web test failures: notification planner test could not resolve the `@/` alias in Node; weekly task advancement used the current date instead of the original anchor. Fix commit addresses both.
- Latest successful workflow: https://github.com/kage049754/Dayora/actions/runs/47152143171
- Node tests: 15 passed, 0 failed.
- Python migration tests: 6 passed.
- TypeScript typecheck, Oxlint and Vite production build passed.
- Android Gradle build log: BUILD SUCCESSFUL in 2m 4s.
- Android debug APK artifact ID 15751040317; ZIP size 37,160,008 bytes; ZIP integrity passed.
- Extracted APK size 66,931,626 bytes; Android package identified; 12 DEX files; native libraries for arm64-v8a, armeabi-v7a, x86 and x86_64.
- APK SHA-256: bc90827494caef33f13d0e67ef40ddb55e2aa58d55e0e65635988db51a41630c.
- APK artifact: https://github.com/kage049754/Dayora/actions/runs/47152143171/artifacts/15751040317
- Web artifact: https://github.com/kage049754/Dayora/actions/runs/47152143171/artifacts/15749681033

## Verification boundaries
- CI confirms automated tests, typecheck, lint, web build, Android debug build and APK archive integrity.
- Tests do not exercise real Capacitor Filesystem operations or a full SQLite backup-restore transaction/rollback.
- No emulator or physical-device install/runtime test has been performed.
- APK package metadata was decoded from the binary Android manifest; signature certificate has not yet been inspected with apksigner.
- No owner-controlled production release keystore or signing secrets are configured.

## Remaining gaps
- Physical Android backup export/restore, cancellation, large-file and rollback testing.
- Spending reports and dashboard summaries.
- Offline/restart persistence, safe-area, accessibility and physical-device checks.
- CSV export, cross-module search, activity-log retention, bundled fonts and favicon.
- Non-fatal CI warnings: large Vite chunk, Gradle flatDir, Node 20 action deprecation and Node package deprecations.
