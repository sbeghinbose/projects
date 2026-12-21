ALTER TABLE exams ADD COLUMN assigned_questions_json TEXT;
--> statement-breakpoint
CREATE TABLE video_classes (
 id TEXT PRIMARY KEY, owner_id INTEGER NOT NULL REFERENCES users(id),
 title TEXT NOT NULL, meeting_url TEXT NOT NULL, starts_at TEXT NOT NULL,
 ends_at TEXT NOT NULL, cancelled INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE video_class_members (
 class_id TEXT NOT NULL REFERENCES video_classes(id), student_id INTEGER NOT NULL REFERENCES users(id),
 PRIMARY KEY(class_id, student_id)
);
--> statement-breakpoint
CREATE INDEX video_student_classes ON video_class_members(student_id, class_id);
