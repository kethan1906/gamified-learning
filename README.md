# JEEVERSE

![React](https://img.shields.io/badge/React_18-16213e?logo=react) ![TypeScript](https://img.shields.io/badge/TypeScript-16213e?logo=typescript) ![Three.js](https://img.shields.io/badge/Three.js-16213e?logo=threedotjs) ![Vite](https://img.shields.io/badge/Vite-16213e?logo=vite) ![Express](https://img.shields.io/badge/Express_5-16213e?logo=express) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16213e?logo=postgresql)

**Live: https://jeeverse-kethan.onrender.com** (the free server sleeps when nobody is there, so the first visit can take about a minute)

JEEVERSE teaches JEE and NEET topics as 3D games. You calculate the launch, the circuit or the cross yourself, and then watch it happen. Practice, mock tests, revision, classrooms and multiplayer are built around the same syllabus.

| | |
| --- | --- |
| ![Start page](screenshots/landing.jpg) | ![Dashboard](screenshots/dashboard.jpg) |
| ![A solved level](screenshots/game-result.jpg) | ![Subjects and chapters](screenshots/subjects.jpg) |
| ![Dashboard, dark theme](screenshots/dashboard-dark.jpg) | ![Answer Arena, two players](screenshots/arena.jpg) |

**Contents:** [Features](#features) · [Games](#games) · [Technology](#technology-stack) · [Architecture](#architecture) · [Setup](#setup) · [Environment variables](#environment-variables) · [Database](#database) · [Deployment](#deployment) · [AI doubt answers](#ai-doubt-answers) · [Adding a game](#adding-a-game) · [API](#api) · [Testing](#testing) · [Limits](#known-limits)

## Overview

Exam preparation is long, and most of its feedback comes late, after a full test. JEEVERSE splits the syllabus into 64 units and 166 topics, taken from the official JEE Main 2027 and NEET documents, and gives almost every topic a small game about its one idea. You set the values, the scene shows what they do, and the working is explained with your own numbers.

It started as a hackathon prototype with a frontend only. The server, the database, the 3D games and multiplayer came later.

## Features

| Part | What it does |
| --- | --- |
| Games | 133 topic games with 666 levels, four driving, river and laboratory games, and DropZone. Each one is listed in its chapter. Together they cover **140 of 166 topics**: all of Physics, Chemistry and Mathematics, and 5 of 31 in Biology |
| Topic pages | Goals, a short explanation and a check question for all 166 topics, by class 11 and 12 |
| Practice and tests | Practice per unit, unit and subject tests, full mocks in the pattern of JEE Main 2027 (75 questions) and NEET 2026 (180), with negative marking and a clock on the server. Answers survive a lost connection, a closed tab and a server restart |
| Dashboard | What to do next, first steps for new students, the day's goal, this week beside the last, recent topics, weak chapters, set work and tests. Teachers get their classes and the students who may need a word |
| Search | Every page, chapter, topic and game, with Ctrl K or / |
| Question bank | 96 written questions, about 80 rules that compute new numbers each time, and fact tables |
| Revision | Missed questions come back after 1, 3, 7, 16 and 35 days. Questions can be bookmarked |
| Accounts | Email and password with a reset link by email, or Google. A privacy page, and deleting the account in Settings |
| Progress | XP, levels, coins, badges, day streaks, mastery per unit, game history |
| Leaderboard | All time or the last 7 days, everyone or friends. Students can hide themselves |
| Weekly cup | One game a week, five rounds that are the same for everybody, three tries each |
| Multiplayer | Rooms with codes, quick match with ratings, teams, a shared 3D arena, game duels, reconnecting |
| Classrooms | A teacher makes a classroom and students join with its code. Assignments and tests with due dates, teams, live matches, class insight with a CSV download, and a report per student |
| Doubts | Search over JEEVERSE's own notes. With an AI key, an answer written from them. Conversations are kept with the account, understand follow-ups, and can be cleared |
| Admin | Numbers on accounts, subjects, tests, games and server health; accounts, a team with chosen rights, games, questions, chapters and topics, lessons, reports and an audit log |
| Design | One design system, light and dark (follows the device, or chosen in Settings), with layouts for phone, tablet and desktop |
| Guests | Can play every game without an account. Scores stay on the device |
| App | Installable (PWA), with an offline page. This is not a native app |

## Games

<details><summary><b>Physics</b>: 66 of 66 topics</summary>

- **Physics and measurement:** Dimension Scales, Tolerance Shop
- **Kinematics:** Arc Strike, Ring Drone
- **Laws of motion:** Banked Curve, Dock Master, Ramp Crew
- **Work, energy and power:** Loop Master, Buffer Stop, Rail Yard
- **Rotational motion:** Crane Balance, Bridge Load, Rolling Race, Ice Spin
- **Gravitation:** Orbit Architect, Deep and High, Planet Clock
- **Properties of solids and liquids:** Hanging Platform, Venturi Tuner, Syrup Drop, Perfect Bath, Cabin Wall
- **Thermodynamics:** Piston Path, Gas Squeeze, Carnot Works
- **Kinetic theory of gases:** Molecule Box, Gas Blend
- **Oscillations and waves:** Clock Tower, Spring Lift, String Tuner, Beat Match
- **Electrostatics:** Field Pilot, Charge Balance, Flux Net, Volt Landscape, Capacitor Bank
- **Current electricity:** Circuit Forge, Wire Puller, Load Match, Balance Point
- **Magnetic effects of current and magnetism:** Beam Bender, Field Builder, Meter Maker, Magnet Sort
- **Electromagnetic induction and alternating currents:** Magnet Drop, Radio Tuner, Power Town
- **Electromagnetic waves:** Wave Rescue
- **Optics:** Lens Bench, Mirror Theatre, Fibre Guide, Scope Builder, Fringe Maker, Polaroid Dial
- **Dual nature of matter and radiation:** Light Catcher, Electron Lens
- **Atoms and nuclei:** Gold Foil, Binding Peak
- **Electronic devices:** Vault Logic, Steady Lamp, Zener Guard
- **Experimental skills:** Vernier Bench, Resonance Tube

</details>

<details><summary><b>Chemistry</b>: 46 of 46 topics</summary>

- **Some basic concepts in chemistry:** Atom Scales, Nothing Left, Formula Builder
- **Atomic structure:** Quantum Leap, Orbital Explorer, Electron Hotel
- **Chemical bonding and molecular structure:** Molecule Forge, Crystal Ladder, Bond Levels, Boiling Race
- **Chemical thermodynamics:** Two Routes, Tipping Point
- **Solutions:** Vapour Mix, Icy Road
- **Equilibrium:** Push and Pull, Steady pH
- **Redox reactions and electrochemistry:** Battery Builder, Electron Trade, Ion Race
- **Chemical kinetics:** Dose Timer, Rate Detective, Over the Hill
- **Classification of elements and periodicity:** Element Landscape
- **p-Block elements:** Block Town
- **d- and f-Block elements:** Colour Ions, Rare Shelf
- **Coordination compounds:** Ligand Seats, Split Level
- **Purification and characterisation of organic compounds:** Clean Split, Ash Detective
- **Some basic principles of organic chemistry:** Isomer Workshop, Charge Shelter
- **Hydrocarbons:** Molecule Twist, Double Bond Depot, Ring Traffic
- **Organic compounds containing halogens:** Flip or Leave
- **Organic compounds containing oxygen:** Proton Auction, Reaction Map
- **Organic compounds containing nitrogen:** Dye Works
- **Biomolecules:** Life Builder
- **Principles of practical chemistry:** Last Drop, Salt Mystery

</details>

<details><summary><b>Mathematics</b>: 23 of 23 topics</summary>

- **Sets, relations and functions:** Two Circles, Number Machines
- **Complex numbers and quadratic equations:** Turn and Stretch, Root Gates
- **Matrices and determinants:** Grid Bender, Where They Cross
- **Permutations and combinations:** Podium Count
- **Binomial theorem:** Triangle of Paths
- **Sequences and series:** Step by Step
- **Limits, continuity and differentiability:** Slope Surfer, Bridge the Gap, Biggest Box
- **Integral calculus:** Land Surveyor, Slope Hunter
- **Differential equations:** Follow the Flow
- **Coordinate geometry:** Cone Slicer, Laser Line, Ring Toss
- **Three-dimensional geometry:** Shortest Bridge
- **Vector algebra:** Vector Drone
- **Statistics and probability:** Balance of Data, Which Factory
- **Trigonometry:** Wave Match

</details>

<details><summary><b>Biology</b>: 5 of 31 topics</summary>

- **Cell structure and function:** Cell Explorer
- **Human physiology:** Heart Voyage, Kidney Run
- **Genetics and evolution:** Gene Garden, Gene Reader

</details>

**DropZone** is one island: jump from a plane, steer a parachute in the wind, take the recoil of foam balls, and stay inside a shrinking zone. The browser sends a list of inputs, and the server plays the same simulation again to get the score.

### Driving, river and laboratory games

| Game | Missions | What decides the score |
| --- | --- | --- |
| Velocity Rush | Hold the line; Two roads to B | Error from 20 m/s over 600 m; displacement, average velocity, route |
| Acceleration X | Perfect launch; Braking point | Gate speeds and uniformity of a; distance from the stop line |
| River Rush | Down and back; Let it drift; Fast or straight; Broken water | Leg times, drift, bow angle |
| Reaction Lab | Neutral ground; Golden rain; Paler blue; Hot pack, cold pack | Moles matched, products made, molarity, temperature |

Every mission follows one loop: lesson, calculate and commit to a number, play, then results with graphs of what you did against the ideal, worked maths and two JEE-style questions.

| | Keyboard | Touch |
| --- | --- | --- |
| Car | W, S, A, D or arrows; Space handbrake; Esc pause | Arrows steer; pedals are analogue, higher is harder |
| Boat | W, S, A, D or arrows | Arrows steer; pedals |
| Lab | Drag objects; drag the background to look; wheel to zoom; WASD to walk; Space to tilt | Drag; swipe; pinch; stick to walk |

## Technology stack

| Purpose | Technology |
| --- | --- |
| Language | TypeScript everywhere |
| Frontend | React 18, Vite 8, React Router 7, TanStack Query, Framer Motion |
| 3D | Three.js, without a wrapper |
| Styling | Tailwind CSS 3, Radix UI, Lucide icons |
| Forms and validation | React Hook Form, Zod (the server uses Zod too) |
| Server | Node.js 22, Express 5, `ws` for live matches, Helmet, express-rate-limit |
| Database | PostgreSQL in production (`pg`), SQLite for development (`node:sqlite`) |
| Tests | Vitest, Supertest. GitHub Actions runs them on both databases |
| Hosting | Render (one web service) and Neon (PostgreSQL) |

## Architecture

```text
Browser (React + Three.js)
   │  /api  JSON, session cookie          ┌── shared/   rules of every game, syllabus, XP, types
   │  /ws   live matches                  │             used by the browser AND the server
   ▼                                      │
One Node process  (Express + ws) ─────────┘
   │  serves the built frontend, the API and the sockets
   ▼
PostgreSQL (Neon)   or   an SQLite file (development)
```

```text
server/
├── index.ts, config.ts     start, settings, clean shutdown
├── app.ts                  routes, input checks, limits, static files
├── auth.ts                 accounts, scrypt passwords, sessions
├── db.ts, migrations.ts    one interface for both databases; numbered migrations
├── learn.ts                games, mastery, dashboard, weekly cup, lessons
├── papers.ts, quizService.ts, rewards.ts    tests, quizzes, XP, badges
├── people.ts, classrooms.ts, doubts.ts
├── roles.ts                who is admin, and what each admin address needs
├── admin.ts, contentAdmin.ts    accounts, numbers, games, questions, syllabus
├── realtime/               rooms, arena, duels, matchmaking
└── content/                questions, lessons and topic texts
modules/                    new games, one folder for each
shared/
├── syllabus.ts             64 units, 166 topics
├── games/                  the rules of every topic game
└── dropzone/               the island and its physics
src/
├── pages/, components/, hooks/, lib/
├── admin/                  the admin pages
├── topic/                  topic game screen and 3D scenes
├── jeeverse/               the four original games
├── match/, dropzone/       multiplayer screens, DropZone
└── styles/
tests/                      Vitest suites          dev/   tools for pictures and playtests
```

**The server decides.** The browser sends a move, never a score. The server judges it with the same code from `shared/`, stores it and pays the XP once. The exceptions are the four original games and the break games, which are measured in the browser: they stay on the player's own page and never count on the leaderboard.

**One set of design tokens.** Colours, sizes, radii and shadows of the pages, for both themes, are in `src/styles/tokens.css`. The components that use them are in `src/styles/index.css` and `src/components/ui/`, and the navigation is one list in `src/components/layout/nav.ts`. The full-screen games keep their own scope (`.jv`) with the same type, shapes and violet.

**Security.** Passwords are hashed with scrypt. The session token is in an `HttpOnly`, `SameSite=Strict` cookie, and only its hash is stored. Every admin and classroom route checks permission on the server. Inputs are checked with Zod, SQL uses parameters only, and sign-in is limited per visitor. A strict content security policy is set. Sockets from other sites are refused.

## Setup

You need Node.js 22.13 or newer. No database server is needed for development.

```bash
git clone https://github.com/kethan1906/jeeverse.git
cd jeeverse
npm install                  # no settings are needed
npm run dev                  # http://localhost:8080, API on port 3001
```

```bash
npm run build && npm start   # production build on http://localhost:3001
npm run seed                 # optional demo accounts: demo@jeeverse.dev / demo12345
```

Run `npm run seed` only on a local database, because that password is public.

## Environment variables

Every setting is optional in development. Copy `.env.example` to `.env` to change one. Never commit `.env`.

| Variable | On Render | Meaning |
| --- | --- | --- |
| `DATABASE_URL` | required | PostgreSQL address. On Render the server refuses to start without it, because local files are deleted at every restart |
| `SUPER_ADMIN_EMAIL` | required for admin | The address of the one super admin. The account gets the role once the address is proven. Not a secret |
| `COOKIE_SECURE` | `true` | Sends the session cookie over HTTPS only |
| `NODE_VERSION` | `22.22.0` | |
| `TRUST_PROXY` | `1` | Number of reverse proxies. On Render, limits use the visitor address from Cloudflare instead |
| `AI_API_KEY` | optional | Turns on AI answers to doubts |
| `AI_BASE_URL` | optional | Default `https://api.groq.com/openai/v1` |
| `AI_MODEL` | optional | Default `openai/gpt-oss-120b` |
| `MAIL_SCRIPT_URL`, `MAIL_SCRIPT_SECRET` | optional | Turns on "Forgot password" emails, see [below](#forgot-password-and-google) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | optional | Turns on "Continue with Google" |
| `SITE_URL` | not needed | Address of the site for links in emails. Render sets its own |
| `PORT` | set by Render | Default `3001` |
| `DATABASE_PATH` | not used | SQLite file, default `data/jeeverse.db` |

## Database

The tables are created and updated by numbered migrations in `server/migrations.ts` when the server starts. Migrations only add tables and columns, so an older version of the app still works after going back.

| Tables | Hold |
| --- | --- |
| `users`, `sessions`, `password_resets` | Accounts, password hashes, hashes of session tokens and of reset links |
| `plays`, `cup_entries`, `evidence` | Topic games, the weekly cup, and what each unit's mastery is based on |
| `attempts`, `answers`, `mastered`, `papers`, `saved_questions` | Quizzes, tests, revision and bookmarks |
| `xp_events`, `badges`, `coin_spends`, `notifications` | Rewards. Totals are added up from these, not stored twice |
| `matches`, `match_players`, `friendships` | Multiplayer and friends |
| `classrooms`, `classroom_members`, `assignments` | Classes and set work |
| `mission_runs`, `mission_questions`, `game_results` | The original games and the break games |
| `topic_progress`, `topic_visits`, `doubts` | Finished and opened topics, and doubts |
| `subject_edits`, `unit_edits`, `topic_names`, `topic_edits`, `lesson_edits`, `custom_questions`, `builtin_questions`, `game_settings`, `game_categories` | Content that admins changed or added |
| `admin_invites`, `reports`, `audit_log` | Invitations, reported mistakes, and who changed what |

**Backups.** On Neon a branch is a full copy of the database at that moment. Make one before every risky change: Neon console, Branches, New branch, from `production`. To go back, restore `production` from that branch in the console.

## Forgot password and Google

Both are off until their settings exist, and the site says so.

**Emails from your Gmail.** Render's free plan blocks the mail ports, so a small script in your own Google account sends the emails over HTTPS. Follow the four steps at the top of [`docs/gmail-sender.gs`](docs/gmail-sender.gs). A personal account may write to 100 addresses a day. Links work once, for 30 minutes, and signing in elsewhere ends when a password is changed.

**Continue with Google.** In the [Google Cloud console](https://console.cloud.google.com/) make an OAuth client of type *Web application* with the redirect address `https://<your site>/api/auth/google/callback`, publish the consent screen, and set the two values on Render. Only name and email are asked for. A Google sign-in joins an existing account by itself only when that address was proven before; otherwise the student signs in once and connects Google in Settings.

## Deployment

One Render web service from this repository:

| Setting | Value |
| --- | --- |
| Branch | `jeeverse` |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm start` |
| Health check path | `/api/health` |

1. Merge into `main`. GitHub Actions has to be green.
2. Make a Neon branch as a backup if the release has a migration.
3. Move `jeeverse` to the same commit: `git push origin main:jeeverse`.
4. In Render choose **Manual Deploy**, then **Deploy latest commit**, if the deploy does not start by itself.
5. Open `/api/ready`. It must say `{"database":"postgres","works":true}`.

A version that does not start leaves the previous one running. To go back, open the service in Render, then Events, and choose Rollback. Pages that are open during a release load themselves again when they need a file of the new version. `/api/health` does not touch the database, so that a free database can sleep.

`npm run build:static` builds the four original games alone into `dist-static/`, for any static host.

## AI doubt answers

Without a key, a doubt is answered with the matching notes, and the student is told so. To turn on written answers:

1. Sign in at https://console.groq.com, open **API Keys** and create a key.
2. In Render open the service, then **Environment**, add `AI_API_KEY` with the key as its value, and save with a deploy.
3. Open `/admin`, then Overview: the AI must be shown as on. Then ask a doubt.

The key stays on the server. The question and the matching notes are sent to the AI service, but no name or email. A follow-up within an hour also sends the last two questions and answers of that page. Each student can ask 30 doubts an hour and 120 a day. Questions are stored with the student's account; admins see only how many there were. If the service fails, students get the notes as before. Any service with an OpenAI-style API works through `AI_BASE_URL` and `AI_MODEL`.

## Adding a game

A new game is one folder, and nothing else has to be edited:

```bash
npm run game:topics                                      # where a game is missing
npm run game:new -- crate "Crate Push" laws.friction     # a small working game in modules/crate
npm run dev                                              # play it at http://localhost:8080/play/crate
npm run game:test -- crate                               # every check, for this game alone
```

`rules.ts` holds the texts, levels and judging, `scene.ts` the 3D drawing. Points, XP, progress, hints, matches and the page around the game come from the site. The whole way, from the ZIP to sending a finished game, is in the **[developer guide](docs/DEVELOPER-GUIDE.md)**. The rules for contributions are in [CONTRIBUTING.md](CONTRIBUTING.md).

The first 133 games are older and share files: rules in `shared/games/`, scenes in `src/topic/scenes/`, covers in `src/topic/covers/` (made by `dev/covers.py`). The weekly cup counts through `TOPIC_GAMES`, so its order never changes. To let new games into the cup, add a later week to `POOLS` in `server/learn.ts`.

## API

Errors are JSON: `{"error": "message"}`. Except for health, session, register, login and logout, every route needs a session. The main ones:

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/ready` | Whether the database answers, and which kind it is |
| `POST` | `/api/plays`, `/api/plays/:id/moves` | Start a level; send a move and get the verdict |
| `GET`, `POST` | `/api/cup`, `/api/cup/:round` | The weekly cup |
| `GET`, `POST` | `/api/papers`, `/api/papers/:id/submit` | Practice, tests and mocks |
| `POST` | `/api/doubts` | Ask a doubt |
| `GET` | `/api/health` | Liveness check |
| `GET` | `/api/session` | The signed-in user with stats, or `null` |
| `POST` | `/api/auth/register`, `/api/auth/login` | Create an account or sign in; sets the session cookie |
| `POST` | `/api/auth/logout` | End the session |
| `PATCH` | `/api/me` | Change `name` or `onLeaderboard` |
| `PUT` | `/api/me/password` | Change the password; signs out other devices |
| `GET`, `DELETE` | `/api/me/progress` | Accuracy and recent quizzes; or clear all progress |
| `GET` | `/api/subjects` | Subjects and chapters with your best scores |
| `GET` | `/api/chapters/:id` | Notes and formulas |
| `POST` | `/api/quizzes/:id/attempts` | Start or resume a quiz: a chapter id, `neet-1` to `neet-3`, or `daily` |
| `POST` | `/api/attempts/:id/answers` | Send `{questionId, choice}`; the last answer also returns the result |
| `GET` | `/api/leaderboard?period=all\|week` | Top 20 and your own position |
| `GET`, `POST` | `/api/notifications`, `/api/notifications/read` | List, or mark all as read |
| `GET`, `POST` | `/api/missions` | JEEVERSE save: read, or merge new runs into it |
| `GET`, `POST` | `/api/topics/:id`, `/api/topics/:id/check` | A topic page, and its question |
| `GET` | `/api/plays?before=` | Your game history |
| `GET`, `POST` | `/api/classrooms`, `/api/classrooms/join` | Your classrooms, make one, or join one |
| `GET`, `PATCH` | `/api/classrooms/:id` | One classroom; its teacher can change it |
| `GET` | `/api/assignments` | Open work from all your classrooms |
| `GET`, `POST` | `/api/games` | Game records, or save `{game, value}` |
| `GET` | `/api/content` | Names, texts and visibility that admins changed |

`/api/admin/*` needs an admin. What each address needs is listed in `server/roles.ts`.

## Testing

```bash
npm test          # Vitest, on SQLite
npm run lint
npm run build     # type check and production build
```

Set `TEST_DATABASE_URL` to an empty PostgreSQL database to run the same tests there. They cover accounts, permissions, scoring, XP, streaks, the leaderboard, the cup, classrooms, matches, restarts, hostile requests, and every level of every topic game. Two small suites cover the text of AI answers (it can never become markup) and topic progress. The screens themselves have no automated tests in this repository. They were checked in a headless browser at phone, tablet and desktop widths, in both themes.

## More documents

- [Developer guide](docs/DEVELOPER-GUIDE.md): make a game, test it and send it
- [Handbook](docs/HANDBOOK.md): how to change anything else
- [Guide for admins](docs/ADMIN.md), without code
- [Progress and plan](docs/PROGRESS.md)
- [How it is built](docs/ARCHITECTURE.md), with its security rules and limits
- [Running, releasing, backing up and recovering](docs/OPERATIONS.md)
- [Plan for downloadable apps](docs/APPS.md)
- [Game quality tracker](docs/GAMES.md)
- [Report of Stage 1](docs/STAGE-1.md), [testing report](docs/TESTING.md) and [what only a person can check](docs/MANUAL-CHECKS.md)


## Known limits

- 26 Biology topics have no game yet. The site says so on each of them.
- No teacher has reviewed the games, questions and topic texts.
- No previous-year questions and no videos are included. The admin tools for them are ready.
- Addresses are not verified at sign-up. A reset link or Google proves them later. Without the mail settings, a forgotten password needs an admin.
- Everybody signs up as a student. An admin makes somebody a teacher, who then sees only students who joined with the classroom code.
- A guest's topic game scores stay on the device and do not move to a new account. Scores of the four original games do.
- Rooms live in the memory of the one server, so a restart or the sleep of the free plan ends running matches.
- Frame rates on real phones have not been measured.

## Credits and license

Trees come from [EZ-Tree](https://github.com/dgreenheck/ez-tree) by Daniel Greenheck, MIT. The car is an original design built by `dev/car.py`. Everything else is generated by this code.

[MIT](LICENSE). By **M. Srinikethan**, B.Tech Data Science, VNR Vignana Jyothi Institute of Engineering and Technology. GitHub: [@kethan1906](https://github.com/kethan1906)
