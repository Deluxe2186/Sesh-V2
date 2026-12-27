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

## How it is wired up

- **Test database:** the Supabase project `sesh-staging`
  (`izqvjhzubatwlkjsamuv`), built from
  [`supabase/staging/setup.sql`](supabase/staging/setup.sql).
- **Test builds:** `netlify.toml` points deploy previews and branch deploys
  at `sesh-staging`, shows the badge and turns on the DevTools buttons for
  adding mock skaters to a session. Production is untouched and keeps the
  live project from Netlify's dashboard settings.

Still to do in the Supabase dashboard, only if you want sign-up emails and
password-reset links to work on test builds (the test accounts below sign in
without them): in `sesh-staging`, **Authentication → URL Configuration**, add
these to *Redirect URLs*:

```
https://deploy-preview-*--seshng.netlify.app/**
https://*--seshng.netlify.app/**
```

### Rebuilding the test database

To start again from scratch, create an empty Supabase project, paste the whole
of `setup.sql` into its **SQL Editor** and press **Run** (it runs as one
transaction, so a failure keeps nothing). Then put the new project's URL and
publishable key in the two staging blocks of `netlify.toml`.

### Optional: stop unreviewed changes going live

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
