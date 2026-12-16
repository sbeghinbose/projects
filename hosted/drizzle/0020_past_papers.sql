CREATE TABLE past_paper_assignments (id TEXT PRIMARY KEY, owner_id INTEGER NOT NULL REFERENCES users(id), paper_id TEXT NOT NULL, title TEXT NOT NULL, solutions_released INTEGER NOT NULL DEFAULT 0, revoked INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE past_paper_members (assignment_id TEXT NOT NULL REFERENCES past_paper_assignments(id) ON DELETE CASCADE, student_id INTEGER NOT NULL REFERENCES users(id), PRIMARY KEY(assignment_id,student_id));
CREATE INDEX past_paper_student_idx ON past_paper_members(student_id);
