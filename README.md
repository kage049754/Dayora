# Dayora

**Offline-first personal planning for Android**

Dayora combines daily planning, expense tracking, savings goals, tasks, schedules and timetable tools in one local-first app. Core planner data is stored on-device in SQLite. The app does not require an account, remote backend, cloud sync, subscription or paid API.

## Current status

- App version: **1.0.6** (Android version code 7).
- Product name: **Dayora**.
- Android application ID: `com.dayflow.app` (kept stable for compatibility with existing app installs and local data).
- Repository: independent copy of Dayflow; upstream repository is not modified.
- Development branch: [`dayora/critical-high-improvements`](https://github.com/kage049754/Dayora/tree/dayora/critical-high-improvements).
- No new production release has been published.
- CI builds the web app and an Android debug APK. The latest successful build is [workflow run 47146921288](https://github.com/kage049754/Dayora/actions/runs/47146921288).

## Features

- **Dashboard:** planner overview and activity summaries.
- **Wallet:** expense tracking in Philippine pesos, with Food & Drinks, Transport and Others categories.
- **Monthly budgets:** overall and category limits, spending totals, remaining amounts and progress indicators. Budget values are stored as integer centavos.
- **Savings:** savings goals with current and target amounts.
- **Tasks:** All, Pending and Completed views; High, Medium and Low priorities; due dates and times.
- **Schedule:** one-time events and a separate weekly class timetable.
- **Timetable pictures:** local image storage and OCR scanning/review.
- **Profile and appearance:** local profile and theme preferences.
- **Backup and restore:** versioned JSON export/import for core planner records, preferences and activity history.

**Backup limitation:** the current JSON backup format does not include timetable photo binaries or OCR scan history. The Settings screen discloses this limitation. Do not treat the current backup as a complete archive of timetable media.

## Technology

| Area | Technology |
|---|---|
| UI | React 19, TypeScript |
| Build | Vite 8 |
| Navigation | React Router 7 |
| State | Zustand 5 |
| Styling | Tailwind CSS 3.4.17 and CSS variables |
| Icons and charts | Lucide React, Recharts |
| Lint and type checks | Oxlint, TypeScript |
| Android runtime | Capacitor 8 |
| Local database | SQLite via `@capacitor-community/sqlite` 8.x |
| OCR | Google ML Kit text recognition |
| Android build | Gradle, Android Gradle Plugin 8.13 |

The npm package retains the internal name `dayflow`; the user-facing application name is Dayora. The Android application ID and database name are intentionally unchanged.

## Data and architecture

SQLite is the source of truth for planner records. The current schema version is **7** and includes:

- `expenses`
- `savings_goals`
- `tasks`
- `schedule_activities`
- `class_schedule`
- `timetable_images`
- `timetable_scans`
- `timetable_scan_entries`
- `application_preferences`
- `activity_log`
- `monthly_budgets`

Database initialization and versioned migrations are in `src/database`. Data access is organized into repositories. The Zustand store retains the historical internal name `useDayflowStore`; that name is not the product name.

The app is designed for local/offline use. No cloud account or remote synchronization is required.

## Development

Requirements: Node.js 22+, npm, and (for Android builds) a compatible JDK and Android SDK.

```bash
npm ci
npm run typecheck
npm run lint
npm run build
```

For Android:

```bash
npx cap sync android
gradle assembleDebug
```

GitHub Actions performs the web checks and builds `android/app/build/outputs/apk/debug/app-debug.apk`. The resulting artifact is attached to the workflow run. CI build success is not a substitute for physical-device testing.

## Latest verified CI artifact

- Workflow: [Dayora CI run 47146921288](https://github.com/kage049754/Dayora/actions/runs/47146921288)
- Android debug APK artifact: [dayora-debug-apk](https://github.com/kage049754/Dayora/actions/runs/47146921288/artifacts/15746672198)
- Web distribution artifact: [dayora-web-dist](https://github.com/kage049754/Dayora/actions/runs/47146921288/artifacts/15746139426)

The debug APK is not a production release. It has not been installed or exercised on a physical Android device as part of this verification.

## Android signing

Debug builds use Gradle's debug signing configuration. A production release keystore is not included in the repository. Release signing can be configured with owner-controlled environment variables:

- `DAYFLOW_RELEASE_STORE_FILE`
- `DAYFLOW_RELEASE_STORE_PASSWORD`
- `DAYFLOW_RELEASE_KEY_ALIAS`
- `DAYFLOW_RELEASE_KEY_PASSWORD`

Never commit a keystore or its passwords. Release signing remains unconfigured until the owner supplies and stores the signing material securely.

## Known limitations and next work

- Timetable image files and OCR scan history are not yet included in JSON backups.
- Backup/restore, budget editing and data persistence still need runtime verification on Android.
- Local notifications, recurring tasks/events, rotating-week timetables and spending reports remain unfinished.
- Unit/integration tests for migrations, backup/restore and calculations are still needed.
- Physical-device install, offline use, restart persistence, safe-area and accessibility testing remain outstanding.
- The production build reports a large JavaScript chunk advisory. CI also reports upstream Node 20 action deprecation and Gradle `flatDir` warnings; these are non-fatal and require compatibility review before changing dependencies.
- Locally bundled fonts and a verified favicon are still outstanding.

## Project documentation

- [Roadmap](ROADMAP.md)
- [Implementation status and verification evidence](IMPLEMENTATION_STATUS.md)
- [UI/UX specification](docs/UI-UX-SPECIFICATION.md)
- [Database design](docs/DATABASE-DESIGN.md)
- [Entity relationship diagram](docs/ERD.md)
- [MIT License](LICENSE)
