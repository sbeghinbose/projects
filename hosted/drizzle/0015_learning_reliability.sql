CREATE TABLE lab_templates (id TEXT PRIMARY KEY,owner_id INTEGER NOT NULL REFERENCES users(id),title TEXT NOT NULL,payload TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE INDEX lab_template_owner ON lab_templates(owner_id,created_at);
--> statement-breakpoint
CREATE TABLE lab_lesson_feedback (activity_id TEXT NOT NULL REFERENCES lab_activities(id),student_id INTEGER NOT NULL REFERENCES users(id),rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 3),comment TEXT NOT NULL DEFAULT '',updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(activity_id,student_id));
