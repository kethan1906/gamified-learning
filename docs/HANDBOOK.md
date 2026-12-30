# Handbook for working on JEEVERSE

Written for somebody who is new to the code. Each part says where to look and what to type. More detail is in [ARCHITECTURE.md](ARCHITECTURE.md) and [OPERATIONS.md](OPERATIONS.md).

## The idea in five sentences

The **browser** (`src/`) draws pages and games. The **server** (`server/`) decides what is right, gives points and stores everything. Files in `shared/` are used by both, so a game is judged by the same rules everywhere. The **database** holds accounts, results and what admins changed. The built-in games, questions and texts are in the code, and admins lay their changes over them.

## Start it on your computer

You need Node 22.13 or newer and Git.

```
git clone https://github.com/kethan1906/jeeverse
cd jeeverse
npm install
npm run dev
```

Open http://localhost:8080. It uses its own small database file, never the live one. To be the super admin there, copy `.env.example` to `.env`, set `SUPER_ADMIN_EMAIL` to an address, sign up with it, and prove it by hand, because no email is sent on your computer: `node -e "new (require('node:sqlite').DatabaseSync)('data/jeeverse.db').exec('UPDATE users SET email_verified = 1')"`. Then sign in again.

## Where things are

| You want to change | Look in |
| --- | --- |
| A page | `src/pages/`, one file for each page |
| The admin pages | `src/admin/`, one file for each section |
| Colours, sizes | `src/styles/tokens.css` |
| Buttons, panels, dialogs | `src/components/ui/index.tsx` |
| What a game is and how it is judged | `shared/games/`, one file for each group of games |
| How a game looks in 3D | `src/topic/scenes/` |
| The frame around every topic game: controls, tries, hints, results, restart | `src/topic/Workbench.tsx`, `src/pages/PlayPage.tsx` |
| DropZone | `shared/dropzone/`, `src/dropzone/` |
| Driving, river, laboratory | `src/jeeverse/` |
| Live matches | `server/realtime/`, `src/match/` |
| XP, levels, badges | `shared/progression.ts`, `server/rewards.ts` |
| The syllabus | `shared/syllabus.ts` |
| Built-in questions | `server/content/` |
| Sign-in | `server/auth.ts`, `server/recovery.ts` |
| Roles | `server/roles.ts` |
| What admins changed, laid over the code | `shared/content.ts`, `server/content/edits.ts` |
| Database tables | `server/migrations.ts` |

## How a game is built

Every topic game has the same parts, so a new one gets points, tries, hints, progress, matches and the weekly cup without extra work.

| Part | Where | Shared by all games |
| --- | --- | --- |
| Rules, levels, judging, worked solution | One object in `shared/games/` | No |
| Drawing | One scene in `src/topic/scenes/` | No |
| Controls, tries, hint, result, play again | `Workbench`, `PlayPage` | Yes |
| Score after tries and hints, XP | `finalScore`, `levelXp` in `shared/games/index.ts` | Yes |
| Saving and mastery | `server/learn.ts` | Yes |
| Name, description, steps, levels on or off, category | Admin, Games | Yes |

The server judges every move again with the same rules. The browser never sends a score.

## Add a new game

The steps with all details are in the [README](../README.md#adding-a-game). In short:

1. **Rules.** Copy a small game in `shared/games/` that is close to your idea. Give it a new `id`, its `topic` from the syllabus, texts, and at least five `levels` with a `solution` each.
2. **List it** at the **end** of `TOPIC_GAMES` in `shared/games/index.ts`. The weekly cup counts through that list.
3. **Scene.** Draw it in `src/topic/scenes/` and list it in `scenes/index.ts`.
4. Run `npm run catalogue`, so that lists know its name, and make the cover with `dev/covers.py`.
5. Run `npm test`. The tests solve every level with your `solution` and make sure that no level is solved before the student does anything.
6. Play every level yourself, also at the size of a phone.

A new **level** is a new entry in `levels` of that game, then steps 4 to 6. Never change the `id` of a game, a level, a topic or a chapter: results are stored under it.

## Add questions and texts

Use the admin pages, see [ADMIN.md](ADMIN.md). Nothing has to be released for that.

## Accounts and roles

- A session lasts 30 days, and ends on every device when the password is reset.
- Everybody starts as a student. `server/roles.ts` is the only place that decides who becomes what.
- Every address under `/api/admin` goes through `guard` in that file. A new one that is not in its list is open to the super admin only, so forgetting it is safe.
- What an admin may do is stored in `users.permissions`. The names are in `PERMISSIONS` in `shared/types.ts`.

## Change the database

Add a new entry at the end of `server/migrations.ts`, and never edit an old one. Only add tables and columns. Then the version before still runs, and a release can be taken back. Make a backup first, see [OPERATIONS.md](OPERATIONS.md).

## Test and release

```
npm run lint
npm run build
npm test
```

Then follow "Releasing" in [OPERATIONS.md](OPERATIONS.md). After a release, `npm run live` looks at the live site from outside.

## When something is wrong

| What you see | Usual reason | What to do |
| --- | --- | --- |
| The first visit takes about a minute, or shows "502" once | Render's free plan puts the site to sleep after 15 quiet minutes | Wait and load again. A paid plan stays awake |
| "Google sign-in is not ready on this site yet" | Google refuses the address, the ID or the secret | The Render log says which one, at every start |
| "JEEVERSE cannot send emails at the moment" | The Gmail script refuses | The Render log says why. See the top of `gmail-sender.gs` |
| You are not super admin | The address in `SUPER_ADMIN_EMAIL` is different, or not proven | Check the spelling in Render. Sign in with Google once |
| An invited admin is still a student | They have not proven the address | They sign in with Google, or use "Forgot password?" once, then sign in |
| A change in Admin is not visible | The page was open before | Load it again |
| "This page could not be shown" | A mistake in a page | Open the browser's console (F12) and copy the red text |
| The server does not start | A setting or a migration | Read the last lines of the Render log. Render keeps the old version running |
