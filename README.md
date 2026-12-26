# BTR Bites

![React](https://img.shields.io/badge/React_18-16213e?logo=react) ![TypeScript](https://img.shields.io/badge/TypeScript-16213e?logo=typescript) ![Vite](https://img.shields.io/badge/Vite-16213e?logo=vite) ![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-16213e?logo=tailwindcss) ![Express](https://img.shields.io/badge/Express-16213e?logo=express) ![SQLite](https://img.shields.io/badge/SQLite-16213e?logo=sqlite)

## Overview

BTR Bites (Quiz Quest) is a gamified learning app for students preparing for NEET, JEE and similar exams. Read a chapter's key ideas, take a short quiz with an explanation after every answer, and earn XP, levels and badges.

It started as a hackathon prototype with a frontend only. This version adds the backend and database that were on the prototype's roadmap.

## Problem Statement

Exam preparation is long and repetitive, and most of its feedback arrives late, after a full test. BTR Bites splits it into six-question quizzes, explains each answer at once, and uses streaks, levels and a leaderboard to make coming back every day easier.

## Key Features

- 16 chapters in Physics, Chemistry, Biology and Mathematics, each with notes, formulas and six questions from easy to hard (96 questions in total).
- Three NEET practice papers of 12 questions that share no question.
- Instant feedback: the correct answer and an explanation after each question. Unfinished quizzes can be resumed for 24 hours.
- A daily mission of five questions, new each day, with bonus XP.
- XP, five levels, eight badges and day streaks, all calculated on the server.
- Leaderboard for all time or the last seven days, with an option to stay hidden.
- Accuracy by subject and quiz history on the profile page, and notifications for badges and level-ups.
- Three break games with saved records: tic-tac-toe, a reaction test and sudoku.
- Light and dark theme, keyboard shortcuts in quizzes, and layouts for phone, tablet and desktop.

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

![Home page with level, daily mission and subjects](screenshots/home.png)

| Feedback after each answer | Quiz result |
| --- | --- |
| ![Quiz question with explanation](screenshots/quiz-feedback.png) | ![Score ring with XP earned](screenshots/quiz-result.png) |

| Chapter notes | Leaderboard |
| --- | --- |
| ![Trigonometry notes with unit circle](screenshots/chapter-notes.png) | ![Leaderboard](screenshots/leaderboard.png) |

| Profile in the dark theme | Landing page |
| --- | --- |
| ![Profile with badges and accuracy](screenshots/profile-dark.png) | ![Landing page](screenshots/landing.png) |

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
gamified-learning/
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
│   ├── hooks/              session, theme, saving game results
│   └── lib/                API client, form schemas, game logic
├── tests/                  Vitest suites
├── public/                 icon and theme script
└── screenshots/            images used in this README
```

## Getting Started

### Prerequisites

- Node.js 22.13 or newer (for the built-in SQLite module)

SQLite comes with Node, so there is no database server to install.

### Installation

```bash
git clone https://github.com/kethan1906/gamified-learning.git
cd gamified-learning
npm install
```

### Configuration

Every setting is optional. To change one, copy `.env.example` to `.env`.

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3001` | Port of the API (and of the whole app in production) |
| `DATABASE_PATH` | `data/btr-bites.db` | SQLite file, created on first start |
| `COOKIE_SECURE` | `false` | Set to `true` when serving over HTTPS |
| `TRUST_PROXY` | empty | Set to `1` behind one reverse proxy |

### Database setup

The tables are created automatically. For demo accounts with some history, run:

```bash
npm run seed      # sign in with demo@btrbites.dev / demo12345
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
5. **Settings:** name, password, theme, leaderboard visibility, and clearing your progress.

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
| `badges`, `notifications`, `game_results` | Rewards, messages and game records |

Totals such as XP and streaks are calculated from `attempts`, not stored twice.

### Rules worth knowing

- **XP:** 10, 20 or 30 for an easy, medium or hard question, paid only the first time it is answered correctly. Repeating a quiz is practice, not a way to climb the leaderboard.
- **Levels:** Novice Explorer (0), Curious Learner (150), Sharp Scholar (500), Master Mentor (1,000), Grand Master (1,600).
- **Streaks** follow the calendar in the user's own time zone.
- **Passwords** are hashed with scrypt. The session token is in an `HttpOnly`, `SameSite=Strict` cookie and only its hash is stored. Sign-in and registration are rate limited.
- **Tic-tac-toe** on hard uses minimax and cannot be beaten. **Sudoku** puzzles are generated in the browser and checked to have exactly one solution.

## Testing

```bash
npm test          # 34 tests
npm run lint
npm run build     # type check and production build
```

The tests run the real API against an in-memory SQLite database. They cover accounts and sessions, scoring, answers that are repeated or sent for someone else's attempt, XP paid once, levels, badges, streaks across days and time zones, the leaderboard, and resetting progress. They also check the structure of the question bank, play every possible game against the hard tic-tac-toe opponent, and confirm that generated sudoku puzzles have one solution. The screens have no automated tests in this repository; they were exercised in a headless browser at phone, tablet and desktop widths.

## Limitations

- The question bank is small (96 questions), so NEET papers and daily missions reuse chapter questions.
- Game results are measured in the browser and could be faked. They give no XP and appear only on the player's own page.
- There is no email service, so accounts have no address verification or password reset.
- SQLite suits a single server. The leaderboard refreshes every 30 seconds instead of updating live.

## Future Improvements

These are **not implemented**.

- A larger question bank and JEE-style numerical questions.
- Timed exam mode with negative marking.
- Quiz suggestions based on weak chapters.
- Password reset by email.

## License

[MIT](LICENSE)

## Author

**M. Srinikethan**  
B.Tech, Data Science  
VNR Vignana Jyothi Institute of Engineering and Technology (VNR VJIET)  
GitHub: [@kethan1906](https://github.com/kethan1906)
