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
- tests/restoreMediaTransaction.test.mjs: staged media is cleaned on failure and old files are deleted only after successful database replacement.
- tests/atomicBatch.test.mjs: atomic batch begin/run/commit ordering, rollback on statement/commit failure and preservation of original errors.
- tests/weeklyCalendar.test.mjs: time-grid positioning, range clipping, default event duration and 12-hour time formatting.
- tests/restoreMediaTransaction.test.mjs: verifies media is staged before database replacement, old files are deleted only after commit, staged files are cleaned after failure, and duplicate media identifiers are rejected.
- tests/atomicBatch.test.mjs: verifies SQLite batch begin/run/commit ordering, statement-failure rollback, begin failure handling and preservation of the original error if rollback fails.
- tests/budgetCalculations.test.mjs: month/category totals, remaining amounts, no-limit state, over-budget state and invalid inputs.

### Python/SQLite tests
The Python standard-library test suite uses an in-memory SQLite database.

- tests/test_migration_schema.py extracts the monthly budget table and index SQL from src/database/initializeDatabase.ts.
- Verifies schema version 7 and the migration guard.
- Verifies valid and invalid month values, category and amount constraints, uniqueness and index creation.

## GitHub Actions
Dayora CI runs Node tests, Python tests, typecheck, lint, Vite production build, Capacitor Android sync and Android debug APK build. It verifies APK metadata, permissions, supported ABIs and debug signature, then uploads web, audit and APK artifacts.

Latest passing workflow: https://github.com/kage049754/Dayora/actions/runs/47673595369

Run #133 passed both jobs on commit 93959f52f43adf96fabe7e7aeaa6c6526a7b6054: 69 Node tests, 12 Python/SQLite tests, typecheck, lint, production build, Android APK build, APK verification and artifact upload. Android debug APK artifact: https://github.com/kage049754/Dayora/actions/runs/47673595369/artifacts/15997952967

A passing CI build is not a substitute for installing and testing the APK on an Android device. CI uses a debug signing key; stable production signing and in-place upgrade compatibility are not configured.

## Not yet covered
- Actual Capacitor Filesystem read/write/delete operations for timetable images.
- End-to-end backup export and restore with a populated SQLite database.
- Device-backed failure injection during image staging and SQLite restore to verify rollback and cleanup; deterministic orchestration/adapter tests now run in CI.
- Android installation, notification delivery, widget placement/resizing/tap behavior, offline operation and database persistence after restart.
- Physical-device accessibility, TalkBack, safe-area, touch-target and performance checks.
- Physical Android CSV share/download behavior.

The remaining Filesystem/SQLite integration, device install, notification, widget and accessibility checks require an emulator or physical Android device. A successful CI build does not imply these runtime checks passed.
