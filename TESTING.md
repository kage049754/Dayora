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
- tests/budgetCalculations.test.mjs: month/category totals, remaining amounts, no-limit state, over-budget state and invalid inputs.

### Python/SQLite tests
The Python standard-library test suite uses an in-memory SQLite database.

- tests/test_migration_schema.py extracts the monthly budget table and index SQL from src/database/initializeDatabase.ts.
- Verifies schema version 7 and the migration guard.
- Verifies valid and invalid month values, category and amount constraints, uniqueness and index creation.

## GitHub Actions
Dayora CI runs Node tests, Python tests, typecheck, lint, Vite production build and Android debug APK build. It uploads web and APK artifacts.

Latest passing workflow: https://github.com/kage049754/Dayora/actions/runs/47152143171

## Not yet covered
- Actual Capacitor Filesystem read/write/delete operations for timetable images.
- End-to-end backup export and restore with a populated SQLite database.
- Failure injection during image staging and SQLite restore to verify rollback and cleanup.
- Android installation, notification behavior, offline operation and database persistence after restart.
- Physical-device accessibility, safe-area and performance checks.

These require an emulator or physical Android device. A successful CI build does not imply these runtime checks passed.
