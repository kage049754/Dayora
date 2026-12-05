# Dayora Roadmap

This roadmap applies to the independent Dayora repository. Upstream Dayflow is not modified. See IMPLEMENTATION_STATUS.md for verification evidence and remaining runtime-test boundaries.

## Critical
- [x] Isolate changes on a separate improvement branch.
- [x] Add versioned JSON backup export and validated restore for core planner records.
- [x] Include timetable photo binaries, OCR scan history/entries and monthly budgets in backup v2; retain v1 import compatibility.
- [ ] Verify backup export/restore on a physical Android device, including cancellation, large files and restore rollback.
- [x] Add malformed-backup validation tests and migration/constraint tests.
- [ ] Add end-to-end database/filesystem restore and rollback tests.
- [ ] Configure signed release builds using owner-controlled secrets; never commit a keystore.
- [x] Add Android APK CI and inspect the generated debug APK artifact.

## High
- [x] Add local notifications for task deadlines and class starts, including permission handling and rescheduling after reboot. Verified notification permission and reboot receiver in the Android APK.
- [x] Add recurring tasks and schedule events (daily, weekly, monthly, optional end date); task completion advances its next due date and schedule view expands event instances.
- [x] Add alternating/rotating week timetables. Week A/B cycle anchored by a configurable date; current-week view and 14-day class reminders.
- [x] Add monthly overall/category budget persistence, remaining-budget calculations and Wallet controls.
- [x] Add CSV spending-report export with native share/download fallback; automated checks and Android build pass. Physical Android share/download behavior remains to be tested.
- [x] Add automated tests for backup validation, monthly budget calculations and the version-7 budget migration.
- [ ] Test offline behavior, database persistence after restart, safe areas and accessibility on Android.
- [x] Improve dashboard summaries for today's classes, due tasks, monthly spending and remaining budget. Overall/category budgets and remaining-budget calculations are implemented.

## Medium
- [x] Add CSV spending-report export (Android share/download runtime still pending).
- [ ] Add cross-module search/filtering.
- [ ] Improve accessibility labels, contrast, touch targets and screen-reader flows.
- [ ] Bundle configured fonts locally and add a valid favicon.
- [ ] Add activity-log retention and cleanup controls.
- [ ] Add richer task details and a weekly calendar grid.

## Deferred by design
- No required account, backend, cloud sync, paid API or subscription dependency.
- No app lock until recovery behavior and threat model are defined.
- Do not upgrade Tailwind or replace the UI framework without a demonstrated compatibility or performance benefit.
