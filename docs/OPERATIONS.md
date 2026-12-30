# Running, releasing and recovering JEEVERSE

## On your own computer

Node 22.13 or newer.

```
npm install
npm run dev        # http://localhost:8080, with a local SQLite file
npm test           # the same tests as CI
npm run lint && npm run build
```

## Settings on Render

The names are explained in `.env.example`. `DATABASE_URL` and `SUPER_ADMIN_EMAIL` are needed. `SUPER_ADMIN_EMAIL` is the address of the one super admin; it is not a secret. `AI_API_KEY` turns on the doubt helper, `MAIL_SCRIPT_URL` with `MAIL_SCRIPT_SECRET` the password emails, `GOOGLE_CLIENT_ID` with `GOOGLE_CLIENT_SECRET` Google sign-in. `CONTACT_EMAIL` is shown on the privacy page. The steps are in [MANUAL-CHECKS.md](MANUAL-CHECKS.md). When something looks wrong with these values, the log and Admin, Overview say what. Values belong only in Render, never in this repository. Admin, Overview shows which services are on.

## Releasing

`main` is the only permanent branch, and Render builds it. Everything else is a short-lived branch, deleted once its pull request is merged.

1. Work on a branch from `main` and open a pull request. CI runs lint, the build, and all tests on SQLite and PostgreSQL.
2. If the release changes the schema, make a backup first (below).
3. Merge to `main` and delete the branch. If Render does not start a deploy by itself, start one with Manual Deploy.
4. Check `/api/ready`: it must say `{"database":"postgres","works":true}`. Then open the site and sign in.

Render keeps the old version running until the new one answers `/api/health`.

## Going back to an earlier version

In Render, open Deploys, choose the last good one and press Rollback. Migrations only add tables and columns, so earlier versions keep working. Do not undo a migration by hand.

## Backing up

The database is on Neon, branch `production`. A Neon branch is a full copy at one moment, and it costs almost no space.

- Neon console, Branches, New branch, from `production`, named `backup-` and the date.
- The free plan allows 10 branches. Delete the oldest backup when there is no room.
- Make one before every schema change, and once a week while students use the site.

A Neon branch is in the same account as the original. For a copy outside Neon, run `pg_dump "$DATABASE_URL" -Fc -f jeeverse.dump` on your own computer once a month and keep the file private: it holds personal data.

## Recovering

**A few rows are wrong or missing.** Connect to the backup branch, read the rows, and put them back into `production`. Nothing else is touched.

**The whole database is damaged.**
1. In Render, suspend the service, so that nothing new is written.
2. In Neon, make a branch of `production` as it is now. It may still be needed.
3. Copy the connection string of the good backup branch and set it as `DATABASE_URL` in Render.
4. Resume the service and check `/api/ready` and the number of accounts in Admin, Overview.

What was written after the backup is lost, unless step 2 lets you copy it back.

This way back was rehearsed on 29 December 2026 with a test database: `pg_dump -Fc`, `pg_restore --no-owner` into an empty database, and the app started on the copy. All 34 tables were identical and the old account could sign in. Switching the live site to a backup has not been done, because it would interrupt the site.

**Lost admin access.** The owner of the address in `SUPER_ADMIN_EMAIL` becomes super admin when that address is proven: sign in with Google, or use "Forgot password?" once. To hand the site over, change the setting in Render. The new owner becomes super admin, and the one before an ordinary admin.

## Checking a backup

Run this on the backup branch and on `production` in the Neon SQL editor. The rows must be the same if nothing was written in between.

```sql
SELECT table_name, (xpath('/row/h/text()', query_to_xml(format('SELECT COUNT(*) || '' '' || md5(COALESCE(string_agg(t::text, ''|'' ORDER BY t::text), '''')) AS h FROM %I t', table_name), false, true, '')))[1]
FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1;
```
