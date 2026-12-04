CREATE TABLE basic_questions (
 id INTEGER PRIMARY KEY,
 slot INTEGER NOT NULL UNIQUE,
 topic TEXT NOT NULL,
 question TEXT NOT NULL UNIQUE,
 option_a TEXT NOT NULL,
 option_b TEXT NOT NULL,
 option_c TEXT NOT NULL,
 option_d TEXT NOT NULL,
 correct_option TEXT NOT NULL CHECK(correct_option IN ('A','B','C','D')),
 explanation TEXT NOT NULL
);
CREATE TABLE basic_practice_state (
 id INTEGER PRIMARY KEY CHECK(id=1),
 next_ticket INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE basic_attempts (
 id TEXT PRIMARY KEY,
 student_id INTEGER NOT NULL REFERENCES users(id),
 ticket INTEGER NOT NULL UNIQUE,
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','submitted')),
 position INTEGER NOT NULL DEFAULT 0 CHECK(position BETWEEN 0 AND 10),
 answers_json TEXT NOT NULL DEFAULT '{}',
 score INTEGER,
 started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 submitted_at TEXT
);
CREATE UNIQUE INDEX basic_one_active ON basic_attempts(student_id) WHERE status='active';
CREATE INDEX basic_student_history ON basic_attempts(student_id,started_at);
