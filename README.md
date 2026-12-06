# Dayora

**Offline-first personal planning for Android**

Dayora combines daily planning, expense tracking, savings goals, tasks, schedules and timetable tools in one local-first app. Core planner data is stored on-device in SQLite. No account, backend, cloud sync, subscription or paid API is required.

## Current status
- App version: 1.0.7 (Android version code 8).
- Android application ID: com.dayflow.app (kept stable for installed-app compatibility).
- Independent copy of Dayflow; upstream repository is untouched.
- Active branch: dayora/critical-high-improvements.
- No production release has been published.
- Latest successful CI: [run #126](https://github.com/kage049754/Dayora/actions/runs/47672386384) — atomic SQLite transaction and restore reliability checks.

## Features
- Dashboard summary: today's classes (including active Week A/B), tasks due today, monthly spending and remaining budget, and savings-goal progress.
- Wallet expense tracking in Philippine pesos.
- Monthly overall and category budgets with spending, remaining amount and progress.
- Savings goals.
- Tasks with priorities, due dates and daily/weekly/monthly recurrence.
- Local task, schedule-event and class-start reminders with permission handling, vibration and reboot rescheduling; includes a Settings test action.
- One-time and recurring schedule events; rotating Week A/Week B class timetable with configurable anchor date.
- Local timetable pictures and OCR scan/review.
- Profile and appearance settings with Forest, Ocean, Sunset and Plum accent palettes plus Light and Dark modes.
- Four-destination navigation (Home, Schedule, Tasks, Wallet), shared create/search/Settings actions and consistent touch/focus states.
- Native Android home-screen widget for today's classes/tasks, monthly spending/budget and savings progress.
- Backup v2: planner data, monthly budgets, timetable image metadata and image bytes, OCR scans and OCR entries. Legacy v1 backups remain importable.

Backup v2 validates image MIME types, file sizes, base64 length, metadata associations and SHA-256 checksums. It supports images up to 30 MB each and 120 MB total. Restoring a v1 backup changes only its original core tables; newer timetable media and budget records are left unchanged.

## Technology
- React 19, TypeScript, Vite 8, React Router 7, Zustand 5.
- Tailwind CSS 3.4.17, Lucide React, Recharts.
- Capacitor 8, SQLite, Google ML Kit OCR.
- Gradle and Android Gradle Plugin 8.13.

The npm package name is dayora. The displayed Android app name is DayFlow; the GitHub repository and product documentation name remain Dayora. The Android application ID and database name are intentionally unchanged.

## Database
Schema version 10 includes expenses, savings_goals, tasks, schedule_activities, class_schedule, timetable_images, timetable_scans, timetable_scan_entries, application_preferences, activity_log and monthly_budgets.

Verified debug APK SHA-256: `ac500e455d18cb40533e51a067ed0142ed90ec9ed23a2f5cf7d4737bc873dd01`. This is a CI debug build, not a production-signed release.

## Development and testing
Requirements: Node.js 22+, npm, Python 3 and (for Android) a compatible JDK and Android SDK.

    npm ci
    npm run test
    python3 -m unittest discover -s tests -p "test_*.py"
    npm run typecheck
    npm run lint
    npm run build

For Android:

    npx cap sync android
    gradle assembleDebug

The automated suite currently has 63 Node tests and 12 Python/SQLite tests, including failure-injection coverage for staged backup media and atomic SQL batches. It covers backup validation, budgets, recurrence, notifications, rotation and dashboard summaries. It does not yet exercise real Capacitor Filesystem operations or full database restore rollback. See TESTING.md.

## Latest verified build
- Workflow: https://github.com/kage049754/Dayora/actions/runs/47579221019
- Commit: `c7dcb105b0858c71a4a550f0f9f1e9dcf553356f`
- Android APK artifact: https://github.com/kage049754/Dayora/actions/runs/47579221019/artifacts/15957439336
- Both CI jobs passed: automated Node/Python tests, TypeScript, lint, production web build, Android debug APK assembly and APK verification.
- Downloaded artifact ZIP SHA-256: `dc71c74d07125cfa6985cca4c84f3fd4386e6f9f080bde80765ffbb6a361c344`.
- Extracted APK: 62,629,041 bytes. APK SHA-256: `ac500e455d18cb40533e51a067ed0142ed90ec9ed23a2f5cf7d4737bc873dd01`.
- APK package: `com.dayflow.app`; version 1.0.7 / versionCode 8; minSdk 24 / targetSdk 36. Static inspection found 14 DEX files and native libraries for arm64-v8a, armeabi-v7a, x86 and x86_64.
- Adaptive launcher icon, widget layout/provider metadata, local notification permissions, reboot receiver and widget receiver were confirmed in the APK/manifest. ZIP/APK integrity checks and APK Signature Scheme v2 verification passed.
- This is a debug-signed APK. Physical-device installation, widget placement/resize/tap, notification delivery and TalkBack were not tested.

## Signing
Debug builds use Gradle debug signing. The SHA-256 certificate differs between independent GitHub Actions builds (for example, run 475751 used `3ccb53285c11a7b443f7f77d3f209655f41517b3d22e6c9c6366bfa9d4d3321e`, while run 475753 used `1bbb94aaba74ba0f9ed8f010d13a2065fccbceb493e633520eb4c79203efdc13`). Therefore, the new CI APK is not guaranteed to install as an in-place update over an older CI APK. Export a Dayora backup before replacing an existing install. A stable owner-controlled keystore and GitHub Actions signing secret are required for repeatable upgrade signing. Never commit a keystore or passwords.

## Remaining work
- Runtime testing of backup/restore, budgets, offline operation and restart persistence.
- Exportable spending reports and Android budget-behavior testing.
- Physical Android widget placement/resize/tap tests, notification delivery checks, TalkBack/accessibility review, backup/restore and offline/restart persistence tests, activity-log retention and bundled-font review.
- Large Vite chunk, Gradle flatDir and Node 20 action deprecation warnings are non-fatal and need compatibility review.

## Project documentation
- ROADMAP.md
- IMPLEMENTATION_STATUS.md
- TESTING.md
- docs/UI-UX-SPECIFICATION.md
- docs/DATABASE-DESIGN.md
- docs/ERD.md
- LICENSE
