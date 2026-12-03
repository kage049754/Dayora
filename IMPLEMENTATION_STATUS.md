# Implementation Status

Last updated: 2026-12-04

## Repository and safety
- Dayora is an independent copy in `kage049754/Dayora`; upstream `Shimizu019/Dayflow` remains untouched.
- Active work is isolated on `dayora/critical-high-improvements`; `main` has not been modified.
- Original MIT license and upstream attribution are retained.
- User-visible app name is Dayora. Android application ID `com.dayflow.app` and database name `dayflow_db` remain unchanged to preserve app identity and local data.
- npm package's internal name remains `dayflow`; this is not the displayed app name.

## Implemented in this branch
- Added versioned JSON backup export/validation/restore for expenses, savings goals, tasks, schedule activities, weekly classes, preferences and activity history.
- Added Backup and Restore controls in Settings, including file import validation, destructive restore confirmation and a database reload.
- Added GitHub Actions web and Android debug APK workflows.
- Updated visible branding to Dayora.
- Confirmed versioned database migrations already existed; current schema is now version 7.
- Added `monthly_budgets` table and schema migration from earlier schema versions.
- Added local SQLite repository for monthly overall and category budgets.
- Added Wallet UI for Overall, Food & Drinks, Transport and Others monthly limits, showing spend, remaining amount and progress.
- Corrected the selected-month regular expression after review found over-escaping in the first implementation.

## CI and artifact verification
- Initial Android/web CI: [run 47144222650](https://github.com/kage049754/Dayora/actions/runs/47144222650) — both jobs passed.
- Monthly budget implementation before month-selector fix: [run 47145898875](https://github.com/kage049754/Dayora/actions/runs/47145898875) — web and Android jobs passed.
- Month-selector correction: [run 47146921288](https://github.com/kage049754/Dayora/actions/runs/47146921288) — both jobs passed.
- Web job passed npm install, TypeScript typecheck, Oxlint and Vite production build.
- Android job completed Capacitor sync and `gradle assembleDebug`; logs report `BUILD SUCCESSFUL in 1m 53s`.
- Debug APK artifact ID: `15746672198`, ZIP size 37,152,739 bytes. ZIP integrity test passed.
- Extracted APK size: 66,931,650 bytes; `file` identified it as an Android package; ZIP contents include 12 DEX files and native libraries for arm64-v8a, armeabi-v7a, x86 and x86_64.
- Extracted APK SHA-256: `c6ca95db0ddf10e5f516d251a85f5859d99e952347d8bca17e1938fa855f98ad`.
- APK artifact link: https://github.com/kage049754/Dayora/actions/runs/47146921288/artifacts/15746672198
- Web artifact link: https://github.com/kage049754/Dayora/actions/runs/47146921288/artifacts/15746139426

## Verification boundaries
- These checks establish successful typecheck, lint, web production build, Android Gradle debug build and APK archive integrity.
- The APK was not installed on a physical device or emulator in this session.
- Runtime behavior of backup/restore, monthly budgets, offline operation, restart persistence, notifications and timetable features remains unverified.
- The extracted APK was not inspected with Android SDK `apksigner` or `aapt`; no claim is made here about verified package metadata or signing certificate.
- No owner-controlled production release keystore or signing secrets have been configured.
- There is no complete automated unit/integration test suite yet.

## Known gaps
- Backup excludes timetable photo binaries, OCR scan rows and OCR image associations.
- Local notifications and reboot rescheduling are not implemented.
- Recurring tasks/events and alternating/rotating class timetables are not implemented.
- Monthly budgets are implemented and build-verified, but spending reports and Android runtime verification remain.
- Physical-device testing for installation, offline behavior, database persistence, safe areas and accessibility remains.
- Activity-log retention, CSV export, cross-module search, bundled fonts and favicon remain.
- CI warnings: large Vite chunk, Gradle `flatDir`, Node 20 action deprecation and Node package deprecation warnings. None caused the latest run to fail.
