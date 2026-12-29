# JEEVERSE

![React](https://img.shields.io/badge/React_18-16213e?logo=react) ![TypeScript](https://img.shields.io/badge/TypeScript-16213e?logo=typescript) ![Vite](https://img.shields.io/badge/Vite-16213e?logo=vite) ![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-16213e?logo=tailwindcss) ![Express](https://img.shields.io/badge/Express-16213e?logo=express) ![SQLite](https://img.shields.io/badge/SQLite-16213e?logo=sqlite)

JEEVERSE teaches JEE and NEET topics as 3D games. You calculate the launch, the circuit or the cross yourself, and then watch it happen. Practice, mock tests, revision and multiplayer are built around the same syllabus.

| | |
| --- | --- |
| ![Games](screenshots/games.jpg) | ![Dashboard](screenshots/dashboard.jpg) |
| ![Cell Explorer](screenshots/cell.jpg) | ![Answer Arena, two players](screenshots/arena.jpg) |

## What is built, and what is not

| Part | State |
| --- | --- |
| Syllabus index | 64 units and 166 topics from the official JEE Main 2027 and NEET documents, in `shared/syllabus.ts` |
| Topic games | 133 games with 5 to 12 levels each, and the 4 original games. Together they cover **140 of 166 topics**: every topic in Physics (66), Chemistry (46) and Mathematics (23), and 5 of 31 in Biology. The other 26 have a designed game that is not built, and the site says so |
| Multiplayer | Rooms with codes, quick match with ratings, teams, classrooms, a shared 3D arena, game duels, reconnecting, a weekly cup |
| Practice and tests | Practice per unit, unit and subject tests, full mocks in the pattern of JEE Main (75 questions) and NEET (180) |
| Question bank | 96 written questions, about 80 rules that compute new numbers each time, and fact tables. In a full mock some rules can appear in related forms |
| Previous-year questions | The tools are ready (import, source, year). **No questions are included**, because none may be shown without a verified source |
| Topic pages | All 166 topics have goals, a short explanation and one question that checks it, by class 11 and 12. They were written for this site, not copied from a textbook, and have not been reviewed by a teacher |
| Classrooms | A teacher makes a classroom, students join with its code. Assignments (a game, a topic or questions), teams, live matches, a report for each student. Progress is counted from what students did |
| Lessons | Key ideas and formulas for every unit. A video can be linked per unit in the admin pages; none is linked yet |
| Revision | Missed questions return after 1, 3, 7, 16 and 35 days |
| Doubts | Search over the notes. With an AI key, an answer written from them |
| Admin | Accounts (role, suspend, temporary password), activity, classrooms, a log of every change, questions, import, lessons, topic texts, hiding games, student reports |

### The topic games

| Game | Topic | You decide |
| --- | --- | --- |
| Arc Strike | Projectile motion | Speed and angle |
| Orbit Architect | Satellites and escape velocity | Launch speed and radius |
| Field Pilot | Force on a charge | The voltage between two plates |
| Circuit Forge | Resistor networks | Which resistors to use |
| Lens Bench | Image formation | Where the lens and screen stand |
| Molecule Forge | VSEPR and hybridisation | Lone pairs, hybridisation, shape |
| Quantum Leap | Bohr model | The photon, or the jump |
| Slope Surfer | Derivatives | Where a board is tangent, and its slope |
| Vector Drone | Vector algebra | How much of each vector to fly |
| Cell Explorer | Organelles | Which structure does each job |
| Heart Voyage | Circulation | The route of a red blood cell |
| Gene Garden | Inheritance | The genes of two parents |
| Loop Master | Work and energy | How high a coaster has to start |
| Banked Curve | Laws of motion | The tilt of a road |
| Clock Tower | Oscillations | The length of a pendulum |
| Beam Bender | Moving charges | The magnetic field around a beam |
| Light Catcher | Photoelectric effect | Light and stopping voltage |
| Vault Logic | Logic gates | Which gates open a vault |
| Battery Builder | Electrochemistry | The two electrodes |
| Dose Timer | Kinetics | When to give a dose, and how much |
| Cone Slicer | Conic sections | The angle of the cut |
| Land Surveyor | Area under a curve | Where a plot of land ends |
| Gene Reader | Gene expression | The message and its amino acids |
| Kidney Run | Excretion | What each part of a nephron does |
| Dimension Scales, Tolerance Shop | Units, errors | The powers in a formula; the error of a result |
| Ring Drone, Dock Master, Ramp Crew | Circular motion, momentum, friction | Acceleration, impulse, angle or force |
| Buffer Stop, Rail Yard | Work and energy, collisions | A spring; the speed of a wagon |
| Crane Balance, Bridge Load, Rolling Race, Ice Spin | Rotation | Where a mass hangs, where a truck parks, a head start, the reach of the arms |
| Deep and High, Planet Clock | Gravitation | Height or depth; an orbit or a year |
| Hanging Platform, Venturi Tuner, Syrup Drop, Perfect Bath, Cabin Wall | Matter | A wire, a throat, a bead, a mass, a thickness |

The newer games are built from three kits in `shared/games/kit.ts`: `lab` (set a value, the scene shows what it does), `exact` (whole numbers that must all be right) and `chooser` (decisions, each with its own reaction in the scene). Molecules are built from short formulas in `src/topic/scenes/atoms.ts`.

**Physics:** Piston Path (First law of thermodynamics), Gas Squeeze (Isothermal and adiabatic processes), Carnot Works (Second law and reversibility), Molecule Box (Gas pressure and rms speed), Gas Blend (Degrees of freedom and equipartition), Spring Lift (Simple harmonic motion), String Tuner (Standing waves), Beat Match (Superposition and beats), Charge Balance (Coulomb's law), Flux Net (Gauss's law), Volt Landscape (Potential and potential energy), Capacitor Bank (Capacitors and dielectrics), Wire Puller (Ohm's law and resistance), Load Match (Cells and internal resistance), Balance Point (Wheatstone and metre bridge), Field Builder (Biot-Savart and Ampere laws), Meter Maker (Galvanometer, ammeter and voltmeter), Magnet Sort (Magnetic materials), Magnet Drop (Faraday's and Lenz's laws), Radio Tuner (AC circuits and resonance), Power Town (Generators and transformers), Wave Rescue (Electromagnetic spectrum), Mirror Theatre (Reflection and mirrors), Fibre Guide (Refraction, prisms and total internal reflection), Scope Builder (Optical instruments), Fringe Maker (Interference and diffraction), Polaroid Dial (Polarisation), Electron Lens (Matter waves), Gold Foil (Rutherford and Bohr models), Binding Peak (Nuclear binding energy, fission and fusion), Steady Lamp (Diodes and rectifiers), Zener Guard (Zener, LED, photodiode and solar cell), Vernier Bench (Vernier calipers and screw gauge), Resonance Tube (Bench experiments).

**Chemistry:** Atom Scales (Mole concept), Nothing Left (Stoichiometry and limiting reagent), Formula Builder (Empirical and molecular formula), Orbital Explorer (Quantum numbers and orbitals), Electron Hotel (Electronic configuration), Crystal Ladder (Ionic bonding and lattice enthalpy), Bond Levels (Molecular orbital theory), Boiling Race (Hydrogen bonding and polarity), Two Routes (Hess's law), Tipping Point (Entropy and Gibbs energy), Vapour Mix (Raoult's law), Icy Road (Colligative properties), Push and Pull (Chemical equilibrium and Le Chatelier's principle), Steady pH (Buffers and pH), Electron Trade (Oxidation numbers and balancing), Ion Race (Conductance and Kohlrausch's law), Rate Detective (Rate laws and order), Over the Hill (Arrhenius equation), Last Drop (Titration), Element Landscape (Periodic trends), Block Town (Trends in groups 13 to 18), Colour Ions (Transition metals), Rare Shelf (Lanthanoids and actinoids), Ligand Seats (Isomerism and naming), Split Level (Crystal field theory), Clean Split (Purification methods), Ash Detective (Elemental analysis), Salt Mystery (Salt analysis), Isomer Workshop (Naming and isomerism), Charge Shelter (Electronic effects and intermediates), Molecule Twist (Alkanes and conformations), Double Bond Depot (Alkenes and alkynes), Ring Traffic (Aromatic substitution), Flip or Leave (SN1 and SN2 reactions), Proton Auction (Alcohols, phenols and ethers), Reaction Map (Aldehydes, ketones and acids), Dye Works (Amines and diazonium salts), Life Builder (Carbohydrates, proteins and nucleic acids).

**Mathematics:** Two Circles (Sets and relations), Number Machines (Functions and composition), Turn and Stretch (Argand plane and modulus), Root Gates (Quadratic equations and roots), Grid Bender (Matrices as transformations), Where They Cross (Determinants and linear systems), Podium Count (Permutations and combinations), Triangle of Paths (General and middle term), Step by Step (Arithmetic and geometric progressions), Wave Match (Trigonometric functions and identities), Bridge the Gap (Limits and continuity), Biggest Box (Maxima and minima), Slope Hunter (Methods of integration), Follow the Flow (First-order equations), Laser Line (Straight lines), Ring Toss (Circles), Shortest Bridge (Lines, planes and shortest distance), Balance of Data (Mean, variance and deviation), Which Factory (Probability and Bayes' theorem).

### DropZone

![DropZone](public/icons/wide.jpg)

A battle royale about physics on one island: jump from a plane, steer a parachute in the wind, take the recoil of foam balls, and stay inside a shrinking zone. 12 levels in four tiers, and random rounds for matches and classes. Nobody gets hurt: a popped bubble brings the plane back.

- `shared/dropzone/sim.ts` runs in fixed steps of 1/30 s from a list of inputs. The browser sends that list, and the server plays it again to get the score. A client never reports a score.
- Drag grows with v², with terminal speeds of 50 m/s in free fall, 72 head down and 7 under the canopy. Recoil is m·u = M·V. Foam balls fly without drag.
- `shared/dropzone/pilot.ts` is an autopilot. The tests use it to win every level.

### Installing the app

JEEVERSE is a progressive web app: a manifest, icons, and `public/sw.js`, which keeps built files and shows a page of its own when there is no connection. It never stores anything from `/api`. It is not a native app from a store.

### How the new parts work

- **Scores are judged on the server.** The rules of a topic game are pure functions in `shared/games`. The browser sends only what the player set, and the server works out the result with the same code. The four original games are real-time and still score in the browser, so they pay no leaderboard XP.
- **Add a topic game:** write its rules in `shared/games` (`kit.ts` shortens games in which a few numbers are set), register it in `shared/games/index.ts`, and add a scene in `src/topic/scenes`. The tests then check that every level, and 450 made-up ones, can be solved.
- **Multiplayer** is a WebSocket at `/ws` on the same server (`server/realtime`). The server moves the players, runs the clock and holds the answers. Rooms live in memory, so this version runs as **one process**; the file explains what to change for more. A restart ends running matches.
- **Permissions** are checked in `server/classrooms.ts` and `server/admin.ts`, not in the pages. A teacher reads only their own classrooms and the students in them. Other people get "not found".
- **Storage** is PostgreSQL when `DATABASE_URL` is set and SQLite otherwise. The same tests run on both.
- **Tile pictures** come from the games: `npm run dev`, then `python3 dev/covers.py`.

## The four original games

| Game | Missions | What decides the score |
| --- | --- | --- |
| Velocity Rush | Hold the line; Two roads to B | Error from 20 m/s over 600 m; displacement, average velocity, route |
| Acceleration X | Perfect launch; Braking point | Gate speeds and uniformity of a; distance from the stop line |
| River Rush | Down and back; Let it drift; Fast or straight; Broken water | Leg times, drift, bow angle |
| Reaction Lab | Neutral ground; Golden rain; Paler blue; Hot pack, cold pack | Moles matched, products made, molarity, temperature |

Every mission follows one loop: lesson, calculate and commit to a number, play, then a results screen with graphs of what you did against the ideal, worked maths with your own numbers, and two JEE-style questions. Your number is used in the game: it sets the car's acceleration, is painted on the road as your braking line, or sets the boat's bow.

![Results of a run: velocity, displacement and acceleration against the ideal](screenshots/jeeverse-graphs.jpg)

### Controls

| | Keyboard | Touch |
| --- | --- | --- |
| Car | W, S, A, D or arrows; Space handbrake; Esc pause | Arrows steer; pedals are analogue, higher is harder |
| Boat | W, S, A, D or arrows | Arrows steer; pedals |
| Lab | Drag objects; drag the background to look; wheel to zoom; WASD to walk; Space to tilt | Drag; swipe; pinch; stick to walk |

### How it is built

Rendering is plain Three.js rather than React Three Fiber, because the games step a fixed 120 Hz simulation and React then draws only the menus and overlay.

```text
shared/jeeverse.ts        missions, medals, XP, daily missions, achievements (used by browser and server)
src/jeeverse/
├── sim/                  pure physics and chemistry, no rendering: car, road, river, chemistry, scoring
├── core/                 stage, sky, terrain, trees, particles, audio, input, settings, saves
├── racing/  river/  lab/ the three game scenes
├── learning/content.ts   lessons, briefings and questions
└── ui/                   lobby scene, HUD, touch controls, charts, results
dev/                      test bench: bots that play every mission in a headless browser
```

- **Physics.** The pedal asks for an acceleration in m/s², and velocity changes only by integrating it. The boat's ground velocity is the vector sum of its velocity through the water and the local current, at every step.
- **Chemistry.** A closed list of 14 solutions and 4 solids. pH comes from solving the charge balance, precipitates from Ksp, and temperature from the moles that reacted. It is a teaching model: ideal solutions, 25 °C constants, volumes add, no heat lost.
- **Performance.** Low, Medium and High tiers, chosen automatically. Resolution drops if frames run long. Distant trees are pictures of the real models in one draw call. Each game loads only when opened.
- **VR later.** The lab takes input as rays (`grab`, `move`, `release`), so a WebXR controller can drive it without changing the chemistry.
- **Add a chapter.** Add the game to `shared/jeeverse.ts`, its text to `learning/content.ts`, and a scene that implements `Game` in `core/game.ts`.

Guests play without an account and their progress stays on the device. After signing in it moves to the account (`GET` and `POST /api/missions`).

`npm run build:static` builds the game alone into `dist-static/`, which any static host can serve.

### Deploying on Render

A Node web service with build command `npm ci --include=dev && npm run build`, start command `npm start`, and these variables:

| Variable | Value |
| --- | --- |
| `NODE_VERSION` | `22.22.0` |
| `COOKIE_SECURE` | `true` |
| `TRUST_PROXY` | `1` |
| `DATABASE_URL` | The address of a PostgreSQL database. **Without it every deploy and restart deletes all accounts.** Render's own free database expires after 30 days; Neon's free plan has no end date |
| `ADMIN_TOKEN` | A long random text. Enter it on `/admin` to make your account an admin |
| `AI_API_KEY` | Optional. A Groq key turns on AI answers to doubts (`AI_BASE_URL` and `AI_MODEL` choose another service) |

On Render the server refuses to start without `DATABASE_URL` (or `DATABASE_PATH` on a persistent disk). A deploy that does not start leaves the previous version running.

`/api/health` is for Render's health check and does not touch the database, so a sleeping free database can stay asleep. `/api/ready` says whether the database answers and which kind it is: open it after every deploy and look for `"database":"postgres","works":true`.

**Going back:** in Render, open the service, then Events, and choose Rollback on an earlier deploy. Migrations only add tables and columns.

The tables are created on the first start. The free plan sleeps when nobody is there, which also ends open rooms.

To rebuild the car model: `python3 dev/car.py` (needs numpy, scipy and manifold3d). To replay all missions with bots: `npm run dev`, then `python3 dev/play.py vr1 medium 5 20` or `python3 dev/lab.py` (needs Python Playwright).

### Limits

- Mission scores are measured in the browser, so they do not count on the leaderboard.
- Tuned in a headless browser without a GPU. Frame rates on real phones have not been measured.
- Sound and music are synthesised. There are no recorded engine or water sounds.
- Traffic follows its lane and does not react to you. There are no racing opponents and no nitro.

### Credits

Trees: generated with [EZ-Tree](https://github.com/dgreenheck/ez-tree) by Daniel Greenheck, MIT. The car is an original design built by `dev/car.py`. Everything else is generated by this code.

---

# The quizzes and the server

## Overview

The quiz side is for students preparing for NEET, JEE and similar exams. Read a chapter's key ideas, take a short quiz with an explanation after every answer, and earn XP, levels and badges.

It started as a hackathon prototype with a frontend only. The backend, the database and the 3D games came later.

## Problem Statement

Exam preparation is long and repetitive, and most of its feedback arrives late, after a full test. JEEVERSE splits it into six-question quizzes, explains each answer at once, and uses streaks, levels and a leaderboard to make coming back every day easier.

## Key Features

- 16 chapters in Physics, Chemistry, Biology and Mathematics, each with notes, formulas and six questions from easy to hard (96 questions in total).
- Three NEET practice papers of 12 questions that share no question.
- Instant feedback: the correct answer and an explanation after each question. Unfinished quizzes can be resumed for 24 hours.
- A daily mission of five questions, new each day, with bonus XP.
- XP, five levels, eight badges and day streaks, all calculated on the server.
- Leaderboard for all time or the last seven days, with an option to stay hidden.
- Accuracy by subject and quiz history on the profile page, and notifications for badges and level-ups.
- Three break games with saved records: tic-tac-toe, a reaction test and sudoku.
- Keyboard shortcuts in quizzes, and layouts for phone, tablet and desktop.

## Technology Stack

| Purpose | Technology |
| --- | --- |
| Language | TypeScript |
| Frontend | React 18, Vite, React Router, TanStack Query |
| Styling | Tailwind CSS, Radix UI (popover, switch), Framer Motion |
| Forms and validation | React Hook Form, Zod (also used on the server) |
| Backend | Node.js, Express 5 (REST API) |
| Database | SQLite, through Node's built-in `node:sqlite` |
| Tests | Vitest, Supertest |

## Screenshots

All screenshots show the demo data created by `npm run seed`.

![Home page with level, daily mission and subjects](screenshots/home.jpg)

| Feedback after each answer | Quiz result |
| --- | --- |
| ![Quiz question with explanation](screenshots/quiz-feedback.jpg) | ![Score ring with XP earned](screenshots/quiz-result.jpg) |

| Chapter notes | Leaderboard |
| --- | --- |
| ![Trigonometry notes with unit circle](screenshots/chapter-notes.jpg) | ![Leaderboard](screenshots/leaderboard.jpg) |

| Profile | Landing page |
| --- | --- |
| ![Profile with badges and accuracy](screenshots/profile.jpg) | ![Landing page](screenshots/landing.jpg) |

## System Architecture

```text
Browser (React)  --fetch /api + session cookie-->  Express API  -->  SQLite file
                                                     |
                                                     +--> question bank (server/content)
```

In production one Node process serves both the API and the built frontend. In development Vite serves the frontend on port 8080 and forwards `/api` to the API on port 3001.

### Project workflow

1. **Start:** `POST /api/quizzes/:id/attempts` opens an attempt and returns the questions **without** their answers.
2. **Answer:** each choice is sent to the API, which records it and returns whether it was right, the correct option and the explanation.
3. **Finish:** the last answer closes the attempt in the same database transaction. XP, streak, level and badges are calculated and notifications are written.
4. **Show:** the client refreshes the profile, leaderboard and notifications.

## Project Structure

```text
jeeverse/
├── server/
│   ├── app.ts              routes and input validation
│   ├── quizService.ts      attempts, scoring, XP, streaks, badges
│   ├── auth.ts             accounts, password hashing, sessions
│   ├── db.ts               SQLite connection and schema
│   ├── days.ts             calendar days and streaks in the user's time zone
│   ├── content/            question bank and quiz building
│   └── seed.ts             demo accounts
├── shared/                 levels, badges, XP values and API types used by both sides
├── src/
│   ├── pages/              one file per screen
│   ├── components/         layout, games and UI building blocks
│   ├── hooks/              session, saving game results
│   └── lib/                API client, form schemas, game logic
├── tests/                  Vitest suites
├── public/                 icon
└── screenshots/            images used in this README
```

## Getting Started

### Prerequisites

- Node.js 22.13 or newer (for the built-in SQLite module)

SQLite comes with Node, so there is no database server to install.

### Installation

```bash
git clone https://github.com/kethan1906/jeeverse.git
cd jeeverse
npm install
```

### Configuration

Every setting is optional. To change one, copy `.env.example` to `.env`.

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3001` | Port of the API (and of the whole app in production) |
| `DATABASE_URL` | empty | PostgreSQL address. Use it in production |
| `DATABASE_PATH` | `data/jeeverse.db` | SQLite file, created on first start |
| `COOKIE_SECURE` | `false` | Set to `true` when serving over HTTPS |
| `TRUST_PROXY` | empty | Set to `1` behind one reverse proxy |

### Database setup

The tables are created automatically. For demo accounts with some history, run:

```bash
npm run seed      # sign in with demo@jeeverse.dev / demo12345
```

Running it again recreates only the demo accounts.

### Running the application

```bash
npm run dev                     # development: http://localhost:8080

npm run build && npm start      # production: http://localhost:3001
```

Node prints a warning that its SQLite module is experimental. It is harmless.

### Using the app

1. **Learn:** open a subject, read a chapter's notes, then take its quiz. Click an option or press A, B, C or D.
2. **Daily mission:** five mixed questions, once a day.
3. **NEET:** 12-question papers across physics, chemistry and biology.
4. **Profile:** level, badges, accuracy by subject and recent quizzes.
5. **Settings:** name, password, leaderboard visibility, and clearing your progress.

## API Reference

Errors are JSON: `{"error": "message"}`. Every route below the first four needs a signed-in session.

| Method | Endpoint | Description |
| --- | --- | --- |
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

## Implementation Details

### Database design

| Table | Holds |
| --- | --- |
| `users` | Account, password hash, leaderboard visibility |
| `sessions` | SHA-256 of each session token and its expiry |
| `attempts` | One row per quiz taken: score, XP, and the user's local date for streaks |
| `answers` | Each answer in an attempt |
| `mastered` | Questions a user has answered correctly at least once |
| `classrooms`, `classroom_members`, `assignments` | Classes of a teacher, their students and teams, and work that is set |
| `topic_progress`, `topic_edits`, `audit_log` | Finished topics, texts changed by an admin, and what admins changed |
| `badges`, `notifications`, `game_results` | Rewards, messages and game records |
| `mission_runs`, `mission_questions` | JEEVERSE runs and solved questions |

Totals such as XP and streaks are calculated from `attempts`, not stored twice.

### Rules worth knowing

- **Quiz XP** is separate from the XP won in the games. It is 10, 20 or 30 for an easy, medium or hard question, paid only the first time it is answered correctly. Repeating a quiz is practice, not a way to climb the leaderboard.
- **Levels:** Novice Explorer (0), Curious Learner (150), Sharp Scholar (500), Master Mentor (1,000), Grand Master (1,600).
- **Streaks** follow the calendar in the user's own time zone.
- **Passwords** are hashed with scrypt. The session token is in an `HttpOnly`, `SameSite=Strict` cookie and only its hash is stored. Sign-in and registration are rate limited.
- **Tic-tac-toe** on hard uses minimax and cannot be beaten. **Sudoku** puzzles are generated in the browser and checked to have exactly one solution.

## Testing

```bash
npm test
npm run lint
npm run build     # type check and production build
```

The tests run the real API against an in-memory SQLite database. They cover accounts and sessions, scoring, answers that are repeated or sent for someone else's attempt, XP paid once, levels, badges, streaks across days and time zones, the leaderboard, and resetting progress. They also check the structure of the question bank, play every possible game against the hard tic-tac-toe opponent, and confirm that generated sudoku puzzles have one solution. The screens have no automated tests in this repository; they were exercised in a headless browser at phone, tablet and desktop widths.

## Limitations

- The three original NEET papers and the daily quiz draw on the 96 written questions only.
- Game results are measured in the browser and could be faked. They give no XP and appear only on the player's own page.
- There is no email service, so addresses are not verified. An admin can set a temporary password for somebody who forgot theirs.
- Anybody can choose "teacher" when signing up. A teacher sees only students who joined with the classroom code.
- The leaderboard refreshes every 30 seconds instead of updating live.
- A guest's topic game scores stay on the device and do not move to a new account.
- 3D performance was tested without a graphics card. Frame rates on real phones have not been measured.

## Future Improvements

These are **not implemented**.

- Games for the other topics of the syllabus.
- Verified previous-year questions and video lessons.
- Password reset by email.

## License

[MIT](LICENSE)

## Author

**M. Srinikethan**  
B.Tech, Data Science  
VNR Vignana Jyothi Institute of Engineering and Technology (VNR VJIET)  
GitHub: [@kethan1906](https://github.com/kethan1906)
