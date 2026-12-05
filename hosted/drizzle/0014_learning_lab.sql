CREATE TABLE lab_activities (id TEXT PRIMARY KEY,owner_id INTEGER NOT NULL REFERENCES users(id),kind TEXT NOT NULL,title TEXT NOT NULL,prompt TEXT NOT NULL,code TEXT NOT NULL DEFAULT '',expected TEXT NOT NULL DEFAULT '',hint TEXT NOT NULL DEFAULT '',options_json TEXT NOT NULL DEFAULT '[]',closed INTEGER NOT NULL DEFAULT 0,released INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE TABLE lab_members (activity_id TEXT NOT NULL REFERENCES lab_activities(id),student_id INTEGER NOT NULL REFERENCES users(id),PRIMARY KEY(activity_id,student_id));
--> statement-breakpoint
CREATE TABLE lab_responses (activity_id TEXT NOT NULL REFERENCES lab_activities(id),student_id INTEGER NOT NULL REFERENCES users(id),answer TEXT NOT NULL DEFAULT '',reason TEXT NOT NULL DEFAULT '',confidence TEXT NOT NULL DEFAULT 'unsure',confused INTEGER NOT NULL DEFAULT 0,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(activity_id,student_id));
--> statement-breakpoint
CREATE TABLE lab_goals (student_id INTEGER NOT NULL REFERENCES users(id),week TEXT NOT NULL,goal TEXT NOT NULL,reflection TEXT NOT NULL DEFAULT '',completed INTEGER NOT NULL DEFAULT 0,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(student_id,week));
--> statement-breakpoint
CREATE INDEX lab_owner ON lab_activities(owner_id,created_at);
--> statement-breakpoint
CREATE INDEX lab_student ON lab_members(student_id,activity_id);
