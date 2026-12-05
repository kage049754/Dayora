# Implementation Status

Last updated: 2026-12-06

## Repository and safety
- Dayora is an independent copy in kage049754/Dayora; upstream Shimizu019/Dayflow remains untouched.
- Work is isolated on dayora/critical-high-improvements; main is unchanged.
- Original MIT license and upstream attribution are retained.
- User-visible app name is Dayora. Android application ID com.dayflow.app and database name dayflow_db remain unchanged.
- npm package internal name remains dayflow.

## UI, notification and widget overhaul (2026-12-06)
- The shared interface now uses a forest-green and warm-paper design foundation with matching light and dark surfaces, updated card/border/shadow tokens, form styling, focus rings, mobile safe-area spacing and reduced-motion behavior.
- Primary navigation now directly exposes Home, Schedule, Tasks, Wallet and Savings. The shared header provides create, global search and Settings actions.
- Theme presets include Forest, Ocean, Sunset and Plum while retaining Light/Dark mode and font selection. Older saved accent colors are migrated to Forest automatically while preserving Light/Dark mode and font preferences.
- Added Dayora SVG branding for the app header and browser favicon, plus new native Android adaptive launcher artwork. Package ID and database identity were not changed.
- Added a native Android resizable home-screen widget. Its Capacitor bridge stores a summary in app-private preferences and updates widget instances. The summary includes the next class (or today's class/task counts), current-month spend/budget remainder and savings progress. It refreshes after planner state changes and monthly budget saves/deletes.
- Settings includes widget setup instructions, manual widget refresh and a test notification action. Existing local task, event and class reminders remain device-scheduled and do not require internet.
- Final module polish updates Wallet category visualization, timetable timeline indicators, timetable photo/OCR wording and empty-state accents to follow the Dayora brand and selected color theme.
- Latest CI run [47579221019](https://github.com/kage049754/Dayora/actions/runs/47579221019), commit `c7dcb105b0858c71a4a550f0f9f1e9dcf553356f`, passed both Android debug APK and web validation jobs. APK artifact ID `15957439336`; downloaded ZIP SHA-256 `dc71c74d07125cfa6985cca4c84f3fd4386e6f9f080bde80765ffbb6a361c344`; extracted APK SHA-256 `ac500e455d18cb40533e51a067ed0142ed90ec9ed23a2f5cf7d4737bc873dd01`; size 62,629,041 bytes; 14 DEX files; arm64-v8a/armeabi-v7a/x86/x86_64. `aapt` verified package `com.dayflow.app`, versionCode 8/versionName 1.0.7, SDK levels, Dayora label, notification permissions, widget receiver/provider and launcher resources. `apksigner` APK Signature Scheme v2 verification passed. Static APK inspection only; no emulator/physical-device execution.
- Incremented Android version to 1.0.7 / versionCode 8 and updated the CI manifest assertion. However, GitHub Actions debug signing certificates differ between independent builds; do not assume in-place upgrade compatibility. Export a local backup before replacing an existing installation. A stable owner-controlled keystore is still needed for reliable signed upgrades.
- Added an automatic migration for previously saved purple accent values; it changes only the accent to Forest and retains the user's mode and font settings. Theme editing follows the current saved preferences when the page is opened or updated.
- Renamed the remaining visible About Dayflow label to About Dayora.
- Physical-device verification is not complete: widget placement/resizing/tap, actual notification delivery, launcher icon rendering, TalkBack and full-screen interaction coverage still require a phone test.

## Implemented
- Week A/Week B rotating timetable with a configurable anchor date, per-class week pattern, current-week selection and A/B preview; existing classes migrate to Every week.
- Alternating-week class reminders are scheduled as dated notifications for the next 14 days; every-week classes retain weekly repeating reminders.
- Recurring task and event rules (daily, weekly, monthly, optional end date); completing a recurring task advances its next due date; schedule view expands event instances.
- Schema version 9 migration preserves existing records with non-recurring and Every-week defaults; backup v2 includes recurrence metadata, rotating class week types and timetable/OCR media while v1 imports remain compatible.
- Automated recurrence date, monthly-anchor, end-date and recurring-notification tests; all passed in CI run 37.
- Versioned JSON backup export/validation/restore for core planner records.
- Backup v2 includes monthly budgets, timetable image metadata and bytes, OCR scans and OCR entries.
- Backup validation checks table/column allowlists, MIME types, size caps, base64 length, image metadata associations and SHA-256 checksums.
- Restore stages and verifies image files before the SQLite replacement transaction; old image files are cleaned after commit. Version-1 imports remain supported and preserve newer tables/media.
- Settings includes export/import and version-aware destructive confirmation.
- Monthly overall/category budgets, Wallet UI, spending calculations and schema version 7 migration.
- Dashboard summary: today's classes (including the active A/B week), due-today tasks, monthly spending and remaining budget, and savings-goal progress; local-date calculations avoid UTC day-boundary errors.
- 43 Node tests for backup, budget calculations, recurrence, notifications, rotation and dashboard summaries; 8 Python/SQLite migration tests passed.
- CI runs Node tests, Python tests, typecheck, lint, web build and Android debug APK build.
- Visible branding changed to Dayora.

## Latest CI and APK evidence
- Latest CI run [47579221019](https://github.com/kage049754/Dayora/actions/runs/47579221019), commit `c7dcb105b0858c71a4a550f0f9f1e9dcf553356f`, passed both Android debug APK and web validation jobs. APK artifact ID `15957439336`; downloaded ZIP SHA-256 `dc71c74d07125cfa6985cca4c84f3fd4386e6f9f080bde80765ffbb6a361c344`; extracted APK SHA-256 `ac500e455d18cb40533e51a067ed0142ed90ec9ed23a2f5cf7d4737bc873dd01`; size 62,629,041 bytes; 14 DEX files; arm64-v8a/armeabi-v7a/x86/x86_64. `aapt` verified package `com.dayflow.app`, versionCode 8/versionName 1.0.7, SDK levels, Dayora label, notification permissions, widget receiver/provider and launcher resources. `apksigner` APK Signature Scheme v2 verification passed. Static APK inspection only; no emulator/physical-device execution.
- CI run 44 for CSV spending-report export fix, commit `8e46725564cb0f769e0efd4e248fa065fafd21e8`, passed both jobs: 49 Node tests, 8 Python/SQLite migration tests, TypeScript typecheck, Oxlint, Vite production build and Android Gradle debug APK build. https://github.com/kage049754/Dayora/actions/runs/47532000519
- Run 44 Android artifact ID 15937623031 (37,241,205-byte ZIP); downloaded and extracted successfully. APK SHA-256 `75486e481750c8a6e412eaa85d7ae5e5094a22ce55a21654dc15e5aab87d20be`; APK ZIP integrity passed; 13 DEX files and native libraries for arm64-v8a, armeabi-v7a, x86 and x86_64. Static artifact inspection only; no emulator/physical-device execution.
- CSV spending report handler was moved into Wallet component scope after run 43 caught a TypeScript error; run 44 passed the complete web and Android CI matrix.
- CI run 40 for dashboard commit `f5eecec73799aba89b8f06a44568640b7c581e4f` passed: 43 Node tests, 8 Python migration tests, typecheck, Oxlint, Vite production build, Android Gradle debug APK build, aapt package/permission/SDK checks, four-ABI checks and apksigner debug-signature verification. https://github.com/kage049754/Dayora/actions/runs/47264536704
- Android artifact ID 15807194546 (37,237,832 bytes); ZIP SHA-256 `9a2c5d7c95810aa1758a03ea01a444f3cdd61bdc380995ed2c4608b3ebf2242a`; extracted APK SHA-256 `c1541e9f5bbaee692998b307ee37bc516e36b35e89b4a70ceb3c8d6cfb2b1d7e`. ZIP and APK integrity checks passed after download.
- Web artifact ID 15807299290; uploaded successfully.
- CI run 37 for rotating timetable commit `9ced8b0aa2ded755a8e854fe2a01f34dcc3c8256` passed: 8 Python migration tests, Node tests, TypeScript typecheck, Oxlint, Vite production build, Android Gradle debug APK build and notification manifest checks. https://github.com/kage049754/Dayora/actions/runs/47262489469
- Android artifact ID 15807217392 (37,233,573 bytes); ZIP SHA-256 `e295d28f2acf956525dab64fb7cd304a4d2914b32d175c65114ecef5511fd721`; extracted APK SHA-256 `1aae8b3f4db1f48d0110073c206fdd42ebfa5026fb4063bd8562eb7254c4ddfa`.
- Previous version 1.0.7 build static verification: valid ZIP/APK archive; package `com.dayflow.app`, versionCode 8/versionName 1.0.7, minSdk 24/targetSdk 36; four ABIs. Superseded by latest run 47575359266 above.
- Web artifact ID 15807752854; uploaded successfully.
- Baseline CI run 35 passed before the rotating timetable changes: https://github.com/kage049754/Dayora/actions/runs/47261122362. It passed 23 Node tests, 7 Python migration tests, typecheck, lint, Vite build, Android debug APK build and APK manifest/architecture checks.
- Baseline debug APK artifact ID 15806441878; SHA-256 `a6c3ad22922bbcab9f081d76a2af87703bff5bd5b4a72d9b383f901e97b84e53`. Static APK checks only; no emulator or physical-device test.
- CI run 39 (attempt 2) passed after the APK verification workflow was repaired: https://github.com/kage049754/Dayora/actions/runs/47263361748. Web checks passed: 37 Node tests, 8 Python tests, typecheck, Oxlint and Vite production build. Android build, aapt manifest/package checks, all four ABI checks and apksigner verification passed.
- Run 39 APK artifact ID 15806634848; ZIP SHA-256 `2abeeba9de46dc9f154d047d580ee17955b07e61a2af7a19ef3f49ca2ebf0953`; extracted APK SHA-256 `a43d7d099274dd54e288fd91ae3d42dc9e3f7b8e19576ee4c8dbe1804b2c7c16`; 64 MB, 13 DEX files, arm64-v8a/armeabi-v7a/x86/x86_64. Package `com.dayflow.app`, version 1.0.6, minSdk 24, targetSdk 36, app label Dayora. APK Signature Scheme v2 verified; signer is Android Debug, certificate SHA-256 `323a2ce1323a370b588952a5288d28bff1b4e73bb7642822cf91e783849002a0`. This is a debug APK, not a production-signed release.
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
- CI confirms automated tests, typecheck, lint, web build, Android debug build, APK package/permission/ABI metadata and debug signature verification.
- Tests do not exercise real Capacitor Filesystem operations or a full SQLite backup-restore transaction/rollback.
- No emulator or physical-device install/runtime test has been performed.
- APK package metadata was decoded with aapt and the debug signature/certificate were verified with apksigner; production signing remains unconfigured.
- No stable owner-controlled signing keystore or signing secrets are configured. CI debug signer SHA-256 differs between runs 475751 (`3ccb53285c11a7b443f7f77d3f209655f41517b3d22e6c9c6366bfa9d4d3321e`) and 475753 (`1bbb94aaba74ba0f9ed8f010d13a2065fccbceb493e633520eb4c79203efdc13`); in-place upgrade compatibility is therefore not guaranteed.

## Remaining gaps
- Physical Android backup export/restore, cancellation, large-file and rollback testing.
- Physical Android CSV share/download behavior and budget interaction testing.
- Offline/restart persistence, widget/notification runtime, safe-area and accessibility checks on a physical Android device.
- Activity-log retention and locally bundled fonts.
- Non-fatal CI warnings: large Vite chunk, Gradle flatDir, Node 20 action deprecation and Node package deprecations.
