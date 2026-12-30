# Developer guide

For everybody who wants to add a game to JEEVERSE. You need no account on the live site, no key and no password.

**In five commands**, once Node is installed:

```
npm install
npm run game:new -- crate "Crate Push" laws.friction
npm run dev
npm run game:test -- crate
npm test
```

After the third one, your game is at http://localhost:8080/play/crate.

## 1. Extract and set up

1. Install **Node.js 22.13 or newer** from https://nodejs.org (the LTS version). `node --version` shows what you have.
2. Extract `Jeeverse-Main-Developer-Edition.zip` into a normal folder of your own, not into a cloud-synced one: thousands of small files are installed there.
3. Open a terminal in the extracted folder, the one with `package.json` in it. In VS Code: File, Open Folder, then Terminal, New Terminal.

If you know Git, fork and clone https://github.com/kethan1906/jeeverse instead. Then you can send pull requests, and get updates with `git pull`.

## 2. Install

```
npm install
```

This takes a minute or two and needs the internet. Run it once, and again when `package.json` has changed.

## 3. Settings

**You need none.** Without settings, the site uses a small database file in `data/` on your computer, and leaves out AI answers, emails and Google sign-in.

To change one, copy `.env.example` to `.env`. Each line is explained there. Never share `.env` and never send it with your game. Do not ask for the values of the live site. No game needs them.

## 4. Run it

```
npm run dev
```

This starts both parts together and restarts them when you save a file:

| Part | Address | Folder |
| --- | --- | --- |
| Frontend | http://localhost:8080 (open this one) | `src/` |
| Backend | http://localhost:3001 | `server/` |

Stop with Ctrl+C. Games can be played without an account. To see XP and progress being saved, register on your local site with any address, such as `me@example.com`. To begin again with an empty database, stop the server and delete the folder `data/`.

## 5. How a game works

A game asks one question from the syllabus. The student sets a few values, presses a button, watches what happens and reads the working.

```text
modules/<id>/rules.ts ──────┬──► browser: shows the task, the controls and the result
  texts, levels, judge      └──► server:  judges the same move again, gives XP, saves it
modules/<id>/scene.ts ─────────► browser: draws it in 3D
```

- **A move is a list of numbers**, one for each control: `[40]`, or `[2, 0, 1]`.
- **The browser sends the move, never a score.** The server judges it with your `rules.ts`. So nobody can send a forged score, and you never write a request, a route or a database query.
- **The site does the rest**: controls, tries, hints, the result panel, play again, next level, the leaderboard, matches, phones, dark rooms and slow devices.

### What a game consists of

`rules.ts` exports one object as default. The kits in `shared/games/kit.ts` build most of it for you:

| Kit | The student | The template uses it |
| --- | --- | --- |
| `lab` | sets numbers, and something measurable happens | yes |
| `exact` | sets whole numbers that must all be right, such as the coefficients of an equation | |
| `chooser` | makes decisions, one for each slot | |

For anything else, write the full object with `game` from `shared/games/types.ts`:

| Part | Meaning |
| --- | --- |
| `id`, `name`, `tagline`, `run` | The folder's name, the title, one line below it, and the text on the button |
| `topic` | Its place in the syllabus. `npm run game:topics` lists all, with a star where a game is missing |
| `goals`, `ideas`, `how`, `formulas` | What the page around the game shows |
| `levels` | At least five. Each has `id` (`<game>-1` and so on), `title`, `brief` (the task), `given`, `hint`, `difficulty` 1 to 3, `data`, and `solution`: a move that wins |
| `make(r, difficulty)` | A fresh level for matches. Use only `r` for chance |
| `controls(data)` | The dials and choices. Where they start must not win |
| `judge(data, move)` | `{ score, solved, headline, lines }`: 0 to 100, won or not (80 wins), one sentence, and the worked solution with the student's own numbers |

`data` must be plain values: numbers, texts, lists and objects of those.

`scene.ts` exports `scene`, a function that builds the drawing and returns what it can do:

| Part | Called |
| --- | --- |
| `preview(move)` | Whenever a control moves, and at the start |
| `run(move, verdict)` | When the student presses the button. Returns a promise that ends when the result may be shown |
| `tick(dt, time)` | Every frame, if you need it |
| `tap(object)` | When something is touched. Returns the number of the option it stands for |
| `reveal(move, verdict)` | When the result is on the screen |

The helper `rig` in the template writes these for you from `view`, `seconds`, `set` and `go`. Ready parts such as boxes, balls, springs, arrows and labels are in `src/topic/scenes/rig.ts` and `src/topic/diorama.ts`; molecules and glassware are in `src/topic/scenes/atoms.ts`. The best teachers are the games that exist: `src/topic/scenes/bodies.ts` with `shared/games/bodies.ts` is a good pair to read.

## 6. Make a new game

1. **Choose a topic and one idea.** `npm run game:topics`. A topic may have more than one game. Tell the owner which one you take, so that two people do not build the same.
2. **Create it**: `npm run game:new -- <id> "<Name>" <topic>`. The id is short, small letters and digits, and never changes afterwards, because results are stored under it.
3. **Rules first.** Open `modules/<id>/rules.ts`. It is a small working game with a comment at every part. Replace the science, then the levels, then the texts.
4. **Then the scene.** Open `modules/<id>/scene.ts`. Show what the numbers *do*: a wrong value should miss, spill or fall, so that the student sees by how much.
5. **The cover.** Take a screenshot of your scene, 800 × 500, saved as `cover.webp`.
6. **Fill in `NOTES.md`.**

After you renamed or deleted a folder, run `npm run games`.

A good game: one idea, readable on a phone, solvable with paper and pencil, no answer given away before the try, plain words, and correct units.

**A different kind of game**, such as one that runs in real time or needs its own screen, does not fit into a module yet. DropZone (`shared/dropzone/`, `src/dropzone/`) is the example for that. Talk to the owner first, because it needs changes in the main code.

## 7. Points, levels and progress

You connect nothing. As soon as `judge` is right, this happens by itself:

| What | How | Where, if you want to read it |
| --- | --- | --- |
| Score | Your score, less for later tries (100%, 85%, 70%, 35%) and 10 points for a hint | `finalScore` in `shared/games/index.ts` |
| Level finished | `solved` from your `judge` | `server/learn.ts` |
| XP | From the best score and the difficulty, paid once for each level. A better score later pays the difference | `levelXp`, `server/rewards.ts` |
| Progress and mastery of the chapter | From your `topic` | `server/learn.ts` |
| Worked solution | `lines`, after the level is solved or after three tries | `src/topic/Workbench.tsx` |
| Badges, streak, leaderboard, set work, matches | From the results above | |

Guests can play too. Their scores stay on their device.

Weekly cup: the owner decides when new games enter it.

## 8. Test your game on its own

```
npm run game:test -- <id>
```

It checks that every level can be solved and is not solved at the start, that 450 random levels work and come out the same twice, that the texts are there, that the files are small enough, that you use only what a game may use, and the types and style. It says in words what to fix.

Then the part no program can do:

- Play every level with the right answer, a wrong one, and a very wrong one.
- Look at it on a phone. On the same Wi-Fi: `npm run dev:web -- --host` beside `npm run dev:api`, then open the address it shows.
- Give it to somebody who has not seen it, and say nothing.

Before you send it, run `npm test`. All other games must still pass.

## 9. Send it

**With Git:** make a branch `game/<id>`, commit your folder and the lists that changed (`modules/index.ts`, `modules/scenes.ts`, `shared/games/catalogue.json`), push it to your fork, and open a pull request. The tests run by themselves.

**Without Git:** zip only your folder `modules/<id>` and send it to the owner. Do not send `node_modules`, `data` or `.env`.

If two people add games at the same time, those three lists can clash. Whoever merges runs `npm run games`, and they are right again.

### For the owner: taking a game in

1. **Read the code first.** The checks refuse the usual dangers, such as calls to the internet, but they are not a wall. Unpack only the four files, and never run a script that comes with a game.
2. Put the folder into `modules/` and run `npm run games`.
3. Run `npm run game:test -- <id>` and `npm test`, and play every level.
4. Check `NOTES.md`: the science, the sources and the licences.
5. Release as in [OPERATIONS.md](OPERATIONS.md). No change to the database is needed.
6. If something is wrong afterwards, hide the game in Admin, Games. Nobody loses a result.

## Which files you may change

| | Files |
| --- | --- |
| **Yours** | `modules/<your game>/` |
| **Written by commands** | `modules/index.ts`, `modules/scenes.ts`, `shared/games/catalogue.json` |
| **Ask first**, because every game uses them | `shared/games/kit.ts`, `types.ts`, `index.ts`, `src/topic/`, `src/components/`, `src/styles/`, `shared/syllabus.ts` |
| **Do not change without the owner's approval** | `server/` (accounts, roles, points), `server/migrations.ts` above all, `src/admin/`, `.github/`, `package.json` and its lock file, the settings, the games of others |

Never change the `id` of a game, level, topic or chapter: students' results are stored under it. Do not add packages; Three.js and the helpers are enough for a game.

## What you will not get

Access to the live database, to Render, Neon or the Google project, admin rights on the live site, or any secret value. You do not need them, and a contributor who has them by accident should say so.

## When something does not work

| You see | Do |
| --- | --- |
| `Unsupported engine`, or an error about `node:sqlite` | Install Node 22.13 or newer |
| `EADDRINUSE` with 3001 or 8080 | Another window still runs it. Close it, or restart the computer |
| "No such game", or an error about a module after you moved a folder | `npm run games`, then start `npm run dev` again |
| The scene is empty | Open the browser's console with F12. Is something at a position far from the middle? |
| "This device cannot start WebGL 2" | Switch on hardware acceleration in the browser's settings |
| The test says a level is solved before the student does anything | Change where the control starts, the last number of a dial |
| PowerShell refuses to run `npm` | Use the Command Prompt instead, or `npm.cmd` |

More about the whole project: [HANDBOOK.md](HANDBOOK.md) and [ARCHITECTURE.md](ARCHITECTURE.md).
