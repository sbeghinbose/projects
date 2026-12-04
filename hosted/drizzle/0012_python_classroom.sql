CREATE TABLE python_lessons (
 id TEXT PRIMARY KEY,
 owner_id INTEGER NOT NULL REFERENCES users(id),
 title TEXT NOT NULL,
 prompt TEXT NOT NULL,
 starter_code TEXT NOT NULL DEFAULT '',
 demo_code TEXT NOT NULL DEFAULT '',
 demo_output TEXT NOT NULL DEFAULT '',
 sharing INTEGER NOT NULL DEFAULT 1,
 closed INTEGER NOT NULL DEFAULT 0,
 revision INTEGER NOT NULL DEFAULT 1,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX python_lesson_owner ON python_lessons(owner_id,updated_at);
CREATE TABLE python_members (
 lesson_id TEXT NOT NULL REFERENCES python_lessons(id),
 student_id INTEGER NOT NULL REFERENCES users(id),
 PRIMARY KEY(lesson_id,student_id)
);
CREATE INDEX python_student_lessons ON python_members(student_id,lesson_id);
CREATE TABLE python_work (
 lesson_id TEXT NOT NULL REFERENCES python_lessons(id),
 student_id INTEGER NOT NULL REFERENCES users(id),
 code TEXT NOT NULL DEFAULT '',
 output TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'editing',
 run_count INTEGER NOT NULL DEFAULT 0,
 version INTEGER NOT NULL DEFAULT 0,
 last_seen TEXT,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 submitted_at TEXT,
 feedback TEXT NOT NULL DEFAULT '',
 PRIMARY KEY(lesson_id,student_id)
);
CREATE TABLE python_events (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 lesson_id TEXT NOT NULL REFERENCES python_lessons(id),
 student_id INTEGER NOT NULL REFERENCES users(id),
 kind TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX python_event_lesson ON python_events(lesson_id,id);
CREATE TABLE python_scratch (
 user_id INTEGER PRIMARY KEY REFERENCES users(id),
 code TEXT NOT NULL DEFAULT '',
 output TEXT NOT NULL DEFAULT '',
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
