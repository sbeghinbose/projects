# Coding Lab Learning Portal

Public website: https://beghin-mcq.beghin.workers.dev/

The Cloudflare public host forwards to the existing Sites backend, preserving the same database and accounts. Keep the Sites backend published.

Open this HTTPS link on computers and smartphones. GitHub stores the source; the public app runs on Sites with Cloudflare D1 persistence. Your computer can be switched off.

- 4,500 questions across ten topics: 2,300 for Paper 1 and 2,200 for Paper 2. Practice can select 50 questions per attempt.
- Student-only registration; existing staff accounts are migrated privately.
- Two marks per correct answer, 100 total per 50-question quiz.
- Dashboard history and red incorrect/unanswered answer reviews.

## Source layout

The root contains the original Express/SQLite app. Run `npm ci` and `npm start` to use it locally.

`hosted/` contains the deployed Cloudflare Worker version, public HTML/JS, question bank, and schema migrations. Run `npm ci` and `npm run build` within that folder to build it. It requires a D1 binding named `DB`; production deployment is managed through Sites. Building or pushing to this GitHub repository alone does not redeploy the hosted Site.

User accounts, password hashes, quiz results, sessions, and bootstrap secrets are not stored in this repository. The existing accounts were transferred through a secret hosting environment value.

The Render configuration is an optional paid alternative, not the current hosting service.

`public-host/` contains the Cloudflare Workers Free public address configuration. Deploy with Wrangler after signing in to the owner account.

The deployed version now includes personal and spaced revision, exam codes and shuffled options, staff question approval, question quality analysis, student question reports, topic resources, accessibility options, verified account recovery, and encrypted full data backup/restore. See `hosted/README.md` for behaviour and limits.

Classroom tools add class performance analysis, exam readiness checks, staff-assigned revision, private mistake notebooks, question version history, duplicate checks, multi-topic exams, and optional administrator two-factor authentication.

The public front page uses the owner-provided Coding Lab flyer, its complete campaign text, a responsive navy/gold/turquoise layout, and student/staff login panels. The original flyer is embedded directly, without external image dependencies.

Four owner-supplied Word documents added 4,000 questions with their answer keys. Topic aliases map the source headings to the existing ten subjects; source filenames and question numbers form unique import keys. See `hosted/imported-bank-manifest.json` for per-file counts, source hashes and title mapping. The added questions have unrated difficulty and no authored explanations in the source documents.

Student access is now locked after registration: announcements and original educational quotes are available, while questions open only through explicitly staff-approved exams. Staff select recipients, chapters, counts, time slots, and may revoke permission. Two extra minutes are included in the personal timer and final closing deadline. Independent practice and student learning-resource/notebook tools are disabled under this policy.

Administrators can monitor successful student/staff sign-ins by date, time, account and timezone, including explicit sign-outs and valid/expired/ended session state. Login activity exports are available as PDF, DOCX and XLSX. Recording starts when migration 0009 is deployed; earlier login history is unavailable.

Exam access: Staff exam cards show approved usernames. Exact username search distinguishes similar accounts; returning students refresh permissions immediately. Duplicate scheduling clicks are blocked.

Staff review: Teaching Workspace now lists submitted exams and provides answer-level review with individual mark approval. Manual results remain hidden until the owning staff member or administrator approves. Approvals retain the reviewer and UTC timestamp.

Session fix: student, staff and administrator logins now use separate HttpOnly sessions. Signing in or out as a student no longer replaces the staff login in another tab. API requests identify the page role and reject stale account tabs.

Grade 8 foundations: 500 original basic MCQs (10 topics, 50 per topic) in a separate database bank. All students can take 10-question practice one question at a time, earn 2 marks per correct answer and receive an instant chart and explanations. Performance bands: Excellent 18-20, Good 14-16, Developing 10-12, Needs practice 0-8. Practice is separate from staff exams and does not unlock the exam bank. Transactional allocation cycles through 50 shuffled mixed-topic sets, so 50 consecutive new allocations have no overlapping questions. Questions repeat after a full allocation cycle. Dataset seeds idempotently on first practice use; schema migration 0011 contains only tables and indexes.

Python Studio: authenticated students and staff can run Python 3 locally using pinned Pyodide 0.27.7 in an opaque-origin sandbox and disposable worker. Includes beginner examples, indentation, stdin lines, output/errors, Stop and a 10-second execution limit. Private scratch files remain private. Staff create programming lessons for selected students, share live demonstration code/output without overwriting student work, monitor classroom code/output/runs/activity, send feedback, receive submissions and close/revoke access. Classroom views poll every 5 seconds; code saves after a typing pause. Program output is browser-reported and is not an automatic grading signal. Schema migration 0012 adds only Python classroom tables.

Student dashboard refresh: personalised welcome, four activity cards, private progress rings from all saved practice attempts, earned achievement badges, permitted classroom notice, rotating Python practice prompts, learning steps and phone navigation. Python Studio adds per-account local light/dark editor preferences and four text sizes. Existing exam permissions and result approval remain in place. Daily challenges are optional practice and are not automatically graded.

Learning workflow: My Tasks combines assigned exams and Python lessons with optional due dates, status and submission receipts. The private feedback inbox tracks unread/read teacher comments and released assessments/results. Python rubrics use correctness /10, readability /5 and explanation /5; staff can save private drafts and release a versioned assessment of the exact submitted code, output and explanation. Published assessments stay immutable, changed submissions require a new review, and membership/owner checks restrict access. Schema migration 0013 adds nullable lesson due dates, student explanations and assessment/inbox tables.

Easy exams now have a separate 500-question foundation pool (50 per existing chapter), bringing the bank to 5,000 questions. Easy uses direct recall and single-gate reasoning; imported unrated questions are never substituted. Staff see per-level availability before scheduling. Existing attempts retain their snapshots.


Staff login now opens separate 2026-2029 and 2029-2031 syllabus workspaces. The original 5,000 questions, schedules and saved attempts remain in 2026-2029. The new owner-supplied 4,400-question bank has 11 chapters with 100 Easy, Medium, Intermediate and Hard questions per chapter. Questions, exam schedules, student selection, submission review and daily reports use the selected syllabus. A staff-only download serves the original 2029-2031 syllabus PDF. See hosted/syllabus-2029-manifest.json for source hashes.


Pseudocode Studio is available to staff and students. It includes a bounded Cambridge-style teaching interpreter, local isolated execution, output, recorded variable tracing, predictions, examples, private practice, selected-student classrooms, live demonstrations, student activity monitoring, submissions, feedback and device draft recovery. Help lists the supported subset and limits; it is not a full exam-language compiler. Pseudocode records are included in administrator backups. Existing Python and MCQ permissions remain separate.

