-- The tables the first version of the site created (GitHub sign-in, chat, votes on components).
-- The site no longer writes to them; they stay so existing data is kept, and `users` rows with
-- early access are part of the admin export. Every statement is IF NOT EXISTS: applying this to
-- the production database changes nothing.

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  login TEXT NOT NULL,
  avatar_url TEXT NOT NULL,
  email TEXT,
  framework TEXT,
  wish TEXT,
  email_consent_at TEXT,
  early_access_at TEXT,
  blocked_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  component TEXT NOT NULL,
  framework TEXT NOT NULL,
  kind TEXT NOT NULL,
  text TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reply_to INTEGER REFERENCES messages(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  edited_at TEXT,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS messages_component ON messages(component, id);
CREATE INDEX IF NOT EXISTS messages_user ON messages(user_id, created_at);

CREATE TABLE IF NOT EXISTS message_reactions (
  message_id INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL,
  PRIMARY KEY (message_id, user_id, emoji)
);

CREATE TABLE IF NOT EXISTS reports (
  message_id INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (message_id, user_id)
);

CREATE TABLE IF NOT EXISTS component_votes (
  name TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (name, user_id)
);

-- Added in migrations/0002_applications_names.sql.

CREATE TABLE IF NOT EXISTS applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  -- Stored lowercased and trimmed; one application per email (sending again updates it).
  email TEXT NOT NULL UNIQUE,
  -- A JSON array of framework ids: ["react","vue"].
  frameworks TEXT NOT NULL,
  github TEXT,
  name_suggestion TEXT,
  -- When the person agreed to early access emails; NULL when they did not.
  consent_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  ip_hash TEXT
);

CREATE TABLE IF NOT EXISTS names (
  name TEXT PRIMARY KEY,
  suggested_by_email TEXT,
  created_at TEXT NOT NULL,
  -- Set by the admin endpoint; hidden names are not listed and cannot be suggested again.
  hidden_at TEXT
);
CREATE INDEX IF NOT EXISTS names_created ON names(created_at);

CREATE TABLE IF NOT EXISTS voters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  -- SHA-256 of the token in the voter cookie; a new token replaces it when the email is entered again.
  token_hash TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS name_votes (
  name TEXT NOT NULL REFERENCES names(name) ON DELETE CASCADE,
  voter_id INTEGER NOT NULL REFERENCES voters(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (name, voter_id)
);
CREATE INDEX IF NOT EXISTS name_votes_voter ON name_votes(voter_id);

-- Writes per IP hash per minute, per kind of write.
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (bucket, ip_hash, window_start)
);
