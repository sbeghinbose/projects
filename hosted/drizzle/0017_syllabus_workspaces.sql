ALTER TABLE questions ADD COLUMN syllabus TEXT NOT NULL DEFAULT '2026-2029';
--> statement-breakpoint
ALTER TABLE questions ADD COLUMN syllabus_section TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE exams ADD COLUMN syllabus TEXT NOT NULL DEFAULT '2026-2029';
--> statement-breakpoint
CREATE INDEX question_syllabus_topic ON questions(syllabus,paper,topic,difficulty);
--> statement-breakpoint
CREATE INDEX exam_syllabus_owner ON exams(syllabus,owner_id);
