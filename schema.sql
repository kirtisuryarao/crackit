PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS students (id INTEGER PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)));
CREATE TABLE IF NOT EXISTS drives (id INTEGER PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)));
CREATE TABLE IF NOT EXISTS companies (id INTEGER PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)));
CREATE TABLE IF NOT EXISTS applications (id INTEGER PRIMARY KEY, student_id INTEGER NOT NULL REFERENCES students(id), drive_id INTEGER NOT NULL REFERENCES drives(id), stage TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)), UNIQUE(student_id, drive_id));
CREATE TABLE IF NOT EXISTS offers (id INTEGER PRIMARY KEY, student_id INTEGER NOT NULL REFERENCES students(id), data TEXT NOT NULL CHECK(json_valid(data)));
CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)));
CREATE TABLE IF NOT EXISTS announcements (id INTEGER PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)));
CREATE TABLE IF NOT EXISTS accounts (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, role TEXT NOT NULL CHECK(role IN ('officer','student')), student_id INTEGER REFERENCES students(id), password_hash TEXT NOT NULL, salt TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id), expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS bookmarks (student_id INTEGER NOT NULL REFERENCES students(id), drive_id INTEGER NOT NULL REFERENCES drives(id), PRIMARY KEY(student_id, drive_id));
CREATE TABLE IF NOT EXISTS registrations (student_id INTEGER NOT NULL REFERENCES students(id), event_id INTEGER NOT NULL REFERENCES events(id), created_at TEXT NOT NULL, PRIMARY KEY(student_id, event_id));
CREATE TABLE IF NOT EXISTS documents (id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL REFERENCES students(id), kind TEXT NOT NULL, name TEXT NOT NULL, size INTEGER NOT NULL, content BLOB NOT NULL, created_at TEXT NOT NULL, offer_id INTEGER REFERENCES offers(id));
CREATE TABLE IF NOT EXISTS notification_reads (student_id INTEGER NOT NULL REFERENCES students(id), notification_key TEXT NOT NULL, PRIMARY KEY(student_id, notification_key));
CREATE INDEX IF NOT EXISTS applications_student_idx ON applications(student_id);
CREATE INDEX IF NOT EXISTS offers_student_idx ON offers(student_id);
CREATE INDEX IF NOT EXISTS documents_student_idx ON documents(student_id);

CREATE TABLE IF NOT EXISTS prep_attempts (id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL REFERENCES students(id), kind TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS prep_student_idx ON prep_attempts(student_id);

CREATE TABLE IF NOT EXISTS subject_progress (student_id INTEGER NOT NULL REFERENCES students(id), subject TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY(student_id,subject));
CREATE TABLE IF NOT EXISTS subject_sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL REFERENCES students(id), subject TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS subject_session_owner ON subject_sessions(student_id,subject);
CREATE TABLE IF NOT EXISTS subject_recordings (id INTEGER PRIMARY KEY AUTOINCREMENT,student_id INTEGER NOT NULL REFERENCES students(id),subject TEXT NOT NULL,mime TEXT NOT NULL,content BLOB NOT NULL,created_at TEXT NOT NULL);

-- Code Quest question bank and per-student practice records.
CREATE TABLE IF NOT EXISTS quest_problems (id TEXT PRIMARY KEY, position INTEGER NOT NULL, category TEXT NOT NULL, language TEXT NOT NULL, title TEXT NOT NULL, topic TEXT NOT NULL, level TEXT NOT NULL CHECK(level IN ('Easy','Medium','Hard')), points INTEGER NOT NULL CHECK(points>0), minutes INTEGER NOT NULL CHECK(minutes>0), description TEXT NOT NULL, hint TEXT NOT NULL DEFAULT '', starter TEXT NOT NULL, solution TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT 'driveready', active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)));
CREATE INDEX IF NOT EXISTS quest_problem_filter ON quest_problems(active,category,topic,level);
CREATE TABLE IF NOT EXISTS quest_tests (problem_id TEXT NOT NULL REFERENCES quest_problems(id) ON DELETE CASCADE, position INTEGER NOT NULL, args TEXT NOT NULL CHECK(json_valid(args)), expected TEXT CHECK(expected IS NULL OR json_valid(expected)), hidden INTEGER NOT NULL DEFAULT 0 CHECK(hidden IN (0,1)), PRIMARY KEY(problem_id,position));
CREATE TABLE IF NOT EXISTS quest_drafts (student_id INTEGER NOT NULL REFERENCES students(id), problem_id TEXT NOT NULL REFERENCES quest_problems(id), code TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY(student_id,problem_id));
CREATE TABLE IF NOT EXISTS quest_submissions (id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL REFERENCES students(id), problem_id TEXT NOT NULL REFERENCES quest_problems(id), code TEXT NOT NULL, passed INTEGER NOT NULL CHECK(passed IN (0,1)), passed_count INTEGER NOT NULL, total_count INTEGER NOT NULL, results TEXT NOT NULL CHECK(json_valid(results)), created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS quest_submission_student ON quest_submissions(student_id,problem_id,passed);
CREATE INDEX IF NOT EXISTS quest_submission_time ON quest_submissions(student_id,created_at);
CREATE TABLE IF NOT EXISTS quest_saved (student_id INTEGER NOT NULL REFERENCES students(id), problem_id TEXT NOT NULL REFERENCES quest_problems(id), PRIMARY KEY(student_id,problem_id));
CREATE TABLE IF NOT EXISTS quest_notes (student_id INTEGER NOT NULL REFERENCES students(id), problem_id TEXT NOT NULL REFERENCES quest_problems(id), body TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY(student_id,problem_id));
CREATE TABLE IF NOT EXISTS quest_lessons_done (student_id INTEGER NOT NULL REFERENCES students(id), lesson_id TEXT NOT NULL, done_at TEXT NOT NULL, PRIMARY KEY(student_id,lesson_id));
CREATE TABLE IF NOT EXISTS quest_plans (student_id INTEGER PRIMARY KEY REFERENCES students(id), days INTEGER NOT NULL, created_at TEXT NOT NULL, tasks TEXT NOT NULL CHECK(json_valid(tasks)));
CREATE TABLE IF NOT EXISTS quest_mocks (id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL REFERENCES students(id), problems TEXT NOT NULL CHECK(json_valid(problems)), started_at TEXT NOT NULL, deadline TEXT NOT NULL, finished_at TEXT);
CREATE INDEX IF NOT EXISTS quest_mock_student ON quest_mocks(student_id);
CREATE TABLE IF NOT EXISTS quest_code_drafts (student_id INTEGER NOT NULL REFERENCES students(id), problem_id TEXT NOT NULL REFERENCES quest_problems(id), language TEXT NOT NULL, code TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY(student_id,problem_id,language));

-- Low-level design. One row per student and problem keeps the notes, the class drawing and the self-check.
CREATE TABLE IF NOT EXISTS design_problems (id TEXT PRIMARY KEY, position INTEGER NOT NULL, title TEXT NOT NULL, level TEXT NOT NULL CHECK(level IN ('Easy','Medium','Hard')), kind TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)));
CREATE TABLE IF NOT EXISTS design_work (student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE, design_id TEXT NOT NULL REFERENCES design_problems(id), round TEXT NOT NULL DEFAULT 'design' CHECK(round IN ('design','build','hard')), questions TEXT NOT NULL DEFAULT '', asked INTEGER NOT NULL DEFAULT 0 CHECK(asked IN (0,1)), hints INTEGER NOT NULL DEFAULT 0 CHECK(hints>=0), notes TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(notes)), drawing TEXT NOT NULL DEFAULT '{"nodes":[],"edges":[]}' CHECK(json_valid(drawing)), ticks TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(ticks)), seconds INTEGER NOT NULL DEFAULT 0 CHECK(seconds>=0), saved INTEGER NOT NULL DEFAULT 0 CHECK(saved IN (0,1)), finished_at TEXT, updated_at TEXT NOT NULL, PRIMARY KEY(student_id,design_id));

-- Code Lab. The labs themselves live in labs/*.lab; lab_labs keeps one row per lab so results stay linked to it.
CREATE TABLE IF NOT EXISTS lab_labs (id TEXT PRIMARY KEY, title TEXT NOT NULL, track TEXT NOT NULL, language TEXT NOT NULL, difficulty TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS lab_workspaces (id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE, lab_id TEXT REFERENCES lab_labs(id), name TEXT NOT NULL, stack TEXT, created_at TEXT NOT NULL, opened_at TEXT NOT NULL, CHECK((lab_id IS NULL)<>(stack IS NULL)), UNIQUE(student_id,lab_id));
CREATE TABLE IF NOT EXISTS lab_files (workspace_id INTEGER NOT NULL REFERENCES lab_workspaces(id) ON DELETE CASCADE, path TEXT NOT NULL, content TEXT NOT NULL, made INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL, PRIMARY KEY(workspace_id,path));
CREATE TABLE IF NOT EXISTS lab_runs (id INTEGER PRIMARY KEY AUTOINCREMENT, student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE, lab_id TEXT NOT NULL REFERENCES lab_labs(id), passed INTEGER NOT NULL, passed_count INTEGER NOT NULL, total_count INTEGER NOT NULL, results TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS lab_run_student ON lab_runs(student_id,lab_id,passed,created_at);
CREATE TABLE IF NOT EXISTS lab_contests (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, about TEXT NOT NULL, starts_at TEXT NOT NULL, ends_at TEXT NOT NULL, created_at TEXT NOT NULL, CHECK(ends_at>starts_at));
CREATE TABLE IF NOT EXISTS lab_contest_labs (contest_id INTEGER NOT NULL REFERENCES lab_contests(id) ON DELETE CASCADE, lab_id TEXT NOT NULL REFERENCES lab_labs(id), position INTEGER NOT NULL, PRIMARY KEY(contest_id,lab_id));
CREATE TABLE IF NOT EXISTS lab_contest_entries (contest_id INTEGER NOT NULL REFERENCES lab_contests(id) ON DELETE CASCADE, student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE, joined_at TEXT NOT NULL, PRIMARY KEY(contest_id,student_id));
