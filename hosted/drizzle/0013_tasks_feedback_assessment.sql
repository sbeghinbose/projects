ALTER TABLE python_lessons ADD COLUMN due_at TEXT;
ALTER TABLE python_work ADD COLUMN explanation TEXT NOT NULL DEFAULT '';
CREATE INDEX python_work_student ON python_work(student_id);
CREATE TABLE python_assessments (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 lesson_id TEXT NOT NULL REFERENCES python_lessons(id),
 student_id INTEGER NOT NULL REFERENCES users(id),
 work_version INTEGER NOT NULL,
 correctness INTEGER NOT NULL CHECK(correctness BETWEEN 0 AND 10),
 readability INTEGER NOT NULL CHECK(readability BETWEEN 0 AND 5),
 explanation_score INTEGER NOT NULL CHECK(explanation_score BETWEEN 0 AND 5),
 feedback TEXT NOT NULL DEFAULT '',
 code_snapshot TEXT NOT NULL,
 output_snapshot TEXT NOT NULL,
 explanation_snapshot TEXT NOT NULL,
 submitted_at TEXT NOT NULL,
 assessed_by INTEGER NOT NULL REFERENCES users(id),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 released_at TEXT,
 UNIQUE(lesson_id,student_id,work_version)
);
CREATE INDEX python_assessment_student ON python_assessments(student_id,released_at);
CREATE TABLE python_feedback_messages (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 lesson_id TEXT NOT NULL REFERENCES python_lessons(id),
 student_id INTEGER NOT NULL REFERENCES users(id),
 author_id INTEGER NOT NULL REFERENCES users(id),
 message TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX python_feedback_student ON python_feedback_messages(student_id,id);
CREATE TABLE learning_feedback_reads (
 student_id INTEGER NOT NULL REFERENCES users(id),
 item_key TEXT NOT NULL,
 read_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(student_id,item_key)
);
