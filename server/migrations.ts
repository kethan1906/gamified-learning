/** Schema changes in order. Never edit one that has shipped: add another. Written for both engines (see db.ts). */
export const MIGRATIONS = [
  // 1: the schema from before migrations existed, so older databases pass through it unchanged.
  `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  on_leaderboard INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quiz_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('chapter', 'paper', 'daily')),
  total INTEGER NOT NULL,
  score INTEGER,
  xp INTEGER,
  day TEXT,               -- the user's local date on completion, used for streaks
  started_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE INDEX IF NOT EXISTS attempts_by_user ON attempts(user_id, completed_at);
CREATE TABLE IF NOT EXISTS answers (
  attempt_id INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  choice INTEGER NOT NULL,
  correct INTEGER NOT NULL,
  xp INTEGER NOT NULL,
  PRIMARY KEY (attempt_id, question_id)
);
CREATE TABLE IF NOT EXISTS mastered (  -- questions answered correctly at least once; each pays XP only once
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  PRIMARY KEY (user_id, question_id)
);
CREATE TABLE IF NOT EXISTS badges (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge_id TEXT NOT NULL,
  earned_at TEXT NOT NULL,
  PRIMARY KEY (user_id, badge_id)
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link TEXT,
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS notifications_by_user ON notifications(user_id, id);
CREATE TABLE IF NOT EXISTS game_results (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game TEXT NOT NULL CHECK (game IN ('tic-tac-toe', 'reaction', 'sudoku')),
  value INTEGER NOT NULL,  -- tic-tac-toe: 1 win, 0 draw, -1 loss; reaction: milliseconds; sudoku: seconds
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS games_by_user ON game_results(user_id, game);
CREATE TABLE IF NOT EXISTS mission_runs (  -- JEEVERSE: one row per finished mission; the id is made on the device
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  mission TEXT NOT NULL,
  score INTEGER NOT NULL,
  time REAL NOT NULL,     -- seconds of play that counted
  day TEXT NOT NULL,      -- the player's local date
  at TEXT NOT NULL,
  PRIMARY KEY (user_id, id)
);
CREATE TABLE IF NOT EXISTS mission_questions (  -- JEEVERSE: concept questions solved at least once
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  day TEXT NOT NULL,
  PRIMARY KEY (user_id, question)
);
`,

  // 2: the learning platform: topic games, papers, evidence, revision, friends, matches, classes and content.
  `
ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'student';
ALTER TABLE users ADD COLUMN exam TEXT NOT NULL DEFAULT 'jee';
ALTER TABLE users ADD COLUMN daily_goal INTEGER NOT NULL DEFAULT 60;
ALTER TABLE users ADD COLUMN avatar TEXT NOT NULL DEFAULT 'sun:none';
ALTER TABLE users ADD COLUMN rating INTEGER NOT NULL DEFAULT 1000;
ALTER TABLE users ADD COLUMN friend_code TEXT;
CREATE UNIQUE INDEX users_by_code ON users(friend_code);
CREATE TABLE xp_events (  -- every reward outside the chapter quizzes; a key is paid once and can only be topped up
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reward TEXT NOT NULL,
  source TEXT NOT NULL,
  xp INTEGER NOT NULL,
  day TEXT NOT NULL,
  at TEXT NOT NULL,
  PRIMARY KEY (user_id, reward)
);
CREATE INDEX xp_by_day ON xp_events(user_id, day);
CREATE TABLE coin_spends (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item TEXT NOT NULL,
  coins INTEGER NOT NULL,
  PRIMARY KEY (user_id, item)
);
CREATE TABLE plays (  -- one visit to one level of a topic game; the server judges every move
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game TEXT NOT NULL,
  level TEXT NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  hints INTEGER NOT NULL DEFAULT 0,
  score INTEGER NOT NULL DEFAULT 0,
  solved INTEGER NOT NULL DEFAULT 0,
  started_at TEXT NOT NULL,
  played_at TEXT
);
CREATE INDEX plays_by_user ON plays(user_id, game, level);
CREATE TABLE evidence (  -- what mastery is worked out from: one row per judged answer or level
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  unit TEXT NOT NULL,
  source TEXT NOT NULL,
  ref TEXT NOT NULL,
  score REAL NOT NULL,
  weight REAL NOT NULL,
  day TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX evidence_by_user ON evidence(user_id, unit, id);
CREATE TABLE papers (  -- practice sets and exams; questions hold the answers and never leave the server before they should
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  timed INTEGER NOT NULL,
  scheme TEXT NOT NULL,
  questions TEXT NOT NULL,
  responses TEXT NOT NULL,
  started_at TEXT NOT NULL,
  ends_at TEXT,
  submitted_at TEXT,
  marks REAL,
  max_marks REAL NOT NULL
);
CREATE INDEX papers_by_user ON papers(user_id, submitted_at);
CREATE TABLE saved_questions (  -- bookmarks, and mistakes waiting for revision (box 0 means bookmark only)
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  question TEXT NOT NULL,
  unit TEXT NOT NULL,
  bookmarked INTEGER NOT NULL DEFAULT 0,
  box INTEGER NOT NULL DEFAULT 0,
  due TEXT,
  PRIMARY KEY (user_id, question_id)
);
CREATE TABLE friendships (  -- one row per direction; both rows exist once accepted
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  friend_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, friend_id)
);
CREATE TABLE matches (
  id INTEGER PRIMARY KEY,
  mode TEXT NOT NULL,
  subject TEXT NOT NULL,
  ranked INTEGER NOT NULL,
  classroom_host INTEGER,
  finished_at TEXT NOT NULL
);
CREATE TABLE match_players (
  match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  score INTEGER NOT NULL,
  place INTEGER NOT NULL,
  team INTEGER,
  rating_change INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (match_id, user_id)
);
CREATE INDEX match_players_by_user ON match_players(user_id, match_id);
CREATE TABLE cup_entries (  -- the weekly cup: one judged entry per round
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cup TEXT NOT NULL,
  round INTEGER NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  score INTEGER NOT NULL DEFAULT 0,
  at TEXT NOT NULL,
  PRIMARY KEY (user_id, cup, round)
);
CREATE INDEX cup_by_week ON cup_entries(cup);
CREATE TABLE custom_questions (
  id INTEGER PRIMARY KEY,
  unit TEXT NOT NULL,
  exam TEXT,
  difficulty TEXT NOT NULL,
  prompt TEXT NOT NULL,
  options TEXT,             -- JSON list, or null for a numerical answer
  answer REAL NOT NULL,     -- option index, or the number
  explanation TEXT NOT NULL,
  source TEXT,              -- previous-year questions only: the paper it was taken from
  year INTEGER,
  live INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE INDEX custom_by_unit ON custom_questions(unit);
CREATE TABLE lesson_edits (unit TEXT PRIMARY KEY, notes TEXT NOT NULL, formulas TEXT NOT NULL, video TEXT, edited_at TEXT NOT NULL);
CREATE TABLE game_settings (game TEXT PRIMARY KEY, live INTEGER NOT NULL);
CREATE TABLE reports (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ref TEXT NOT NULL,
  message TEXT NOT NULL,
  resolved INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
)
`,
  // 3: lasting classrooms, topics, and account management. It only adds, so the version before it still runs on this schema.
  `
ALTER TABLE users ADD COLUMN disabled INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN class_level INTEGER;
ALTER TABLE matches ADD COLUMN classroom_id INTEGER;
CREATE TABLE classrooms (
  id INTEGER PRIMARY KEY,
  teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  exam TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX classrooms_by_teacher ON classrooms(teacher_id);
CREATE INDEX matches_by_classroom ON matches(classroom_id);
CREATE TABLE classroom_members (
  classroom_id INTEGER NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  team INTEGER,             -- 0, 1, or null for none
  joined_at TEXT NOT NULL,
  PRIMARY KEY (classroom_id, user_id)
);
CREATE INDEX members_by_user ON classroom_members(user_id);
CREATE TABLE assignments (
  id INTEGER PRIMARY KEY,
  classroom_id INTEGER NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,       -- game, topic or practice
  target TEXT NOT NULL,     -- the id of the game, topic or unit
  goal INTEGER NOT NULL,
  note TEXT NOT NULL,
  due_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX assignments_by_classroom ON assignments(classroom_id);
CREATE TABLE topic_progress (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic TEXT NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  right_at TEXT,
  PRIMARY KEY (user_id, topic)
);
CREATE TABLE topic_edits (topic TEXT PRIMARY KEY, goals TEXT NOT NULL, body TEXT NOT NULL, edited_at TEXT NOT NULL);
CREATE TABLE audit_log (   -- what admins changed about accounts and content
  id INTEGER PRIMARY KEY,
  admin_id INTEGER NOT NULL,
  action TEXT NOT NULL,
  about TEXT NOT NULL,
  at TEXT NOT NULL
)
`,
  // Forgotten passwords, and accounts that sign in with Google.
  `
ALTER TABLE users ADD COLUMN google_sub TEXT;                          -- Google's lasting name for the person
ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0; -- the address was proven by a mail or by Google
CREATE UNIQUE INDEX users_by_google ON users(google_sub);
CREATE TABLE password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX resets_by_user ON password_resets(user_id)
`,
  // 5: what a student opened last, and the doubts they asked. It only adds, so the version before it still runs on this schema.
  `
CREATE TABLE topic_visits (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic TEXT NOT NULL,
  at TEXT NOT NULL,
  PRIMARY KEY (user_id, topic)
);
CREATE INDEX topic_visits_by_time ON topic_visits(user_id, at);
CREATE TABLE doubts (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  place TEXT NOT NULL,      -- the topic or unit it was asked on, or empty
  question TEXT NOT NULL,
  help TEXT NOT NULL,
  answer TEXT,              -- null when the AI did not answer
  sources TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX doubts_by_user ON doubts(user_id, place, id);
CREATE INDEX evidence_by_day ON evidence(day)
`,
  // 6: what an admin may do, invitations, and content that is managed in the admin pages. It only adds.
  `
ALTER TABLE users ADD COLUMN permissions TEXT NOT NULL DEFAULT '[]';   -- JSON list, only read for the role admin
UPDATE users SET permissions = '["users","games","questions","content","analytics"]' WHERE role = 'admin';
CREATE TABLE admin_invites (   -- becomes the role once the address is proven
  email TEXT PRIMARY KEY,
  permissions TEXT NOT NULL,
  invited_by INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE game_categories (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE);
ALTER TABLE game_settings ADD COLUMN name TEXT;        -- these are null as long as the text in the code is used
ALTER TABLE game_settings ADD COLUMN tagline TEXT;
ALTER TABLE game_settings ADD COLUMN how TEXT;         -- JSON list
ALTER TABLE game_settings ADD COLUMN category INTEGER;
ALTER TABLE game_settings ADD COLUMN levels_off TEXT;  -- JSON list of level ids
CREATE TABLE subject_edits (subject TEXT PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE unit_edits (      -- chapters that were renamed, hidden or added
  id TEXT PRIMARY KEY,
  subject TEXT NOT NULL,
  name TEXT NOT NULL,
  exams TEXT NOT NULL,         -- JSON list
  live INTEGER NOT NULL DEFAULT 1,
  added INTEGER NOT NULL DEFAULT 0,
  edited_at TEXT NOT NULL
);
CREATE TABLE topic_names (     -- topics that were renamed, hidden or added; their text is in topic_edits
  id TEXT PRIMARY KEY,
  unit TEXT NOT NULL,
  name TEXT NOT NULL,
  live INTEGER NOT NULL DEFAULT 1,
  added INTEGER NOT NULL DEFAULT 0,
  class_level INTEGER,
  edited_at TEXT NOT NULL
);
ALTER TABLE topic_edits ADD COLUMN question TEXT;      -- the check question; null as long as the built-in one is used
ALTER TABLE topic_edits ADD COLUMN options TEXT;
ALTER TABLE topic_edits ADD COLUMN answer INTEGER;
ALTER TABLE topic_edits ADD COLUMN why TEXT;
CREATE TABLE builtin_questions (   -- built-in questions that were changed or switched off
  key TEXT PRIMARY KEY,
  live INTEGER NOT NULL DEFAULT 1,
  difficulty TEXT,
  prompt TEXT,
  options TEXT,
  answer INTEGER,
  explanation TEXT,
  edited_at TEXT NOT NULL
);
ALTER TABLE custom_questions ADD COLUMN topic TEXT;
ALTER TABLE custom_questions ADD COLUMN deleted_at TEXT;  -- deleted questions can be brought back
`,
]
