# Stage 1 report: everything around the games

29 December 2026, second pass. **25 of 30 items are complete and verified.** The other five are built and wait for something outside the code: two sets of keys, a phone and a teacher. No game was changed.

## The 30 items

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Student dashboard | Verified | Every figure comes from the database. Browser test of a new and a returning student |
| 2 | Teacher dashboard | Verified | Classes, tests, insight, reports and CSV in a browser |
| 3 | Admin dashboard | Verified on a test copy | Statistics, accounts, content, log and health. The live site refuses everybody else |
| 4 | Guest experience | Verified | Subjects, search and games without an account |
| 5 | Authentication fully working | **Waiting for keys** | Register, sign in, sign out, change password and delete account are verified. Items 6 and 7 are still open |
| 6 | Gmail password reset | **Waiting for keys** | The real script in `gmail-sender.gs` was run in a test, from the request to signing in with the new password. Expired, used, replaced and invented links are refused |
| 7 | Google sign-in | **Waiting for keys** | New account, second visit, existing account, connecting in Settings, refusal, forged and late answers, suspended account: tested with a stand-in for Google |
| 8 | Security audit | Verified | ARCHITECTURE.md. No known weak package and no secret in the history of the repository |
| 9 | Database integrity | Verified | Every table compared by checksum |
| 10 | Student records kept | Verified | Counts and checksums before and after the release |
| 11 | Learning system | Verified | 166 topics with goals, text and a question |
| 12 | Notes and content verified | **Waiting for a teacher** | The AI that builds the site read all topics, all 96 written questions, one draw of each of the 86 calculated ones and all fact tables. One question was unclear and is fixed. That is not a teacher's approval |
| 13 | AI doubts | Verified live | A calculation and a follow-up, both right |
| 14 | Practice | Verified | |
| 15 | Mock tests | Verified | Reload, closed tab, lost connection, server restart, time running out, double submit |
| 16 | Scoring and negative marking | Verified | JEE (Main) against NTA's 2027 bulletin. NEET against 2026, because 2027 is not published |
| 17 | Progress and rewards | Verified | Worked out on the server, paid once |
| 18 | Leaderboards | Verified | |
| 19 | Multiplayer | Verified | A full match in two browsers with a reload in the middle, and automated tests |
| 20 | Classrooms | Verified | Join, set, submit, marks, report |
| 21 | Admin tools | Verified on a test copy | |
| 22 | Mobile experience | **Waiting for a phone** | Every page and every game at the size of a phone, upright and sideways, in a simulated browser |
| 23 | Laptop experience | Verified | 1024 to 2560 px, and with the keyboard only |
| 24 | Responsive layouts | Verified | 320 to 2560 px, both themes |
| 25 | Performance | Verified | First script 331 KB to about 164 KB compressed |
| 26 | Accessibility | Verified by tools | axe on pages, dialogs and errors; keyboard only; a simulated screen reader. Not tried with a person who uses one |
| 27 | No critical or high bug open | Verified | None known |
| 28 | Installable app | Verified | Manifest, icons, service worker, offline page |
| 29 | Production | Verified | Live |
| 30 | Backup and recovery | Verified | A backup matched the live database in all 34 tables. A dump was restored into an empty PostgreSQL, and the app ran on it with the old account |

## Found and fixed in the second pass

- There was no privacy page and no way to delete an account.
- A mistake in the mail or Google settings failed in silence. The server log and Admin now name it, and Admin can send a test email to the admin.
- Spaces pasted around a setting made it fail.
- After moving to another page, a screen reader stayed silent and the Tab key went on from the old place.
- The arrow keys did nothing in the options of a question.
- "A bead slides down a smooth track" had two possible answers, because a bead on a wire needs less height. It is a block now.
- "The inputs of a OR gate" is "an OR gate" now.
- On Multiplayer, at window widths near 1040, the Friends card was narrower than its content. The page did not overflow, so earlier checks missed it. A new check looks for anything that sticks out of its card: 30 pages at 13 widths, nothing left.
- On a 320 px phone, a long chapter name stuck out of the question card.
- "1 students" is "1 student" now.
- When a network blocks live connections, Multiplayer said "Trying to reach the match server." for ever. After 12 seconds it now says what to do.
- `npm run live` (and the "Live check" action on GitHub) checks the live site from outside, the match server's line included.

## Limits that remain

- 26 Biology topics have no game (Stage 2).
- No previous-year questions and no videos. The admin tools for them are ready.
- The privacy page is written from what the code does. No lawyer has read it. India's data protection law has special rules for people under 18, so get advice before many students join.
- On the free plan the server sleeps when nobody visits. The first visit is then slow, and running matches end when it restarts.
- Known bugs: none.

## Forgotten passwords, 30 December

The first real tries on the live site failed: Google answered 403 before the mail script ran. Fixed in the code: the server now names the reason in its log and in Admin at every start, a page that cannot send says so to everybody, and an email that was refused no longer uses up one of the five tries a day. The script has an "allow" function and a page that shows whether it can be reached. Items 5, 6 and 7 stay open until an email and a Google sign-in have worked on the live site.

Later that day the mail script answered. Google sign-in stopped at redirect_uri_mismatch: the site sent the right address, but the client at Google did not list it. The server now asks Google at every start whether it accepts the ID, the secret and the address, and names what is wrong.
