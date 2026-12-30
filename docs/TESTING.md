# Testing report

29 December 2026.

| What | How | Result |
| --- | --- | --- |
| Automated tests | `npm test` on SQLite, and in CI on PostgreSQL 18 | 480 passed, 1 skipped |
| Lint, types, build | `npm run lint`, `npm run build` | No errors |
| Keyboard only | 17 pages with Tab; a whole test from the dashboard to the marks without a mouse | Every stop visible and marked; dialogs hold the focus and give it back |
| Screen reader | A simulated one (Guidepup) read 10 pages from start to end | No control without a name |
| Accessibility rules | axe, WCAG 2.2 A and AA, on pages, dialogs, menus and form errors | 128 page views and 70 further ones. Seven findings, all fixed |
| Content inside its card | 30 pages at 13 widths from 320 to 1536 px | 390 of 390 |
| Live site from outside | `npm run live`, or the "Live check" action on GitHub | 7 checks: see the latest run |
| Games on a phone | All 138 games opened at 375 × 667 and 740 × 360. Loads, no error, nothing cut off, every control can be reached | 276 of 276 |
| Lost connection | A test with the network cut, the tab closed and the server stopped | No answer lost |
| Match | Two browsers, one reloaded in the middle | Finished and saved |
| Recovery | `pg_dump`, `pg_restore` into an empty database, app started on it | 34 tables identical, sign-in works |
| Backup of the live database | Checksums of all tables | Identical |

Browser tests ran in Chromium on a computer without a graphics card. They show that the 3D scenes load and can be operated, not how smoothly they run.
