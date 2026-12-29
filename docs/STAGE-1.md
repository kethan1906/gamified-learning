# Stage 1 report: everything around the games

29 December 2026. No game was changed: no rules, scenes, levels, pictures or scoring.

Status words: **Tested** means it was used in a browser or by an automated test and did what it should. **Live** means it is on the public site. **Waiting** needs something only the owner can do.

| Checklist | Status | Evidence |
| --- | --- | --- |
| Student dashboard | Tested, live | Every figure comes from the database. First steps, continue, set work, tests, week compared, weak chapters, recent topics, saved questions |
| Teacher dashboard | Tested, live | Classes, students who may need a word, insight per class, tests, CSV |
| Admin dashboard | Tested locally, live | Refused to others by the server. The owner's admin account is not claimed yet |
| Guest experience | Tested, live | Subjects, search and every game without an account |
| Authentication | Tested, live | Register, sign in, sign out, sessions, suspended accounts |
| Password reset by Gmail | **Waiting** | Works with a stand-in mail server. Needs the mail settings |
| Google sign-in | **Waiting** | Works with a stand-in. Needs the client id and secret |
| Security audit | Done | See ARCHITECTURE.md. No known weak package, no secret in the history of the repository |
| Database integrity | Verified | Counts equal before and after the release; no reward without its account |
| Student records kept | Verified | Migration 5 only adds |
| Learning system | Tested, live | 166 topics with goals, text and a question |
| Notes and content | Partly | All 166 topic texts and answers were read again by the AI that builds the site. No teacher has checked them |
| AI doubts | Tested, live | A calculation and a follow-up on the live site, both right |
| Practice and mocks | Tested, live | Reload, closed tab, lost connection, server restart, time running out, double submit, double click |
| Scoring and negative marking | Verified | JEE (Main) against NTA's bulletin for 2027. NEET against 2026, because NTA has not published 2027 |
| Progress, rewards, leaderboards | Tested | Paid once each, worked out on the server |
| Multiplayer | Tested | A full match between two browsers with a reload in the middle, and automated tests of ratings, teams and quick match |
| Classrooms | Tested | Join, set, submit, marks, report |
| Phone and laptop layouts | Tested in a simulated browser | 320 to 2560 px, both themes, portrait and landscape. **Waiting** for a real phone |
| Performance | Improved | First script 331 KB to 164 KB compressed. Dashboard about 0.1 s for a student with 20 000 results, on the build machine |
| Accessibility | Reviewed | axe on 128 page views; six findings, all fixed. No test with a real screen reader |
| Installable app | Tested | Manifest, icons, service worker, offline page; nothing personal is cached |
| Production | Live | |
| Backup and recovery | Documented | A backup branch was read back and matched. A full switch to a backup has not been rehearsed |

## Not finished

- 26 Biology topics have no game (Stage 2).
- No previous-year questions and no videos. The admin tools for them are ready.
- No teacher has reviewed the content.
- There is no page to delete one's own account and no privacy policy. App stores ask for both.
- On the free plan the server sleeps when nobody visits, so the first visit after a break is slow, and running matches end when it restarts.
