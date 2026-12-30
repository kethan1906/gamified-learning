# How JEEVERSE is built

One Node process serves the API, the match server and the built client. One PostgreSQL database holds everything that must last.

| Part | Where | What it does |
| --- | --- | --- |
| Client | `src/` | React 18, Vite, TanStack Query. Every page is loaded when it is first opened. |
| Design | `src/styles/tokens.css`, `src/styles/index.css`, `src/components/ui` | One set of colours, sizes and components for light and dark. |
| Rules shared by both sides | `shared/` | Syllabus, game rules, progression, tests a teacher can set, API types. |
| Game modules | `modules/` | New games, one folder for each with rules, scene and cover. `npm run games` writes the lists that load them; tests check every module. |
| Game catalogue | `shared/games/catalogue.json` | Names and levels without the rules, so that listing games does not download them. Written by `npm run catalogue`; a test fails when it is out of date. |
| API | `server/app.ts` | Routes, input checks, limits. The work is in `learn`, `papers`, `classrooms`, `doubts`, `people`, `admin`, `recovery`. |
| Matches | `server/realtime/` | WebSocket rooms. The server holds the clock, the questions and the scores. |
| Roles | `server/roles.ts` | Who becomes super admin or admin, and what each address under `/api/admin` needs. |
| Changes by admins | `shared/content.ts`, `server/content/edits.ts`, `server/contentAdmin.ts` | Texts, visibility, chapters, topics and questions from the database, laid over what is in the code. |
| Database | `server/db.ts`, `server/migrations.ts` | PostgreSQL in production, SQLite for development and tests, one set of SQL. |

## Rules that keep it honest

- **The server judges.** The browser sends moves and answers, never scores. Rewards have a key of their own (`xp_events`), so each is paid once.
- **Answers of a timed paper are stored as they are given.** The browser keeps each one until the server has it (`src/lib/outbox.ts`) and sends them in order. A paper whose time has run out is marked with what it has.
- **Exam patterns are in one place**, `PATTERNS` in `server/content/bank.ts`, with the source and the date they were checked.
- **Progress is worked out, not stored.** Mastery comes from the `evidence` table: the latest 20 results of a chapter.
- **Roles are checked on the server** for every classroom and admin route. An admin address that is not listed in `server/roles.ts` is closed for everybody but the super admin.
- **Nobody can ask for a role.** Sign-up always makes a student. The super admin comes from `SUPER_ADMIN_EMAIL` plus a proven address, and no route can give, take or change that role.
- **The code is the ground, the database lies on top.** Lists such as the syllabus are restored to their built-in state and changed in place whenever an admin saves, so nothing is lost and every change can be taken back.
- **Migrations only add.** The previous version still runs on a newer schema, so a release can be rolled back.

## Security

Passwords are hashed with scrypt, and session and reset tokens are stored only as hashes. The session cookie is HttpOnly, SameSite=Strict and Secure. Writes from another origin are refused. The content security policy allows scripts only from the site itself. Limits: 10 wrong passwords for one email from one address in 15 minutes, 30 doubts an hour and 120 a day for each student. Personal answers are sent with `Cache-Control: no-store`, and the service worker never stores `/api`.

## Known limits

- Changes by admins are read at the start and after each change. A second server process would see those made through the first only after a restart.
- One server process. Match rooms live in its memory, so a restart ends running matches, and a second process would need shared rooms.
- The rules of the games are in the browser too, because it has to show the result of a move. A determined student could compute a solution from them. Test answers are never sent before the paper is handed in.
- The driving, river and laboratory games report their own medals. These pay no XP and do not count on the leaderboard.
- Answers given offline count only if they reach the server before the time is up.
