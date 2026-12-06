# Staging: test changes before they go live

Every change to Sesh arrives as a pull request. Each pull request gets its
own **test build** on Netlify, connected to a **separate test database**, so
you can click around, try the admin queue and break things without touching
real skaters or the live site.

- **Approve** a change: merge the pull request. Netlify then deploys it to
  the live site.
- **Reject** a change: close the pull request. Nothing reaches the live site.

Test builds show a yellow **TEST BUILD · TEST DATA** badge at the top, so
you always know which one you are on.

## One-time setup

### 1. Create the test database

1. On [supabase.com](https://supabase.com), create a **new** project, e.g.
   `sesh-staging`. Free tier is fine.
2. Open **SQL Editor**, paste the whole of
   [`supabase/staging/setup.sql`](supabase/staging/setup.sql) and press
   **Run**. It creates every table, the 8 Lagos spots, heatmap history, three
   test accounts and a review queue. If anything fails, nothing is kept.
3. **Authentication → URL Configuration**: set *Site URL* to your Netlify
   site, and add these to *Redirect URLs* (replace `YOUR-SITE`) so sign-up
   and password-reset links work on test builds:
   ```
   https://deploy-preview-*--YOUR-SITE.netlify.app/**
   https://*--YOUR-SITE.netlify.app/**
   ```
4. **Realtime**: confirm it is on for the `sessions` table (the script adds
   it to the publication).
5. Note the project URL and publishable (anon) key from **Project Settings →
   API**.

### 2. Point test builds at it on Netlify

1. Netlify → your site → **Site configuration → Environment variables**.
2. Edit `NEXT_PUBLIC_SUPABASE_URL`, choose **Different value for each deploy
   context**, and set:
   - *Production*: the live project URL (unchanged)
   - *Deploy Previews* and *Branch deploys*: the **test** project URL
3. Do the same for `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
4. **Site configuration → Build & deploy → Branches and deploy contexts**:
   make sure *Deploy Previews* is on for pull requests.

`netlify.toml` already marks previews and branch deploys as test builds
(the badge, plus the DevTools buttons for adding mock skaters to a session).

### 3. (Optional) Stop unreviewed changes going live

GitHub → repository **Settings → Branches → Add rule** for `main`: tick
*Require a pull request before merging* and *Require status checks to pass*
(choose **Checks**). Then nothing reaches the live site without going through
a pull request you merged.

## Reviewing a change

1. Open the pull request on GitHub.
2. Wait for **Checks** (typecheck, lint, build) to go green, and for Netlify's
   bot to post the **Deploy Preview** link.
3. Open the preview, sign in with a test account and try the change.
4. Merge to approve, or close to reject (leave a comment saying why if you
   want it fixed instead).

## Test accounts

All passwords: `sesh-test-1234`

| Email | Role |
| --- | --- |
| `yanmife@example.com` | Admin: sees the **Backroom** and can approve or reject |
| `tunde@example.com` | Ordinary skater |
| `chidi@example.com` | Ordinary skater |

The Backroom starts with two spot submissions (*Lekki Plaza Ledges (test)*,
*Yaba Handrail (test)*) and two suggested edits (to *Stadium* and *Waf
Skatepark*). Sign in as tunde or chidi to submit more, then switch to yanmife
to review them.

**Top the queue back up**: run
[`supabase/staging/review_queue.sql`](supabase/staging/review_queue.sql) in the
test project's SQL Editor. It puts the test spots back to pending and re-opens
the edits.

## Keeping the test database up to date

When a pull request adds a migration in `supabase/migrations/`, run that file
in the **test** project's SQL Editor first and try the preview; run it on the
live project only after you merge.

To rebuild the test database from scratch after adding migrations, run
`supabase/staging/build_setup.sh` to regenerate `setup.sql`, then run it on a
fresh project.

Never run anything in `supabase/staging/` on the live project: it creates
accounts with the shared password above.
