# Dayora Roadmap

This roadmap applies to the independent Dayora repository. Upstream Dayflow is not modified. See IMPLEMENTATION_STATUS.md for verification evidence and remaining runtime-test boundaries.

## UI, notification and widget overhaul
- [x] Establish the shared design system, cards and surfaces, responsive spacing, light/dark mode surfaces, focus styles, tap feedback and reduced-motion behavior; current default accent is original Plum (#7854A8).
- [x] Expose Home, Schedule, Tasks and a unified Wallet module in primary navigation; add shared create, global search and Settings actions.
- [x] Add the Dayora app mark in SVG, Android adaptive launcher resources and browser favicon.
- [x] Add first-launch onboarding with app/offline explanation, optional local display-name profile setup (blank by default), appearance choice and optional contextual permission guidance.
- [x] Persist first-run setup completion in SQLite so the setup is shown only once; migrate the prior local-storage completion flag and suppress onboarding for existing profiles/data.
- [x] Make Home schedule-first and combine classes, events and due tasks in the selected seven-day agenda; keep Add Class available on occupied weekdays.
- [x] Add a native Android home-screen widget showing the next class or today's class/task counts, monthly spend and budget remainder, and savings progress.
- [x] Refresh the widget after planner state changes and monthly budget edits; make tapping it open Dayora.
- [x] Add a test reminder action to Settings; retain local task, event and class notifications and reboot rescheduling.
- [x] Finish module-level theme polish: dynamic Wallet category colors, schedule timeline accents, timetable/OCR Dayora wording and consistent themed empty states.
- [x] Set Plum (#7854A8) as the default and reset-theme accent; apply Plum to onboarding and app surfaces.
- [x] Add a brief startup entrance animation with a reduced-motion override.
- [x] Remove seeded profile-name placeholders; preserve real saved names and normalize the legacy placeholder values to blank.
- [ ] Verify widget placement, resize, launcher appearance, tap-to-open, notification delivery and visual layout on the physical Android device.
- [x] Add baseline modal focus management, Tab/Shift+Tab trapping, Escape handling and focus restoration; add item-specific accessible names for schedule actions and selected onboarding palette state (CI run #165 passed).
- [ ] Complete TalkBack review and interaction audit across modals, menus, forms, filters and validation states.

## Critical
- [x] Isolate changes on a separate improvement branch.
- [x] Rename the internal npm package and lockfile root metadata to Dayora without changing the Android application ID or database name.
- [x] Add versioned JSON backup export and validated restore for core planner records.
- [x] Include timetable photo binaries, OCR scan history/entries and monthly budgets in backup v2; retain v1 import compatibility.
- [x] Save Android 10+ backups into the shared `Documents/DayFlow` folder through MediaStore so the Android file picker can access the exported JSON; use an app-specific Documents fallback on Android 9 and earlier.
- [ ] Verify backup export/restore on a physical Android device, including cancellation, large files and restore rollback.
- [x] Add malformed-backup validation tests and migration/constraint tests.
- [x] Add a regression check that the backup allowlists cover every application SQLite table, including preferences, activity history, budgets and timetable/OCR media (CI run #253 web job passed).
- [x] Add deterministic failure-injection tests for media staging and atomic SQL batch commit/rollback orchestration; CI run #126 passed.
- [x] Add SQLite/filesystem integration tests using the actual app table DDL, a temporary database and media directory; verify rollback, staged-file cleanup, commit, old-media cleanup and persistence after reopen (CI run #176 passed).
- [ ] Add device-backed end-to-end restore/rollback tests using the real Capacitor Filesystem plugin and Android SQLite bridge.
- [ ] Configure signed release builds using owner-controlled secrets; never commit a keystore.
- [x] Add Android APK CI and inspect the generated debug APK artifact.

## High
- [x] Add local notifications for task deadlines, schedule events and class starts, including permission handling, vibration and rescheduling after reboot. Verified notification permission and reboot receiver in the Android APK.
- [x] Add recurring tasks and schedule events (daily, weekly, monthly, optional end date); task completion advances its next due date and schedule view expands event instances.
- [x] Add alternating/rotating week timetables. Week A/B cycle anchored by a configurable date; current-week view and 14-day class reminders.
- [x] Add monthly overall/category budget persistence, remaining-budget calculations and Wallet controls.
- [x] Combine allowance setup (daily/weekly/monthly), period spending balance, expenses, budgets and savings goals into the single Wallet module; legacy /savings links redirect to Wallet.
- [x] Add CSV spending-report export with native share/download fallback; automated checks and Android build pass. Physical Android share/download behavior remains to be tested.
- [x] Add automated tests for backup validation, monthly budget calculations and the version-7 budget migration.
- [x] Add host-side offline architecture regression tests: no remote SDK/API clients, local Camera/Photo Picker URI reads only, local Capacitor SQLite and app-private timetable media (CI run #181 passed).\n- [x] Verify SQLite persistence after closing and reopening the on-disk database in the restore integration test (CI run #176 passed).\n- [ ] Verify airplane-mode operation, app force-stop/restart persistence, safe areas and accessibility on a physical Android device.
- [x] Improve dashboard summaries for today's classes, due tasks, monthly spending and remaining budget. Overall/category budgets and remaining-budget calculations are implemented.

## Medium
- [x] Add CSV spending-report export (Android share/download runtime still pending).
- [x] Add local cross-module search/filtering for tasks, expenses, savings, events and classes.
- [x] Add automated static accessibility baseline: 44px labelled-control/form targets, visible keyboard/forced-colors focus indicators, icon-only button accessible-name scan, and WCAG AA muted-text contrast regression checks (CI run #246 web job passed).
- [ ] Complete TalkBack review and physical-device accessibility interaction audit across modals, menus, forms, filters and validation states.
- [x] Add a valid SVG favicon.
- [x] Bundle Plus Jakarta Sans and Inter variable fonts locally under the SIL Open Font License; include only the variable weight styles and retain System Font fallback.
- [x] Add activity-log retention and cleanup controls (100/250/500/1,000-entry limits plus explicit clear-history action; CI run #117 passed).
- [x] Improve task details and editing: descriptions, due date/time, priority, recurrence, readable metadata, search across notes, and accessible completion/edit/delete actions.
- [x] Add a dedicated weekly calendar grid with seven day columns, 6 AM–10 PM timeline, classes, recurring events and timed/all-day tasks; CI run #133 passed.
- [x] Split feature screens, modal and onboarding into lazy-loaded chunks; reduce the main JS entry from 636.51 KB to 343.36 KB and remove the Vite chunk-size warning (CI run #170 passed).

## Deferred by design
- No required account, backend, cloud sync, paid API or subscription dependency.
- No app lock until recovery behavior and threat model are defined.
- Do not upgrade Tailwind or replace the UI framework without a demonstrated compatibility or performance benefit.
