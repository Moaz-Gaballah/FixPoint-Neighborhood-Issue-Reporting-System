# Reports UI (`feat/reports-ui`)

Summary of the Reports UI added on top of `main` without modifying `backend/` or existing `landing` / `how-it-works` / `auth` work.

## Routes Added
Configured in `frontend/src/app/app.routes.ts` (matching the existing `router.navigate` targets in `LandingComponent` and `HowItWorksComponent`):
- `/reports/new` — **Report an Issue** (`ReportIssueComponent`)
- `/dashboard/reports` — **Track My Reports** (`TrackReportsComponent`)
- `/reports` — redirects to `/dashboard/reports`

## What Was Built
1. **Shared Reports Shell**
   - `ReportsHeaderComponent` (`features/reports/components/reports-header`): Sticky top nav matching Landing & How It Works, active route indicator (`aria-current="page"`), mobile secondary navigation bar, `AuthService`-backed user menu (initials, Escape-key close, logout), and `Explore the map` link.
   - `ReportsFooterComponent` (`features/reports/components/reports-footer`): Matches the Fixpoint cream footer with Legal links (`Privacy`, `Terms`, `Help`).

2. **Reports State & Mock-Ready Service** (`core/services/reports.service.ts`)
   - Signal-based `ReportsService` starting cleanly with `0` reports (`[]`), computed `statusCounts`, live Haversine-based nearby duplicate matching (`getNearbyDuplicates` filtering open public reports within 100 m in the selected category), real report upvote toggling (`toggleDuplicateUpvote`), `createReport(...)` (`FP-1001+`), and an optional `loadDemoReports()` preview helper.
   - Persists user-created reports safely in `sessionStorage` with validation and safe image URL checks (shows attached user photos or a `"No photo attached"` placeholder / category icon badge).
   - Ready to swap to HTTP endpoints (`/api/reports`) when backend report endpoints are added.

3. **Report an Issue Page** (`/reports/new`)
   - 3-step live progress header (`Issue details` -> `Location & nearby` -> `Review & submit`).
   - Category radio group (`Pothole`, `Streetlight`, `Garbage`, `Water leak`, `Graffiti`, `Other`), validated `Title`, `Description` with live `0/500` character counter, and accessible inline error messages (`role="alert"` + focus management).
   - Interactive Location card with click/keyboard-arrow (`ArrowUp/Down/Left/Right`) pin placement, address input, `Use my current location` (`navigator.geolocation` with graceful fallback), and live coordinate readout.
   - **Possible duplicates** panel synced live to category + pin coordinates against real open public reports within 100 m (starts cleanly at `"No similar reports found within 100 m"`, shows uploaded thumbnail or a clean category icon badge, supports `Upvote instead` and `This is different, continue`).
   - **Photos** drag-and-drop/file uploader (up to 5 photos; strictly validates `image/jpeg`, `image/png`, `image/webp` and `<= 5 MB`, revokes unused `blob:` URLs cleanly) + **Visibility** (`Public` / `Private`) selector.
   - Submitting appends the new report to `ReportsService` and navigates to `/dashboard/reports?selected=...&created=...`.

4. **Track My Reports Page** (`/dashboard/reports`)
   - Starts at `0` reports with an empty state (`Report your first issue` CTA + optional `Load demo reports` button).
   - Hero impact banner with `Report an issue` CTA and dismissible submission confirmation banner when redirected after creating a report.
   - 4 interactive status summary cards (`Received`, `Assigned`, `In progress`, `Resolved`) that toggle status filtering.
   - Search bar (filters by title, report ID, street, or category) + filter chips + empty-state reset.
   - Master-detail list and sticky desktop detail panel (`Selected report · FP-XXXX`) with cover photo (or `"No photo attached"` state), 4-stage vertical progress timeline, latest update callout, and privacy notice.

## Accessibility & Security Notes
- WCAG 2.1 AA landmarks (`Skip to main content`, `<main id="main-content">`), `aria-pressed` / `aria-checked` / `aria-current`, keyboard navigation on the pin map, and `>= 44px` touch targets.
- No hardcoded PII or credentials; no `innerHTML` usage; strict photo MIME/size validation and safe URL checks.

## Verification
- **Unit & component specs:** `npm --prefix frontend test -- --watch=false`
- **Production build:** `npm --prefix frontend run build` clean.
- **Responsive check:** Verified across Desktop (`1440×900`), Tablet (`768×1024`), and Mobile (`390×844`) with zero console errors and zero horizontal overflow.
