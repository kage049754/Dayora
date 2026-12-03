# Dayora

**Offline-first personal planning for Android**

Dayora combines daily planning, expense tracking, savings goals, tasks, schedules and timetable tools in one local-first app. Core planner data is stored on-device in SQLite. No account, backend, cloud sync, subscription or paid API is required.

## Current status
- App version: 1.0.6 (Android version code 7).
- Android application ID: com.dayflow.app (kept stable for installed-app compatibility).
- Independent copy of Dayflow; upstream repository is untouched.
- Active branch: dayora/critical-high-improvements.
- No production release has been published.
- Latest successful CI: https://github.com/kage049754/Dayora/actions/runs/47152143171

## Features
- Dashboard planner overview.
- Wallet expense tracking in Philippine pesos.
- Monthly overall and category budgets with spending, remaining amount and progress.
- Savings goals.
- Tasks with priorities and due dates.
- One-time schedule events and weekly class timetable.
- Local timetable pictures and OCR scan/review.
- Profile and appearance settings.
- Backup v2: planner data, monthly budgets, timetable image metadata and image bytes, OCR scans and OCR entries. Legacy v1 backups remain importable.

Backup v2 validates image MIME types, file sizes, base64 length, metadata associations and SHA-256 checksums. It supports images up to 30 MB each and 120 MB total. Restoring a v1 backup changes only its original core tables; newer timetable media and budget records are left unchanged.

## Technology
- React 19, TypeScript, Vite 8, React Router 7, Zustand 5.
- Tailwind CSS 3.4.17, Lucide React, Recharts.
- Capacitor 8, SQLite, Google ML Kit OCR.
- Gradle and Android Gradle Plugin 8.13.

The npm package retains the internal name dayflow. The displayed app name is Dayora. The Android application ID and database name are intentionally unchanged.

## Database
Schema version 7 includes expenses, savings_goals, tasks, schedule_activities, class_schedule, timetable_images, timetable_scans, timetable_scan_entries, application_preferences, activity_log and monthly_budgets.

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

The automated suite has 15 Node tests for backup validation and budget calculations, plus 6 Python/SQLite tests for the version-7 budget migration. It does not yet exercise real Capacitor Filesystem operations or full database restore rollback. See TESTING.md.

## Latest verified build
- Workflow: https://github.com/kage049754/Dayora/actions/runs/47152143171
- Android APK artifact: https://github.com/kage049754/Dayora/actions/runs/47152143171/artifacts/15751040317
- Web artifact: https://github.com/kage049754/Dayora/actions/runs/47152143171/artifacts/15749681033

The downloaded debug APK passed ZIP integrity checks and was identified as an Android package. Static inspection found 12 DEX files and native libraries for arm64-v8a, armeabi-v7a, x86 and x86_64. No physical-device install was performed.

## Signing
Debug builds use Gradle debug signing. A production release keystore and owner-controlled signing secrets are not configured. Never commit a keystore or passwords.

## Remaining work
- Runtime testing of backup/restore, budgets, offline operation and restart persistence.
- Local notifications and reboot rescheduling.
- Recurring tasks/events and rotating-week timetables.
- Spending reports and fuller dashboard summaries.
- Restore integration tests, accessibility/device checks, CSV export, search, activity-log retention, bundled fonts and favicon.
- Large Vite chunk, Gradle flatDir and Node 20 action deprecation warnings are non-fatal and need compatibility review.

## Project documentation
- ROADMAP.md
- IMPLEMENTATION_STATUS.md
- TESTING.md
- docs/UI-UX-SPECIFICATION.md
- docs/DATABASE-DESIGN.md
- docs/ERD.md
- LICENSE
