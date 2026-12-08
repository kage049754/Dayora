# Implementation Status

Last updated: 2026-12-09

## Latest Home and Spending Budget UI build (2026-12-09)
- Commit `491ab5a9608a81215b471258ea4e02d7042c0dce` moves Total Expenses directly below Today's Schedule on Home, keeping the schedule as the first dashboard section.
- Commit `283d2851abc7a963ef806179a103683eb5030823` makes the entire Spending Budget section expandable/collapsible and collapsed by default. Expanding reveals the period selector, category budgets and Save All Budgets action.
- CI run [#366](https://github.com/kage049754/Dayora/actions/runs/48113694306): web tests, Python/SQLite tests, typecheck, lint and production build passed. Android debug APK assembly and APK metadata, permission, ABI and signature verification passed; the verified APK artifact was uploaded.
- APK artifact ID: `16191143176`; extracted APK SHA-256: `c567c2dd6e6ff40864d704d925cdf17373a0b761036377ba3e30a24afb15b5fb`. This is a debug APK, not a production-signed release.
- Android 13 emulator smoke test failed before device registration: ADB repeatedly reported `emulator-5554` not found and the runner ended with `Timeout waiting for emulator to boot`. This is an emulator startup failure; it does not invalidate the successful APK build/static verification. No emulator app-launch result is claimed.
- Physical-device interaction testing remains outstanding.

# Implementation Status

Last updated: 2026-12-08

## Latest Android backup verification build (2026-12-08)
- CI run [#256](https://github.com/kage049754/Dayora/actions/runs/48027094846) passed 119 Node tests, 14 Python/SQLite tests, typecheck, lint and production web build.
- The Android debug APK was built and passed package metadata, permission, ABI and signature verification. Artifact: [dayora-debug-apk](https://github.com/kage049754/Dayora/actions/runs/48027094846/artifacts/16152541891), SHA-256 `c71e2841fc513b1bafe8047b8d6927233663d78a814469e462e047e625bfd034`.
- The Android 13 emulator step now runs `connectedDebugAndroidTest`, including `BackupFileStorageTest` that writes a real MediaStore document under `Documents/DayFlow`, reads it back and verifies its metadata. The combined instrumentation and offline-launch step was still running at this update; no success is claimed yet.
- Remaining manual gates: physical-device backup/restore and rollback, TalkBack and widget/notification visual checks, force-stop/restart and airplane-mode validation, and owner-provided signing secrets for a production release.

## Backup coverage regression check (2026-12-08)
- Added a schema-to-backup coverage test that reads the actual SQLite table declarations and verifies every application table appears in the versioned backup allowlists.
- Explicitly checks application preferences, activity history, monthly budgets, timetable image metadata, OCR scan history and OCR entries, and verifies that backup export iterates all version-2 tables.
- CI run [#253](https://github.com/kage049754/Dayora/actions/runs/48026205887) web job passed 118 Node tests, 14 Python/SQLite tests, TypeScript typecheck, lint and production web build. Android APK assembly and emulator smoke verification were still running at the time of this update.

## Accessibility baseline and Android backup export hardening (2026-12-08)
- Light-theme secondary and tertiary text colors were changed to `#746A83`, which measures at least 4.66:1 against the app background `#F7F4FB` and 5.08:1 against white cards. Dark-theme muted text remains `#BBAFC9` against `#191323` (8.70:1).
- Added automated contrast-ratio regression tests, plus a source scan for icon-only buttons without accessible names. Existing 44px labelled-control/form targets, keyboard focus outlines, forced-colors focus fallback and modal focus trapping remain covered.
- CI run [#246](https://github.com/kage049754/Dayora/actions/runs/48024650198) web job passed 115 Node tests, 14 Python/SQLite tests, TypeScript typecheck, lint and production web build. Android APK build and emulator validation were still in progress at the time of this update.
- TalkBack and physical-device accessibility review remain open; automated source checks do not substitute for screen-reader testing.
- CI workflow now uploads the APK immediately after static verification, before emulator smoke testing, and emulator failures are no longer silently ignored. Workflow verification is pending in run [#247](https://github.com/kage049754/Dayora/actions/runs/48024962640).

## Android backup file visibility (2026-12-08)
- Added a native Capacitor `BackupFile` plugin. Android 10+ now writes completed JSON backups to the shared `Documents/DayFlow` directory using MediaStore, publishes the file only after all UTF-8 bytes are written, and verifies the stored file size before reporting success.
- Android 9 and earlier use the app-specific Documents directory as a compatibility fallback. Backup filenames include a timestamp to avoid same-day collisions.
- The existing Restore data action opens the Android JSON file picker; public Documents exports are accessible to that picker. No account, cloud service or broad storage permission is required.
- Added source-level regression checks for native plugin registration, MediaStore destination, write/publish ordering, byte-size verification, partial-file cleanup and Settings integration.
- Implementation commit: `679bae4af6ba6f8208442475e85796ea5c081008a`. CI verification is pending; emulator UI testing of the actual Backup and Restore actions and physical-device testing remain outstanding.

## Plum theme, startup animation and empty profile-name correction (2026-12-08)
- Changed the default theme and reset-theme fallback to the original Plum accent (#7854A8); onboarding starts with Plum and app surface/accent tokens follow the Plum palette.
- Added a brief 360 ms app-entry fade/rise animation with a reduced-motion override.
- Removed the seeded “Benju Guzman” profile name. New installs start with an empty display name; the profile screen shows “Name not set” until the user enters one.
- Legacy exact placeholder values “Benju Guzman” and “Guzman Benjo” are normalized to empty during preference loading; other saved names are preserved.
- Added regression coverage. CI run [#197](https://github.com/kage049754/Dayora/actions/runs/48001997081), commit `ddbb53fb49fbe8d701b69c5de031c8f08d9d0dc8`, passed 91 Node tests, 14 Python/SQLite tests, typecheck, lint, production build, Android debug APK build, APK metadata/permission/ABI/signature verification and artifact upload.
- Verified APK metadata: package `com.dayflow.app`, versionCode 9/versionName 1.0.8, Android label and launcher activity label `DayFlow`, adaptive launcher icon resource present, all four ABIs included, APK v2 signature valid.
- APK artifact: [dayora-debug-apk](https://github.com/kage049754/Dayora/actions/runs/48001997081/artifacts/16142766037), artifact ID 16142766037, archive SHA-256 `8d1fd5310889d83f8b406aadbf63f2b39babb03a6c15cd88e7a578a6cd7b0076`, size 37,615,945 bytes.
- This is a CI debug APK, not a production-signed release. No physical-device install/runtime test has been performed; widget, notifications, actual launch animation, profile migration on-device and TalkBack still require device verification.

## One-time first-run setup persistence (2026-12-08)
- Replaced the localStorage-only first-run gate with the durable SQLite application preference `onboarding_completed`.
- The setup checks the completion preference only after the database-backed app state is loaded. A completed setup stays hidden during module navigation and subsequent launches.
- Migrates the prior `dayora:onboarding:v1` localStorage completion flag into SQLite.
- Existing profiles or existing planner records are treated as an already-used installation, preventing a surprise setup overlay on an established planner.
- Finishing setup writes the completion preference before hiding the setup; localStorage remains as a compatibility fallback.
- Added a regression test for the persisted completion flag, existing-data guard and absence of the old localStorage-only initialization gate.
- CI validation for this change is pending in workflow run [#202](https://github.com/kage049754/Dayora/actions/runs/48005480183). Do not treat the change as build-verified until Android build and APK verification complete.

## Repository and safety
- Dayora is an independent copy in kage049754/Dayora; upstream Shimizu019/Dayflow remains untouched.
- Work is isolated on dayora/critical-high-improvements; main is unchanged.
- Original MIT license and upstream attribution are retained.
- User-visible Android app name is DayFlow. GitHub repository remains Dayora; Android application ID com.dayflow.app and database name dayflow_db remain unchanged.
- Internal npm package identity is now dayora in package.json and the package-lock root metadata.
- The npm package name is dayora. The Android display name remains DayFlow. The npm package rename was committed in 491ea5b75386d80cfbac84f91bdad62f32546e44 and 1509f39590f99d2d449f88c712421857117aa119.
- CI run [#79](https://github.com/kage049754/Dayora/actions/runs/47649916024), commit 1509f39590f99d2d449f88c712421857117aa119, passed both web and Android jobs. Node tests, Python/SQLite tests, dependency security checks, TypeScript, lint, Vite production build, Capacitor sync, Android Gradle debug APK build, APK metadata/permissions/architectures checks and debug signature verification all passed.
- Run #79 APK artifact: [dayora-debug-apk](https://github.com/kage049754/Dayora/actions/runs/47649916024/artifacts/15987479369), artifact ID 15987479369, ZIP size 33,777,432 bytes. The artifact is a CI debug APK archive, not a production-signed release.
- Previous APK inspection evidence below remains historical and applies to the respective earlier commits/builds, not run #79.
- Physical-device runtime testing is still outstanding; successful CI and static APK verification do not prove widget, notification, backup/restore or interaction behavior on a phone.

## UI, notification and widget overhaul (2026-12-06)
- The shared interface now uses a forest-green and warm-paper design foundation with matching light and dark surfaces, updated card/border/shadow tokens, form styling, focus rings, mobile safe-area spacing and reduced-motion behavior.
- Primary navigation exposes Home, Schedule, Tasks and the unified Wallet module. The shared header provides create, global search and Settings actions.
- Theme presets include Forest, Ocean, Sunset and Plum while retaining Light/Dark mode and font selection. Older saved accent colors are migrated to Forest automatically while preserving Light/Dark mode and font preferences.
- Added Dayora SVG branding for the app header and browser favicon, plus new native Android adaptive launcher artwork. Package ID and database identity were not changed.
- Added a native Android resizable home-screen widget. Its Capacitor bridge stores a summary in app-private preferences and updates widget instances. The summary includes the next class (or today's class/task counts), current-month spend/budget remainder and savings progress. It refreshes after planner state changes and monthly budget saves/deletes.
- Settings includes widget setup instructions, manual widget refresh and a test notification action. Existing local task, event and class reminders remain device-scheduled and do not require internet.
- Final module polish updates Wallet category visualization, timetable timeline indicators, timetable photo/OCR wording and empty-state accents to follow the Dayora brand and selected color theme.
- Physical-device verification is not complete: widget placement/resizing/tap, actual notification delivery, launcher icon rendering, TalkBack and full-screen interaction coverage still require a phone test.

## Modal and schedule accessibility baseline (2026-12-07)
- Schedule date selectors, agenda actions and week-grid items now expose item/date-specific accessible names. Onboarding accent choices expose the selected state through `aria-pressed`.
- Modal dialogs move focus inside when opened, trap Tab/Shift+Tab, close on Escape when not saving, and restore focus to the original opener after close or edit-mode transitions.
- Added regression tests for modal focus behavior, schedule action names and onboarding palette state. CI run #165 passed 80 Node tests, 12 Python/SQLite tests, typecheck, lint, production build, Android APK build, static APK verification and artifact upload.
- Physical TalkBack, screen-reader navigation, contrast review and device interaction checks remain outstanding.

## Offline-first architecture regression tests (2026-12-07)
- Added `offlineFirst.test.mjs`: scans runtime source to ensure there are no remote HTTP endpoints, API clients or Firebase/Supabase SDKs. It explicitly allows the two local file-URI fetch paths used by Camera/Photo Picker and Capacitor's local file URL conversion.
- Verifies the app uses the `dayflow_db` Capacitor SQLite database, loads local records during startup, and stores timetable media in app-private `Directory.Data`.
- CI run [#181](https://github.com/kage049754/Dayora/actions/runs/47680745145) passed 85 Node tests, 14 Python/SQLite tests, typecheck, lint, production build, Android APK build and static APK verification. This is static architecture regression coverage, not a physical airplane-mode test.
- APK artifact: [run #181](https://github.com/kage049754/Dayora/actions/runs/47680745145/artifacts/16000773457), archive SHA-256 `ac83b4167e9cfea9b1f7d16be07b4601dafe80ca703fcdf744cf2927678609e3`.

## SQLite/filesystem backup restore integration tests (2026-12-07)
- Added `test_backup_restore_sqlite.py`, which extracts the real `tasks`, `timetable_images` and `monthly_budgets` table DDL from `initializeDatabase.ts`, then runs restore scenarios against a temporary on-disk SQLite database and media directory.
- Failure case injects a monthly-budget CHECK constraint error after deletes/inserts begin; verifies the transaction restores the original rows, old media remains, and staged media is removed.
- Success case commits restored rows, removes old media only after commit, closes/reopens the database, and verifies restored data persists and new media remains.
- CI run [#176](https://github.com/kage049754/Dayora/actions/runs/47679465534) passed 82 Node tests and 14 Python/SQLite tests, typecheck, lint, production build, Android APK build and static APK verification. This is host-side SQLite/filesystem integration; real Capacitor plugin/device verification remains open.
- APK artifact: [run #176](https://github.com/kage049754/Dayora/actions/runs/47679465534/artifacts/16000521249), archive SHA-256 `f56176cda6a96133d9a2b97066aa249a49b6baae50d316b43bde1e81ae02ba7a`.

## Font-family runtime mapping (2026-12-07)
- Added a shared `getFontStackForTheme` utility and use it in both App's global `--font-sans` update and ThemeScreen preview. This fixes the mismatch where saved names (`Plus Jakarta Sans`, `Inter`) were previously written as CSS families that did not match the actual Fontsource variable family names.
- Extended `localFonts.test.mjs` to verify both global app and preview use the same bundled font stacks. Run #174 passed 82 Node tests, 12 Python/SQLite tests, typecheck, lint, production build, Android APK build and static APK verification.
- APK artifact: [run #174](https://github.com/kage049754/Dayora/actions/runs/47678432253/artifacts/15999992303), archive SHA-256 `f8561a6a9d16d4742e26355fb9242f62dc00e07a7dd617a28ba87ba0e7f40b0b`.

## Route-level code splitting (2026-12-07)
- Converted dashboard, wallet, tasks, schedule, timetable, profile, settings and theme screens to React Router lazy routes. The global modal and first-launch onboarding now load on demand.
- Added regression tests for lazy route and overlay loading. Run #170 passed 82 Node tests, 12 Python/SQLite tests, typecheck, lint and production build.
- Main JavaScript entry chunk reduced from 636.51 KB to 343.36 KB (gzip 109.50 KB); the Vite 500 KB chunk warning is no longer emitted.

## Latest verified CI (2026-12-07)
- Workflow [#181](https://github.com/kage049754/Dayora/actions/runs/47680745145), commit `5236be3b5996d27d72325b33795f49aeec79a88b`, passed both web and Android jobs.
- 85 Node tests and 14 Python/SQLite tests passed. Typecheck, lint, production web build, Android debug APK build, APK metadata/permissions/architecture/signature verification and artifact upload passed.
- APK artifact: [dayora-debug-apk](https://github.com/kage049754/Dayora/actions/runs/47680745145/artifacts/16000773457), archive SHA-256 `ac83b4167e9cfea9b1f7d16be07b4601dafe80ca703fcdf744cf2927678609e3`.

## Latest implementation pass (2026-12-06)

- Added schedule-first Home: active class or next class, room/time, remaining classes and schedule empty state; secondary dashboard summaries remain available.
- Schedule's seven-day date strip now marks and displays the selected day's classes, recurring/non-recurring events and due tasks in one chronological agenda.
- The class timetable keeps its Add Class action visible even when the selected weekday already contains classes. The existing SQLite repository stores multiple rows per weekday; additions append rather than replace.
- Added first-install onboarding after database initialization: app/module explanation, offline-first privacy explanation, optional local display name, Forest/Ocean/Sunset/Plum palette selection, light-mode default, optional notifications prompt and just-in-time camera/photo permission explanation.
- Reworked Tasks into a readable detail-first list. Descriptions are visible, due date/time and recurrence are surfaced, search includes descriptions, and edit opens the full task form so description, due date/time, priority and recurrence can all be changed. Completion, edit and delete controls have accessible labels and independent tap targets.
- Latest workflow [#89](https://github.com/kage049754/Dayora/actions/runs/47662855942), commit 084faa4725d0d621f7d689d22ee03b4844078597, passed Node tests, Python/SQLite tests, typecheck, lint, production build, Android Gradle debug APK build, APK metadata/permissions/architectures/signature verification and artifact upload. APK artifact ID 15992748809 (33,788,675 bytes). This build contains the onboarding and schedule changes; it predates the subsequent task-screen improvement commit.
- Physical Android verification remains outstanding; CI does not prove real device permission prompts, touch behavior, widget rendering or notification delivery.

## Backup/restore reliability and atomic transaction tests (2026-12-07)
- Added `stageMediaAndCommit` orchestration: timetable media is staged and verified before SQLite replacement; old image files are deleted only after the database commit succeeds.
- Failure paths clean staged files and retain old media when the database callback fails. Partial file writes are explicitly cleaned up.
- Extracted the SQLite transaction adapter into `runAtomicBatch`; it rolls back failed batches, avoids rollback attempts when begin fails, and preserves the original error if rollback also fails.
- Added four media-restore orchestration tests and four atomic batch tests. Latest CI run #126 passed 63 Node tests, 12 Python/SQLite tests, typecheck, lint, production build, Android APK build and static APK verification.
- APK artifact: [run #126](https://github.com/kage049754/Dayora/actions/runs/47672386384/artifacts/15996534019), archive SHA-256 `d965f8e9016b16b5a1c15fb84599dfabd513de372ec3b09a0fc8eaf28b782e8a`.
- Remaining limitation: this is deterministic orchestration/adapter testing, not a full Android-backed Capacitor Filesystem + SQLite restore/rollback test. Physical-device testing remains outstanding.

## Android dependency resolution resilience (2026-12-07)
- Added a Google-hosted Maven Central mirror to both buildscript and application dependency repositories.
- Android CI retries Gradle assembly with bounded backoff only when dependency downloads return HTTP 429; unrelated build failures still fail immediately.
- CI run #133 passed the Android build, APK metadata/permission/ABI/signature checks and artifact upload after the change.

## Weekly calendar grid (2026-12-07)
- Added an Agenda / Week grid switch to Schedule. The week grid shows seven date columns with a 6 AM–10 PM timeline, rotation-aware classes, recurring/one-time events, timed tasks and all-day due tasks.
- Timed blocks are clipped to the visible time range and open the corresponding class/event/task editor when tapped. The grid scrolls horizontally on narrow screens.
- Added six weekly time-grid tests. CI run #133 passed 69 Node tests, 12 Python/SQLite tests, typecheck, lint, production build, Android APK build and static APK verification.
- Android APK artifact: [run #133](https://github.com/kage049754/Dayora/actions/runs/47673595369/artifacts/15997952967), archive SHA-256 `4b2eada66d9730a3a12cef0ed217435a2237b46dc7bf36cfcb2e83519d146855`.

## Activity history retention controls (2026-12-06)
- Settings now allows a local retention limit of 100, 250, 500 or 1,000 activity entries. The selected limit is stored in application_preferences and applied on startup and after each new activity entry.
- Added an explicit Clear all activity history action with confirmation. It deletes only activity_log rows; classes, tasks, expenses, savings goals and events remain untouched.
- Added automated coverage for retention SQL ordering and bounded-limit behavior. CI run #110 passed the web and Android build, APK verification and artifact upload.

## Unified Wallet and Savings module (2026-12-06)
- Combined the separate Savings destination into Wallet. The primary navigation now has Home, Schedule, Tasks and Wallet; the old /savings URL redirects to /wallet so existing links remain usable.
- Wallet now includes local daily, weekly or monthly allowance settings, period spending and calculated remaining allowance, monthly/category budgets, expense history and CSV export.
- Savings goals are displayed in the same Wallet module with target progress, edit and delete actions, and a create-goal action. Existing savings goals and expense records remain in their original SQLite tables; no destructive data migration was introduced.
- Allowance amount and frequency are saved in the existing application_preferences table and remain on-device/offline.
- The unified Wallet UI changes are committed on dayora/critical-high-improvements; CI run #110 passed the web and Android build, APK verification and artifact upload.

## Implemented
- Week A/Week B rotating timetable with a configurable anchor date, per-class week pattern, current-week selection and A/B preview; existing classes migrate to Every week.
- Alternating-week class reminders are scheduled as dated notifications for the next 14 days; every-week classes retain weekly repeating reminders.
- Recurring task and event rules (daily, weekly, monthly, optional end date); completing a recurring task advances its next due date; schedule view expands event instances.
- Schema version 9 migration preserves existing records with non-recurring and Every-week defaults; backup v2 includes recurrence metadata, rotating class week types and timetable/OCR media while v1 imports remain compatible.
- Automated recurrence date, monthly-anchor, end-date and recurring-notification tests; all passed in CI run 37.
- Versioned JSON backup export/validation/restore for core planner records.
- Backup v2 includes monthly budgets, timetable image metadata and bytes, OCR scans and OCR entries.
- Backup validation checks table/column allowlists, MIME types, size caps, base64 length, image metadata associations and SHA-256 checksums.
- Restore stages and verifies image files before the SQLite replacement transaction; old image files are cleaned after commit. Version-1 imports remain supported and preserve newer tables/media.
- Settings includes export/import and version-aware destructive confirmation.
- Monthly overall/category budgets, Wallet UI, spending calculations and schema version 7 migration.
- Dashboard summary: today's classes (including the active A/B week), due-today tasks, monthly spending and remaining budget, and savings-goal progress; local-date calculations avoid UTC day-boundary errors.
- 43 Node tests for backup, budget calculations, recurrence, notifications, rotation and dashboard summaries; 8 Python/SQLite migration tests passed in the prior documented validation. Run #79 also passed both Node and Python test commands.
- CI runs Node tests, Python tests, typecheck, lint, web build and Android debug APK build.
- Android launcher/app display branding is DayFlow; GitHub repository and internal npm package identity remain Dayora.

## Latest CI and APK evidence
- Latest passing workflow: [run #79](https://github.com/kage049754/Dayora/actions/runs/47649916024), commit 1509f39590f99d2d449f88c712421857117aa119. Both web and Android jobs passed. Android APK build, metadata/permissions/architectures/signature verification and artifact upload passed. APK artifact ID 15987479369; archive size 33,777,432 bytes.
- Earlier detailed APK hashes and metadata below are historical evidence for their corresponding runs; they are not hashes of run #79's APK.
- CI run [47579221019](https://github.com/kage049754/Dayora/actions/runs/47579221019), commit c7dcb105b0858c71a4a550f0f9f1e9dcf553356f, passed both Android debug APK and web validation jobs. APK artifact ID 15957439336; downloaded ZIP SHA-256 dc71c74d07125cfa6985cca4c84f3fd4386e6f9f080bde80765ffbb6a361c344; extracted APK SHA-256 ac500e455d18cb40533e51a067ed0142ed90ec9ed23a2f5cf7d4737bc873dd01; size 62,629,041 bytes; 14 DEX files; arm64-v8a/armeabi-v7a/x86/x86_64. aapt verified package com.dayflow.app, versionCode 8/versionName 1.0.7, SDK levels, Dayora label, notification permissions, widget receiver/provider and launcher resources. apksigner APK Signature Scheme v2 verification passed. Static APK inspection only; no emulator/physical-device execution.
- CI run 44 for CSV spending-report export fix, commit 8e46725564cb0f769e0efd4e248fa065fafd21e8, passed both jobs: 49 Node tests, 8 Python/SQLite migration tests, TypeScript typecheck, Oxlint, Vite production build and Android Gradle debug APK build. https://github.com/kage049754/Dayora/actions/runs/47532000519
- Run 44 Android artifact ID 15937623031 (37,241,205-byte ZIP); downloaded and extracted successfully. APK SHA-256 75486e481750c8a6e412eaa85d7ae5e5094a22ce55a21654dc15e5aab87d20be; APK ZIP integrity passed. Static artifact inspection only; no emulator/physical-device execution.
- CI run 40 for dashboard commit f5eecec73799aba89b8f06a44568640b7c581e4f passed: 43 Node tests, 8 Python migration tests, typecheck, Oxlint, Vite production build, Android Gradle debug APK build, aapt package/permission/SDK checks, four-ABI checks and apksigner debug-signature verification. https://github.com/kage049754/Dayora/actions/runs/47264536704
- Android artifact ID 15807194546 (37,237,832 bytes); ZIP SHA-256 9a2c5d7c95810aa1758a03ea01a444f3cdd61bdc380995ed2c4608b3ebf2242a; extracted APK SHA-256 c1541e9f5bbaee692998b307ee37bc516e36b35e89b4a70ceb3c8d6cfb2b1d7e.
- CI run 37 for rotating timetable commit 9ced8b0aa2ded755a8e854fe2a01f34dcc3c8256 passed: 8 Python migration tests, Node tests, TypeScript typecheck, Oxlint, Vite production build, Android Gradle debug APK build and notification manifest checks. https://github.com/kage049754/Dayora/actions/runs/47262489469
- Android artifact ID 15807217392 (37,233,573 bytes); ZIP SHA-256 e295d28f2acf956525dab64fb7cd304a4d2914b32d175c65114ecef5511fd721; extracted APK SHA-256 1aae8b3f4db1f48d0110073c206fdd42ebfa5026fb4063bd8562eb7254c4ddfa.
- Earlier runs 35, 39, 43 and 44 also passed their recorded checks; see their linked Actions runs in the repository history.

## Accessibility baseline update (2026-12-07)
- Commit `df5ceb2d9a27dc0a536d91841df5d2de708bd897` adds 44px minimum inline/block dimensions for aria-labelled icon buttons and role=button controls, plus 44px minimum height for text inputs, selects and textareas. Added a high-visibility `:focus-visible` outline and forced-colors fallback.
- CI run [#137](https://github.com/kage049754/Dayora/actions/runs/47674570433) passed both jobs. Regression tests for these CSS rules are included in run #151.
- This is a baseline improvement, not a completed WCAG audit. TalkBack, contrast review and physical-device touch verification remain open.

## Locally bundled fonts (verified 2026-12-07)
- Added Fontsource variable packages for Plus Jakarta Sans and Inter, both pinned to 5.3.0 and distributed under SIL Open Font License 1.1. Their variable-weight CSS is imported by the app entry point so Vite bundles the font files into the web build and Capacitor APK without remote font requests.
- Theme selection maps Plus Jakarta Sans and Inter to their bundled variable family names; System Font remains the OS-native fallback.
- Added regression tests for pinned versions, package-lock integrity, OFL license metadata, local imports and theme-family mappings.
- CI run [#151](https://github.com/kage049754/Dayora/actions/runs/47675192158) passed 75 Node tests, 12 Python/SQLite tests, typecheck, lint with zero warnings, production build, Android APK build, APK verification and artifact upload.
- APK artifact: [dayora-debug-apk](https://github.com/kage049754/Dayora/actions/runs/47675192158/artifacts/15997749950), archive SHA-256 `3afffe012550a6856c90fdc87212d85fe9f7e3bc013c314d41b8c3f9ffa3b9fb`.

## Verification boundaries
- CI confirms automated tests, typecheck, lint, web build, Android debug build, APK package/permission/ABI metadata and debug signature verification.
- Tests do not exercise real Capacitor Filesystem operations or a full SQLite backup-restore transaction/rollback.
- No emulator or physical-device install/runtime test has been performed.
- APK package metadata and debug signature were verified by CI for run #79; production signing remains unconfigured.
- No stable owner-controlled signing keystore or signing secrets are configured. CI debug signer changes between independent builds; in-place upgrade compatibility is therefore not guaranteed.

## Remaining gaps
- Physical Android backup export/restore, cancellation, large-file and rollback testing.
- Physical Android CSV share/download behavior and budget interaction testing.
- Offline/restart persistence, widget/notification runtime, safe-area and accessibility checks on a physical Android device.
- Activity-log retention and locally bundled fonts.
- End-to-end database/filesystem restore and rollback tests.
- Signed release builds using owner-controlled secrets.
- Non-fatal CI warnings: large Vite chunk, Gradle flatDir, Node 20 action deprecation and Node package deprecations.
