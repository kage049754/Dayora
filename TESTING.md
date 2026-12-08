# Dayora Testing Guide

## Automated checks
Requirements: Node.js 22+, npm and Python 3.

    npm ci
    npm run test
    python3 -m unittest discover -s tests -p "test_*.py"
    npm run typecheck
    npm run lint
    npm run build

### Node tests
The Node built-in test runner is invoked through npm run test.

- tests/backupValidation.test.mjs: legacy v1 compatibility, v2 media validation, missing tables/media, unknown columns, invalid paths, checksum and MIME mismatches, unsupported versions.
- tests/backupSchemaCoverage.test.mjs: compares the real SQLite schema with backup allowlists and verifies preferences, activity history, budgets, timetable media and all-table export coverage.
- Android instrumentation `BackupFileStorageTest`: writes a real JSON backup through MediaStore on the Android 13 emulator, reads it back, verifies Documents/DayFlow metadata and rejects unsafe filenames.
- tests/backupFileWriter.test.mjs: verified UTF-8 backup file writes, missing URI, truncated output and filesystem stat failures.
- tests/backupFilePlugin.test.mjs: native Android plugin registration, shared Documents/DayFlow MediaStore destination, write/publish ordering, persisted byte-size verification, partial-file cleanup and Settings integration.
- tests/restoreMediaTransaction.test.mjs: verifies media is staged before database replacement, old files are deleted only after commit, staged files are cleaned after failure, and duplicate media identifiers are rejected.
- tests/atomicBatch.test.mjs: verifies SQLite batch begin/run/commit ordering, statement-failure rollback, begin failure handling and preservation of the original error if rollback fails.
- tests/weeklyCalendar.test.mjs: time-grid positioning, range clipping, default event duration and 12-hour time formatting.
- tests/accessibilityStyles.test.mjs: 44px labelled-control/form targets, visible keyboard focus and forced-colors fallback.
- tests/themeContrast.test.mjs: calculates WCAG contrast ratios for light and dark secondary/tertiary text tokens.
- tests/iconButtonAccessibility.test.mjs: scans primary screens for icon-only buttons missing accessible names.
- tests/iconButtonAccessibility.test.mjs: primary screens are scanned for icon-only buttons missing an accessible name.
- tests/localFonts.test.mjs: pinned Fontsource versions/integrity/licensing, local CSS imports, bundled font-family mappings and absence of remote Google Fonts requests.
- tests/modalAccessibility.test.mjs: initial dialog focus, focus restoration, keyboard trap and Escape behavior while saving.
- tests/scheduleAccessibility.test.mjs: item-specific action names and date/item context in agenda and week grid.
- tests/onboardingAccessibility.test.mjs: selected accent palette exposes aria-pressed state.
- tests/routeSplitting.test.mjs: feature screens, global modal and onboarding use lazy loading instead of a single eager entry chunk.
- tests/test_backup_restore_sqlite.py: uses the real app table DDL with a temporary SQLite database and media directory to verify failed restore rollback, staged-media cleanup, successful commit, old-media cleanup and persistence after reopening the database.
- tests/offlineFirst.test.mjs: checks that runtime source has no remote API clients/SDKs, the only fetch calls read local Camera/Photo Picker URIs, planner storage uses local Capacitor SQLite, and timetable media uses app-private storage.
- tests/budgetCalculations.test.mjs: month/category totals, remaining amounts, no-limit state, over-budget state and invalid inputs.

### Python/SQLite tests
The Python standard-library test suite uses an in-memory SQLite database.

- tests/test_migration_schema.py extracts the monthly budget table and index SQL from src/database/initializeDatabase.ts.
- Verifies schema version 7 and the migration guard.
- Verifies valid and invalid month values, category and amount constraints, uniqueness and index creation.

## GitHub Actions
Dayora CI runs Node tests, Python tests, typecheck, lint, Vite production build, Capacitor Android sync and Android debug APK build. It verifies APK metadata, permissions, supported ABIs and debug signature, then uploads web, audit and APK artifacts.

Latest passing workflow: https://github.com/kage049754/Dayora/actions/runs/47680745145

Run #181 passed both jobs on commit 5236be3b5996d27d72325b33795f49aeec79a88b: 85 Node tests, 14 Python/SQLite tests, typecheck, lint, production build, Android APK build, APK verification and artifact upload. The main JavaScript entry chunk remains below Vite's 500 KB warning threshold. Android debug APK artifact: https://github.com/kage049754/Dayora/actions/runs/47680745145/artifacts/16000773457

A passing CI build is not a substitute for installing and testing the APK on an Android device. CI uses a debug signing key; stable production signing and in-place upgrade compatibility are not configured.

## Not yet covered
- Actual Capacitor Filesystem read/write/delete operations for timetable images.
- End-to-end backup export and restore with a populated SQLite database.
- Device-backed failure injection during image staging and SQLite restore to verify rollback and cleanup; deterministic orchestration/adapter tests now run in CI.
- Android installation, notification delivery, widget placement/resizing/tap behavior, offline operation and database persistence after restart.
- Physical-device accessibility, TalkBack, safe-area, touch-target and performance checks.
- Physical Android CSV share/download behavior.

The remaining Filesystem/SQLite integration, device install, notification, widget and accessibility checks require an emulator or physical Android device. A successful CI build does not imply these runtime checks passed.
