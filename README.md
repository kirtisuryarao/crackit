# DriveReady

Student and placement officer portals with a shared SQLite database. Requires Node.js 24+; no npm dependencies or cloud account.

Run `npm run setup:env` once to generate a private `.env` file, then `npm start`. Open http://127.0.0.1:5173/student or http://127.0.0.1:5173/ for officers. Data persists in `data/driveready.sqlite`. PORT and DB_PATH environment variables override defaults. Database and test artifacts are excluded from Git.

## Demo sign-in

There is no built-in demo password. Set `DEMO_PASSWORD` (at least 12 characters) in the environment or private `.env` file before initial database creation. `npm run setup:env` generates a random value without printing it; read your local `.env` when signing in. The sign-in page fills only account emails.

- Verified student: rohan@student.driveready.local
- Pending student: ananya@student.driveready.local
- Student with offer: kabir@student.driveready.local
- Officer: placement@driveready.local

In the first (demo) college, new students added by officers receive an account with their entered email and the demo password. In other colleges they get a temporary password. DEMO_PASSWORD configures the initial password for newly created demo accounts only; changing it does not rotate existing accounts. Existing local databases retain their credentials; use the admin reset tools for an intentional reset.

## Admin panel

Open http://127.0.0.1:5173/admin. The first time, enter the setup code that `npm start` prints in its window, then create your own admin account. The code changes with every start and stops working once an admin exists. If the only owner forgets the password, run `npm run admin:reset -- name@example.com`.

- Owners manage everything. Support admins manage officers, students and announcements, and can open an officer portal. View-only admins cannot change anything.
- Every college keeps its records in its own SQLite file. `data/driveready.sqlite` stays the first college. New colleges are in `data/driveready-colleges/`. Colleges, sign-in accounts, admins, the activity log, shared drives and question changes are in `data/driveready.central.sqlite`. Keep these files together.
- New officers, students and admins get a temporary password, which is shown once. DriveReady does not send email. The first college keeps its demo accounts and demo password, so do not put real students there without changing that.
- New colleges start with Code Lab and "Run code on the server" off. That second feature runs student programs on this computer without a sandbox.
- Backups are in `data/driveready-backups/`. A copy named `before-admin-panel-...` is made once, the first time this version starts. To restore a college, stop DriveReady, replace that college's file with the backup, delete the `-wal` and `-shm` files next to it, and start again. A college backup does not include sign-in accounts, so back up `driveready.central.sqlite` too while DriveReady is stopped.
- `npm run quest:import` adds questions to the first college only. Use the question bank in the admin panel to reach every college. Low-level designs can't be edited there.

## App tour

Both portals offer a guided tour the first time someone opens the home screen in a browser. Select Tour in the header to replay it. Next, Back, Skip, the arrow keys and Escape all work, and closing the tour returns to the starting page. The tour only opens screens; it never changes data. Steps are listed at the top of `tour.js`. Whether it has been seen is kept in the browser's local storage, not in the database.

## Interview preparation

Student portal > Interview prep includes eight aptitude questions, eight technical questions, six HR prompts, and a five-question written mock interview. Quiz sessions have a continuous 12-minute timer; leaving does not pause it. Use Save answer, Previous/Next, or Save & return to save drafts. Resume and review sessions through practice history. Completed quizzes include answers and explanations. HR/mock sessions provide writing checklists and coaching prompts, not AI grading or readiness scores. All attempts and responses are stored in the prep_attempts database table, scoped to the signed-in student. No paid APIs, speech recording, or third-party processing are used. The question bank is a starter curriculum.

## Placement workflows

Students can edit profiles, browse and save jobs, apply and withdraw, track rounds, upload PDFs, respond to offers, register for events, download calendar entries, and read announcements. Academic changes require officer reverification. Officers manage shared drives, profiles, documents, applications, offers, companies, events, announcements, and policy settings. Revision checks prevent stale officer writes from replacing newer changes. Students refresh on focus and every 20 seconds outside editing; officers can use Refresh data.

## Validation

`npm test` runs integration tests for sign-in, role isolation, eligibility, application ownership, duplicate prevention, profile reverification, documents, offers, registrations, notifications, practice scoring and ownership, and persistence after restart. `npm run check` checks the core JavaScript syntax; prep.js and prep-server.mjs can also be checked with node --check.

## Scope

This is a loopback-only development build, and its first college has fictional demo accounts. Public deployment needs HTTPS cookies, scheduled backups, upload scanning, and a deployment review. Stop the server before copying the full data directory for a local backup. No cloud hosting, email/SMS, recruiter portal, multi-college tenancy, or AI integration is configured. PDF uploads are limited to 5 MB with extension and header validation; that is not malware scanning.

## Code Quest

Student portal > Code Quest has 276 problems in our own wording, in Easy, Medium and Hard: 162 DSA, 42 SQL, 40 Computer science, 20 Linux shell and 12 Machine coding. A machine coding problem has two parts: the student writes a class that answers a list of commands, and passing part 1 opens part 2, where the task changes and the student goes on with their own program. The points are shared between the parts. Many are well-known interview problems and link to a similar public LeetCode page. Students can filter, page, save and take notes, run code against visible cases or their own input, submit against hidden cases, unlock a written solution after solving, take a one-hour mock interview, follow a study plan, keep a daily streak (India time) and see a leaderboard with first names and initials.

The System design tab has 10 low-level design problems in our own wording. The student writes questions, notes for six steps and a class drawing, takes hints, and then finishes the design. Only then do the model answer, its class diagram and a self-check open. Each problem also has two programs in the usual editor: the whole program in any language, and the hard part, where some methods of the JavaScript program are missing. The source is `quest-bank-lld.mjs`, the work is in `design_work`, and `design.js` is the page.

Questions live in SQLite (`quest_problems`, `quest_tests`). The `quest-bank*.mjs` files are the source for built-in questions and is reloaded at the first Code Quest visit after it changes. Each student record has its own table: `quest_drafts`, `quest_code_drafts`, `quest_submissions`, `quest_saved`, `quest_notes`, `quest_lessons_done`, `quest_plans` and `quest_mocks`. Progress from the first version moves over automatically; the old `quest_progress` table is kept unchanged.

To add questions you own or have a licence to use, run `npm run quest:import -- questions.json`. The file is an array of objects such as:

    {"id":"my-double","title":"Double","topic":"Maths","level":"Easy","description":"Return n times two.","hint":"","signature":"function solve(n)","solution":"","tests":[{"args":[2],"expected":4},{"args":[0],"expected":0,"hidden":true}]}

Nothing is imported if any question in the file is invalid. SQL questions cannot be imported yet.

Computer science and Linux shell questions are multiple choice and are checked on the server. The explanation unlocks after a correct answer, and wrong answers can be retried.

### Languages

JavaScript always works. Python, TypeScript, Java, C++, C, Go and Rust use the compilers installed on the computer that runs DriveReady; the editor marks missing ones "not installed". Restart DriveReady after installing one. Eight problems use trees, maps, mixed values or missing values and stay JavaScript only. Code in these languages is limited to five seconds per case, but it is not sandboxed: it can do anything the DriveReady server can. That is acceptable only while the server listens on 127.0.0.1 for people you trust. Set the environment variable `QUEST_LOCAL_CODE=off` to turn it off, and do so before any wider deployment.

JavaScript runs in the student's browser inside a sandbox with no network and a two-second limit, and the browser reports the result. Scores and the leaderboard are therefore for practice, not tamper-proof assessment. SQL runs on the server: SELECT only, against throwaway in-memory data, in a separate process stopped after four seconds.

## Code Lab

Code Lab gives students projects with several files, an editor, a terminal and checks.

- **Labs:** 55 original labs in Python, pandas, Node.js, SQL, Java, C++ and HTML/CSS/JS, with search, filters, sorting, and table or card views.
- **Challenges:** learning paths that group labs into modules.
- **Playgrounds:** up to 10 per student, from 10 starting points. React loads its library from unpkg.com, so it needs the internet.
- **Contests:** the placement officer opens them under **Lab contests**. A lab counts when all its checks pass while the contest is open.
- **Leaderboard:** 10 XP for the first pass of a lab and 20 XP for each contest solve.

Files, check results, playgrounds and contests are stored in the `lab_*` tables. The day streak is shared with Code Quest.

**Where code runs.** Python, Node.js, SQL, Java, C++ and Go run on the computer that runs DriveReady, with the same access as DriveReady itself. This is not a sandbox. Only use it with people you trust, or set `QUEST_LOCAL_CODE=off` to turn it off. Labs that use pandas need `python -m pip install pandas numpy`. Web pages run in the browser in a closed-off frame, so their check results come from the student's browser.

### Add your own labs

Add a `.lab` file to `labs/` and restart. Each lab starts with `@@lab my-lab-id` and lines such as `title: My lab`. After that come `@@brief` (the instructions), `@@file name` and `@@readonly name` (the files), `@@tests` or `@@cases` (the checks) and `@@solution name`. Copy an existing lab to start. `npm test` checks that every starter fails and every solution passes.

## Dedicated subject quests

Student navigation now includes independent Aptitude, Communication, Management, and Engineering quests. Each has a searchable and bookmarkable library, practice sessions, timed mocks, three linked lessons, a 7/14/21-day study plan, private history, and progress views. Original starter content totals 12 aptitude questions; eight communication scenarios; three management cases and four quick drills; ten engineering questions and two simulations. This does not mirror the reference platform's full content bank, AI grading, GATE marking scheme, or leaderboards.

- Aptitude: topic practice, answer explanations, topic accuracy, resumable mocks. Answers remain hidden until submission. The timer runs on server time and continues while away.
- Communication: optional browser microphone recording (up to three minutes and 5 MB), saved recording playback, written transcripts, coaching guides, and self-review. There is no automatic transcription, pronunciation analysis, CEFR/IELTS grading, or external AI call. Microphone permission is requested only when Record is clicked. Recording transport/ownership is integration-tested; physical microphone capture needs a live-device check.
- Management: fictional case data tables, clarifying questions, structured reasoning, numeric calculations, recommendation drafts, worked examples, and saved self-review. Only arithmetic is automatically graded, using displayed numeric tolerances.
- Engineering: Mechanical/Electrical track preferences, fundamentals questions, ideal resistor and spring simulations with live readings, target calculations, explanations, and saved slider parameters. Simulations are educational idealisations, not real design or safety tools.

Persistence uses subject_progress, subject_sessions, and subject_recordings in SQLite. Drafts autosave after edits and when navigating between questions. Use Save & return to leave a session. Completed sessions are immutable; self-reviews can be updated. Dates in schedules/activity use UTC. Sessions, lessons, plans, preferences, recording references, responses, and self-reviews survive server restarts and are scoped to the student account. Legacy prep_attempts remain intact in the Preparation overview; new subject attempts have separate histories.

All integration tests pass, including the four catalogs, hidden pre-submission answers, ownership, cursor/draft persistence, arithmetic, timer enforcement, self-reviews, recordings, and restart persistence. Browser checks confirmed aptitude scoring, management arithmetic, written communication drafts, live engineering readings, and study-plan saving, with no console errors. This remains a starter curriculum and development app.

## Private configuration

`.env.example` lists variable names with blank values; it contains no credentials. Real `.env` files, databases, backups, recordings, and generated test artifacts are excluded from Git. Tests generate fresh random fixture passwords per process; they do not use application passwords. Set environment variables in your hosting provider when deploying. No secrets are sent to the browser or embedded in frontend code.
