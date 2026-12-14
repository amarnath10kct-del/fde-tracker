# FDE Roadmap Tracker

A mobile-first personal tracker for the 24-week "Become a Forward Deployed Engineer" plan
(`FDE roadmap from scratch.xlsx`). Plan + progress live in Supabase; the app is a static
React PWA hosted on Vercel. Add it to your phone's home screen and use it like an app.

**Screens:** Today (task, done, hours, note, streak, missed-day alert, week goal) ·
Catch-up (open past days) · Plan (months → weeks → days) · Weeks (proof checklist + links) ·
Stats (progress, month goals, hours/week, 168-day heatmap).

## One-time setup (~10 min)

### 1. Supabase (free)
1. Create a project at https://supabase.com.
2. **SQL Editor** → paste and run `supabase/migrations/001_init.sql`, then `002_github.sql`,
   then `003_leetcode.sql` (in that order).
3. **SQL Editor** → paste and run `supabase/seed.sql` (the 168-day plan).
4. **Authentication → Users → Add user → Create new user**: your email + a password,
   tick *Auto Confirm User*.
5. **Authentication → Sign In / Providers → Email**: turn **off** "Allow new users to sign up"
   so nobody else can create an account.
6. **Project Settings → API**: copy the *Project URL* and the *anon public* key.

### 2. Run locally
```bash
cp .env.example .env      # paste the URL + anon key
npm install
npm run dev               # opens on http://localhost:5173 and your LAN IP (try it on your phone)
```

### 3. Deploy to Vercel (free)
1. Push this folder to a **private** GitHub repo.
2. https://vercel.com → *Add New Project* → import the repo (framework: Vite, auto-detected).
3. Add environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, deploy.
4. On your phone open the Vercel URL, sign in, then:
   - **iPhone (Safari):** Share → *Add to Home Screen*
   - **Android (Chrome):** ⋮ → *Install app* / *Add to Home screen*

You stay signed in; log in once per device.

## GitHub-verified days
Push your daily work to one **public** learning repo and the app marks that day done automatically,
with the commit link saved as proof ("Verified by GitHub").

1. Existing database: run `supabase/migrations/002_github.sql` once in the SQL editor
   (fresh setups already get it from `001_init.sql`).
2. Create a public repo (e.g. `fde-journey`) and push to it on each study day.
3. In the app: **Stats → GitHub learning repo** → enter `username/fde-journey` → Save.

The app checks GitHub when it opens or comes back to the foreground (at most every 10 min),
and from the **Check GitHub now** button on Today. A commit counts for the day it was made, in
your phone's local time. You can still tick days manually (e.g. mock interviews); those show as
"Self-reported". No GitHub token is needed (public API, 60 requests/hour).

## LeetCode tab
The workbook's **LeetCode plan** sheet (copied from the Claude Sheet) gives 1–2 problems per day,
grouped by pattern, with a review day every Sunday. The app checks your public LeetCode profile and
cross-checks it with the plan, problem by problem:

- solved on or before its day → **✓ On time** (counts for the streak; solving ahead counts)
- solved after its day → **✓ Caught up**
- day passed, not solved → **Missed** (shown in the catch-up list)
- a problem the plan repeats needs a **fresh** solve after its earlier appearance
- review day → re-solve N (usually 2) of that week's problems **on that day**
- anything else you solve → logged as an **extra** (still gets notes, revision, stats)

To change the plan: edit the **LeetCode plan** sheet. The `Problems` column takes markdown links,
plain "1480. Title" lines, or put slugs in the `Slugs` column. Then run `npm run seed`, and run the
new `seed.sql`.

Setup:
1. Run `supabase/migrations/003_leetcode.sql`, then the regenerated `supabase/seed.sql`.
2. In the app's **LeetCode** tab enter your username (profile must be public).

LeetCode only exposes your **last 20 accepted solutions**, so open the app at least once a day.
The check runs through `api/leetcode.ts` (a Vercel function, since LeetCode blocks browser calls);
`npm run dev` serves the same function locally.

## Home-screen widget (Android, KWGT)
Chrome can't add widgets for a web app, so the widget is built in [KWGT](https://play.google.com/store/apps/details?id=org.kustom.widget),
which reads a private JSON link from this app.

1. Run `supabase/migrations/004_widget.sql` in the Supabase SQL editor (once).
2. In the app: **Stats → Home-screen widget → Create widget link**, then **Copy link**. Keep it secret.
   **New link** replaces it (the old one stops working).
3. On the phone: long-press the home screen → Widgets → KWGT → pick a size → tap it → create an empty widget.
4. Add a **Text** item and set its text (tap the formula editor) to the ready-made `text` field:
   ```
   $wg("PASTE_LINK", json, ".text")$
   ```
   Or build your own from single fields. The field name must be in quotes: `$wg("PASTE_LINK", json, ".fde_streak")$`.
5. Save. KWGT refreshes the link on its own schedule (Settings → Update frequency).

Fields: `day`, `week`, `fde_streak`, `fde_best`, `fde_done`, `fde_total`, `fde_pct`, `fde_today` (✓/–),
`leet_streak`, `leet_solved`, `leet_total`, `leet_today` (✓ or `1/2`), `alert` (e.g. "Don't skip 2 days!"), `updated`, `text` (all of it in 2-3 lines).

The function (`api/widget.ts`) also checks GitHub and LeetCode live, so the numbers are right even if you haven't
opened the app today. Days follow `Asia/Kolkata`; set a `WIDGET_TZ` env var in Vercel for another timezone.
Results are cached for 5 minutes.

## Changing the plan
Edit the spreadsheet, then:
```bash
npm run seed              # regenerates supabase/seed.sql from the xlsx
```
and run the new `seed.sql` in the Supabase SQL editor. Your progress (`day_log`, `week_log`) is
kept, because it is stored separately and keyed by day/week number.

## Development
```bash
npm test                  # unit tests (dates, streaks, month %)
npm run build             # type-check + production build
python scripts/make_icons.py   # regenerate app icons
```

Corporate network note: if `npm install` fails with `SELF_SIGNED_CERT_IN_CHAIN`, run it with
`NODE_OPTIONS=--use-system-ca` (PowerShell: `$env:NODE_OPTIONS='--use-system-ca'`) so Node
trusts the Windows certificate store.

## How data is stored
| Table | What |
|---|---|
| `plan_months`, `plan_weeks`, `plan_days` | The roadmap from the spreadsheet (read-only) |
| `day_log` | Per day: done, hours, note |
| `week_log` | Per week: proof done, proof link |

Row-level security limits every progress row to the signed-in user. Day N's date is
14 Dec 2026 + (N − 1), computed in the app.
