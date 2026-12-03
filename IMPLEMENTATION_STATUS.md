# Implementation Status

Last updated: 2026-12-03

## Repository and safety
- Dayora is an independent copy in `kage049754/Dayora`; upstream `Shimizu019/Dayflow` remains unchanged.
- Improvement work is isolated on `dayora/critical-high-improvements`.
- Original MIT license and upstream attribution are retained.
- Android application ID remains `com.dayflow.app` to avoid changing installed-app identity or stranding existing local data. The visible application label is now Dayora.

## Completed in this branch
- Added `src/database/backupService.ts` with a versioned JSON format, table/column allow-list validation, and transactional replacement restore for expenses, savings goals, tasks, schedule activities, weekly classes, application preferences and activity history.
- Connected JSON export/import to Settings, including a destructive restore confirmation and a database reload after restore.
- Added GitHub Actions checks for TypeScript, lint, web production build and Android debug APK generation.
- Updated visible app branding to Dayora while preserving the Android application ID.
- Confirmed the database already contains versioned schema migrations (current schema version 6). The initial audit's statement that migrations were absent was incorrect.

## Verification
- Web CI run 47143345423: `npm ci`, `npm run typecheck`, `npm run lint` and `npm run build` completed; web distribution artifact uploaded.
- Android CI: not yet verified. First attempt failed during Android SDK setup because the setup action requested the removed SDK package `tools`. The workflow now requests explicit SDK platform/build-tools packages; the next run must confirm this correction.
- No APK has been verified or delivered yet.
- No physical Android device test has been performed.

## Known limitations
- Backup currently excludes timetable photo binaries and OCR scan tables; the Settings screen states this explicitly.
- Backup/restore has passed web CI typecheck/build only and still needs Android runtime verification.
- Local notifications, recurring tasks/events, and budgets/reports are not implemented yet.
- Release signing is not configured with an owner-controlled keystore. No signing secrets have been added.
