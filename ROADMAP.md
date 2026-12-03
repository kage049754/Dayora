# Dayora Roadmap

This roadmap applies to the independent Dayora repository. The upstream Dayflow repository is not modified. A checkbox means the listed scope is implemented; see `IMPLEMENTATION_STATUS.md` for build evidence and the remaining runtime-verification boundary.

## Critical
- [x] Isolate changes on a separate improvement branch.
- [x] Add versioned JSON backup export and validated restore for core planner records.
- [ ] Include timetable photo binaries and OCR scan history in backup/restore.
- [ ] Verify backup export/restore on a physical Android device, including cancellation and large files.
- [ ] Add recovery tests and stronger validation for malformed or partial backup files.
- [ ] Configure signed release builds using owner-controlled secrets; never commit a keystore.
- [x] Add Android APK CI and inspect the generated debug APK artifact.

## High
- [ ] Add local notifications for task deadlines and class starts, including permission handling and rescheduling after reboot.
- [ ] Add recurring tasks and one-time schedule events (daily, weekly, monthly, optional end date).
- [ ] Add alternating/rotating week timetables.
- [x] Add monthly overall/category budget persistence, remaining-budget calculations and Wallet controls.
- [ ] Add spending reports and verify budget behavior on Android.
- [ ] Add automated tests for migrations, backup/restore and core calculations.
- [ ] Test offline behavior, database persistence after restart, safe areas and accessibility on Android.
- [ ] Improve dashboard summaries for today's classes, due tasks, monthly spending and remaining budget.

## Medium
- [ ] Add CSV export and cross-module search/filtering.
- [ ] Improve accessibility labels, contrast, touch targets and screen-reader flows.
- [ ] Bundle configured fonts locally and add a valid favicon.
- [ ] Add activity-log retention and cleanup controls.
- [ ] Add richer task details and a weekly calendar grid.

## Deferred by design
- No required account, backend, cloud sync, paid API or subscription dependency.
- No app lock until recovery behavior and threat model are defined.
- Do not upgrade Tailwind or replace the UI framework without a demonstrated compatibility or performance benefit.
