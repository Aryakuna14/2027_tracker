# 2027 — Personal OS

A local first planning and tracking workspace for 2027. IndexedDB remains the local working store. Optional cross-device sync uses Supabase Auth and a per-user cloud workspace with row-level security and revision checks.

## Run locally

```powershell
npm install
npm run dev
```

Open the localhost URL Vite prints. To check a production build:

```powershell
npm run build
npm run preview
```

## GitHub Pages deployment

Pushing to `main` runs the GitHub Actions workflow in `.github/workflows/deploy-pages.yml`. After the first successful run, the site is available at `https://aryakuna14.github.io/2027_tracker/`.

For cloud sync in the hosted build, add these repository **Actions variables** under Settings → Secrets and variables → Actions → Variables:

- `VITE_SUPABASE_URL` — the Supabase project URL.
- `VITE_SUPABASE_ANON_KEY` — the publishable/anon client key. This value is included in the public browser bundle by design; never use a service-role key here.

Then in Supabase Auth → URL Configuration, set the hosted site URL and allow `https://aryakuna14.github.io/2027_tracker/` as a redirect URL. The app remains local-first if the variables are absent, but cloud sync will show as unavailable.

## Data

Use **Settings → Data & privacy** to download or restore a JSON backup. Restoring replaces the current browser workspace. Journal entries stay on this device, but browser storage is not encrypted; use a trusted device account and keep backups private.

The starter list of GATE ECE subjects and engineering skills is reference structure. It does not contain recorded study or practice activity. Financial records, goals, tasks, workouts, habits, reviews, and journal entries start empty.

## Supabase sync setup

1. Create a Supabase project and copy the project URL and **publishable** key from Project Settings → API Keys.
2. Copy `.env.example` to `.env.local`, then set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. These values are public client configuration; never put a service-role key in the browser.
3. In the Supabase SQL Editor, run `supabase/migrations/202612290001_workspace_sync.sql`.
4. Run `supabase/migrations/202612290002_workspace_table_grants.sql` and `supabase/migrations/202612290003_block_local_only_workspace_data.sql` if they are not already applied.
5. Enable email/password sign-in in Supabase Auth. Configure the allowed site and redirect URLs for the deployed origin (password recovery returns to that origin).
6. Run `supabase/migrations/202612290004_self_service_account_deletion.sql` to enable the Settings → Cloud sync account-deletion control.
7. Restart Vite and open Settings → Cloud sync. The first sign-in asks whether to keep local data, use the cloud copy, or merge by record ID.

The migration stores one JSON workspace per authenticated user. RLS limits row access to `auth.uid()`. The save RPC uses a revision compare-and-swap; conflicting writes stop and require a user choice. Supabase Auth manages sessions and token refresh. The browser SDK persists its session in browser storage, so protect the device against XSS and shared-profile access. TLS protects transport, but workspace data is **not end-to-end encrypted** and is readable by the Supabase project/database administrators. Do not use this setup where app-layer encryption is required.

Offline edits remain in IndexedDB. Reconnection retries pending saves; if another device has advanced the cloud revision, the app pauses automatic writes and offers local, cloud, or ID-based merge. Test this with two authenticated devices before relying on it for important records.

## Limits in this phase

Cloud setup requires applying the migration and enabling Auth in the Supabase dashboard. Scheduled browser backups and service-worker push notifications need the app to be hosted on HTTPS; notifications while the browser is closed also need a push provider and server-side sender. Progress-photo uploads need a private Storage bucket and policies. Recurrence rules, planner drag-and-drop, and background notification delivery are not yet implemented.

## Product setup and release readiness

- The app has no root `LICENSE` file. A public GitHub repository does not automatically grant a license to reuse the app code. Review ownership and every dependency/asset license before commercial distribution.
- `privacy.html` and `terms.html` explain current data behavior and include publisher/contact placeholders. Replace them and obtain review appropriate to the markets served before onboarding customers.
- `SECURITY.md` contains the security boundaries and incident response runbook. Add a monitored private vulnerability contact before a public launch.
- `docs/production-readiness.md` lists legal, privacy, security, reliability, and operating checks that remain before a paid product launch.
- `docs/dependency-license-inventory.md` records license metadata from the current npm lockfile; it is an audit aid, not legal clearance.
- Password recovery uses Supabase Auth email links. It requires the deployed origin to be present in Supabase Auth URL Configuration.
- Account deletion removes the Supabase Auth identity and its cascaded cloud workspace. Local IndexedDB records and exported JSON files remain on users’ devices and are not removed by cloud account deletion.
