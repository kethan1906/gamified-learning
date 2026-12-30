# Progress and plan

The place to look before continuing. Last change: 30 December 2026.

## What exists

| Part | State |
| --- | --- |
| Accounts: sign-up, sign-in, sign-out, sessions of 30 days, change and reset of the password, deletion | Working. The reset was used on the live site |
| Google sign-in, connecting and joining accounts | Built and tested with a stand-in. Google accepts the live settings |
| 166 topics with text and a check question, 138 games, practice, mocks, revision, doubts with AI | Working |
| Weekly cup, leaderboard, friends, live matches, classrooms, teacher pages | Working |
| Roles: student, teacher, admin with chosen rights, one super admin | Working |
| Admin pages: people, games, questions, syllabus, numbers, team, log | Working |
| Installable web app | Working |

## Stage 1: what exists works

Done. Details are in [STAGE-1.md](STAGE-1.md) and [TESTING.md](TESTING.md).

## Stage 2: roles and administration

- [x] Super admin from `SUPER_ADMIN_EMAIL` and a proven address. The old way in with `ADMIN_TOKEN` is gone
- [x] Admins with rights that are ticked one by one, invitations by email, removal at once
- [x] Everybody signs up as a student. The choice "teacher" at sign-up is gone; an admin makes teachers
- [x] One guard for all admin addresses, closed for what it does not know
- [x] Nobody can change, suspend or delete the super admin
- [x] Games: texts, steps, levels, categories, visibility
- [x] Questions: topic, difficulty, search, delete and bring back; built-in ones can be corrected or hidden
- [x] Subjects renamed; chapters and topics renamed, hidden and added, with lessons and check questions
- [x] Numbers from the database, with what "active" means

## Stage 3: ready for new games

- [x] Rules, drawing, texts, scoring and progress are separate (see [HANDBOOK.md](HANDBOOK.md))
- [x] Texts, levels and visibility of games without a release
- [x] Handbook, admin guide, troubleshooting
- [x] New games are folders of their own (`modules/`), with a template, `npm run game:new`, `npm run game:test` and a [developer guide](DEVELOPER-GUIDE.md), so that several people can work side by side

## Waiting for a person

- [ ] A Google sign-in with a real account on the live site
- [ ] The partner's address, to invite them as an admin
- [ ] A check on a real phone ([MANUAL-CHECKS.md](MANUAL-CHECKS.md), A)
- [ ] A teacher's review of texts and questions

## Known gaps

- 26 Biology topics have no game.
- No previous-year questions and no videos. The tools to add them are ready.
- The four subjects are fixed; they can be renamed.
- Built-in questions from rules and tables can be hidden, not edited.
- The steps and missions of the driving, river and laboratory games are changed in the code.
- A game that is this week's cup stays in the cup until Monday, even when it is hidden.
- The free plan of Render sleeps after 15 quiet minutes. The next visitor waits about a minute.

## Next, not started

The redesign of the whole site, then the Android app ([APPS.md](APPS.md)).
