# OneDesk

**A MERN personal hub for students: study planner, expense splitter, snippet vault, and a portfolio + resume manager, all behind one login.**

Student life is spread across too many places. Deadlines sit in WhatsApp, trip expenses in someone's notes app, useful commands in browser history, and the resume drifts out of sync with the portfolio site. OneDesk puts the four things I actually use into one app with a dashboard that shows what needs attention today.

![OneDesk demo](docs/demo.gif)

▶ **[Watch the full demo video (1 min, plays in the browser)](https://jaibalaji-e.github.io/OneDesk/docs/demo.mp4)**: login, dashboard, study planner, splitting and settling an expense, snippet vault, portfolio and the generated resume.

🌐 **Live app: [onedesk-sdh7.onrender.com](https://onedesk-sdh7.onrender.com)**. Log in with `demo@onedesk.dev` / `demo1234`. It runs on Render's free tier, so the first visit after a quiet period can take about a minute to wake up, and the demo data resets when the service restarts.

**Try it in one step:** with only Node.js installed, run `npm run install:all && npm run demo` (or double-click `setup-and-run.bat` on Windows). It starts a temporary in-memory MongoDB with demo data, so there's nothing else to install.

---

## Features

### 🏠 Dashboard
- Tasks that are overdue or due today, ticked off right from the home screen
- Exam countdowns, net balance across all expense groups, recent snippets
- Portfolio completeness checklist

### ✎ Study planner
- Subjects with course code, colour and **exam date** (countdown everywhere)
- Tasks with type (assignment, exam, lab, …), priority, due date and notes; optional subject
- Per-subject progress (done / total / overdue)
- Filters: to do / done / all, due window (overdue, today, next 7 days, later, none), subject, search

### ₹ Expense splitter
- Groups (trip, hostel room, project team); friends don't need accounts
- **Equal** splits (pick who's in) or **exact** amounts, with a live "left to assign" counter
- Per-person balances and **settle-up suggestions**: the fewest payments that clear everyone
- Record repayments as settlements; add, rename or remove people (protected if they're part of expenses)
- **Integer-paise arithmetic**, so balances always add up to exactly zero

### { } Snippet vault
- Code, commands and notes with language and tags; pinned items stay on top
- Search across title, content and tags, filter by tag chip or kind
- One-click copy, and Tab indents in the editor

### ◆ Portfolio + resume
- Profile (headline, summary, links, grouped skills) plus projects, experience, education and achievements
- Featured and hidden flags per entry
- **Printable resume** generated from the same data (browser *Print → Save as PDF*)
- **Public JSON API** (`/api/public/portfolio/:username`, opt-in) so a separate portfolio website always shows the latest data

### Across the app
- JWT auth with bcrypt-hashed passwords; every record is scoped to its owner
- Validation in the browser **and** on the server, with server errors shown on the matching field
- Responsive layout (sidebar → drawer on mobile), accessible forms and dialogs, toasts, empty and error states

## Tech stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18, React Router 6, Axios, Vite, plain CSS with design tokens (no UI framework) |
| Backend | Node.js, Express 4, express-validator, JWT, bcryptjs, Helmet, CORS, express-rate-limit, Morgan |
| Database | MongoDB with Mongoose 8: schemas, hooks, compound/unique indexes, aggregation pipelines |
| Testing | Jest + Supertest + mongodb-memory-server (API), Vitest + React Testing Library (UI) |
| Tooling | GitHub Actions CI, Code0 and Claude (AI assistants), Playwright (demo recording), nodemon, concurrently |

## Architecture

```
┌──────────────────────────┐   /api/*  JSON + Bearer JWT    ┌──────────────────────────────────┐    ┌──────────┐
│ React SPA (Vite)         │ ─────────────────────────────▶ │ Express API                      │ ─▶ │ MongoDB  │
│ pages/ per feature       │ ◀───────────────────────────── │ modules/<feature>/               │    │          │
│ hooks: useAsync, useForm │  { success, data | errors }    │   model → validators →           │    └──────────┘
│ context: Auth, Toast     │                                │   controller → routes            │
└──────────────────────────┘                                │ core/: auth, errors, validation  │
        ▲ your portfolio site ── GET /api/public/... ──────▶│ (public router: open CORS)       │
                                                            └──────────────────────────────────┘
```

**Request flow:** route → `protect` (JWT → `req.user`) → express-validator rules → `validate` (400 + field errors) → controller (ownership check, business logic) → Mongoose model (schema rules and hooks) → central `errorHandler` (one JSON error shape).

```
onedesk/
├── server/src/
│   ├── core/                 auth middleware, ApiError, errorHandler, validate, shared rules & helpers
│   ├── modules/
│   │   ├── auth/             User model, register/login/me
│   │   ├── study/            Subject + Task models, filters, progress aggregation, overview
│   │   ├── expenses/         Group + Expense models, splits.js (pure money logic), settle-up
│   │   ├── snippets/         Snippet model, search, tag/language counts
│   │   ├── portfolio/        Profile + PortfolioItem models, public API
│   │   └── dashboard/        combines each module's summary
│   ├── app.js                Express app factory (imported by tests)
│   ├── server.js             connect + listen + graceful shutdown
│   ├── demo.js               zero-install demo: in-memory MongoDB + seed + API
│   └── seed.js               demo data for every module
├── server/tests/
│   ├── unit/                 money logic (incl. randomized property tests), validators, models, errors, HTTP
│   └── integration/          auth, study, expenses, snippets/portfolio/dashboard against MongoDB
├── client/src/
│   ├── api/                  axios instance (token + 401 handling), service wrappers
│   ├── hooks/                useAsync (stale-safe loading), useForm (validation + server errors), useDebounce
│   ├── components/           Layout (shell + route guards), Modal, common UI
│   ├── pages/                Dashboard, study/, expenses/, snippets/, portfolio/ (incl. ResumePage)
│   └── utils/                money (rupees ↔ paise), dates, validation
└── docs/                     screenshots, DEVELOPMENT_LOG.md, CODE0_LOG.md
```

### Data model

```
User          { name, username (unique, public handle), email (unique), password (bcrypt) }

Subject       { user, name, nameKey (lowercase, unique per user), code, color, examDate }
Task          { user, subject → Subject | null, title, type, priority, dueDate, done, completedAt, notes }

Group         { user, name, members: [{ _id, name, isMe }] }        // 2-20 unique names
Expense       { user, group → Group, kind: expense|settlement, description,
                amount (integer paise), paidBy (member id), splitType: equal|exact,
                shares: [{ member, amount }], category, date }

Snippet       { user, title, content, kind: code|command|note, language, tags[], pinned }

Profile       { user (unique), headline, summary, location, contactEmail, phone,
                links: [{ label, url }], skills: [{ category, items[] }], isPublic }
PortfolioItem { user, type: project|experience|education|achievement, title, subtitle, meta,
                startDate, endDate, current, description, bullets[], tags[], url, repoUrl,
                featured, visible }
```

### REST API

Everything except `/api/auth/register`, `/api/auth/login`, `/api/health` and `/api/public/*` needs `Authorization: Bearer <token>`.

| Area | Endpoints |
|------|-----------|
| Auth | `POST /api/auth/register` · `POST /api/auth/login` · `GET /api/auth/me` |
| Dashboard | `GET /api/dashboard` |
| Study | `GET/POST /api/study/subjects` · `PATCH/DELETE /api/study/subjects/:id` · `GET/POST /api/study/tasks?status=&due=&subject=&search=&sort=` · `PATCH/DELETE /api/study/tasks/:id` · `GET /api/study/overview` |
| Expenses | `GET/POST /api/groups` · `GET/PATCH/DELETE /api/groups/:id` · `PATCH/DELETE /api/groups/:id/members/:memberId` · `POST /api/groups/:id/expenses` · `PATCH/DELETE /api/groups/:id/expenses/:expenseId` · `POST /api/groups/:id/settlements` |
| Snippets | `GET/POST /api/snippets?search=&tag=&kind=&language=` · `GET /api/snippets/tags` · `GET/PATCH/DELETE /api/snippets/:id` |
| Portfolio | `GET /api/portfolio` · `PUT /api/portfolio/profile` · `POST /api/portfolio/items` · `PATCH/DELETE /api/portfolio/items/:id` |
| Public | `GET /api/public/portfolio/:username` (open CORS; 404 unless the owner made it public) |

Money fields are **integer paise** (`₹450.50` → `45050`). Success: `{ "success": true, "data": … }`. Error: `{ "success": false, "message": "Validation failed", "errors": [{ "field": "amount", "message": "…" }] }`. Status codes: 400 validation / bad id / bad JSON · 401 auth · 404 missing **or not yours** · 409 duplicate or member still in use · 413 body > 100 KB · 429 too many login attempts.

## Setup and installation

**Prerequisites:** Node.js 18+ and MongoDB, using any one of:
- [MongoDB Community Server](https://www.mongodb.com/try/download/community) installed locally,
- a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster, or
- Docker: `docker compose up -d` (uses the included `docker-compose.yml`).

```bash
git clone https://github.com/JAIBALAJI-E/onedesk.git
cd onedesk
npm run install:all
cp server/.env.example server/.env     # Windows: copy server\.env.example server\.env
```

Edit `server/.env`:

| Variable | Example | Notes |
|----------|---------|-------|
| `MONGO_URI` | `mongodb://127.0.0.1:27017/onedesk` | or your Atlas connection string |
| `JWT_SECRET` | long random string | `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | `7d` | |
| `PORT` | `5000` | |
| `CLIENT_ORIGIN` | `http://localhost:5173` | CORS allow-list for the app (the public API is open to all origins) |

## Running the application

**Quickest (no MongoDB install):**

```bash
npm run demo    # in-memory MongoDB + demo data + API + React; data resets when stopped
```

On Windows you can also double-click **`setup-and-run.bat`**. It installs everything and uses your local MongoDB if one is installed, or demo mode if not.

**With your own MongoDB (data persists):**

```bash
npm run seed    # optional demo data → log in as demo@onedesk.dev / demo1234
npm run dev     # API on :5000 + React on :5173
```

Open **http://localhost:5173**. Production build: `npm run build` (static files in `client/dist`; set `VITE_API_URL` if the API is hosted elsewhere).

**Using the public portfolio API from your own site:** Portfolio → *Share & resume* → switch to **Public**, then:

```js
const res = await fetch('https://<your-api-host>/api/public/portfolio/<username>');
const { data } = await res.json(); // data.projects, data.skills, data.experience, data.education, …
```

## Testing

```bash
npm test                              # everything (127 tests)
npm --prefix server test              # API: 63 unit + 32 integration
npm --prefix server run test:unit     # no database needed
npm --prefix client test              # UI: 32 tests
```

Integration tests start a throwaway in-memory MongoDB (`mongodb-memory-server`). The first run downloads a MongoDB binary (~100 MB). To use an existing server instead: `MONGO_URI_TEST=mongodb://127.0.0.1:27017 npm --prefix server test`.

**What's covered:**
- **Money logic:** equal splits always sum to the total, leftover paise handling, exact-share validation, balances always net to zero, and settle-up clearing every balance in ≤ n−1 payments (randomized property tests over 50 generated groups)
- **Auth:** hashing, duplicate email/username (409 naming the field), no user enumeration on login, token edge cases
- **Ownership:** other users get 404 for groups, expenses, snippets, portfolio items, and can't attach tasks to someone else's subject
- **Study:** progress counts (incl. the undated-task regression), all due filters, sorting with undated tasks last, cascade delete
- **Expenses:** default/equal/exact splits, members outside the group rejected, settlements, re-split on edit, protected member removal
- **Portfolio:** public API is private by default, hides hidden items and internal fields, sends open CORS headers
- **UI:** live split preview, exact-split "left to assign", rupee → paise conversion, server errors mapped to fields with focus, form field mapping, modal focus regression

Bugs found during development and how each was fixed: **[docs/DEVELOPMENT_LOG.md](docs/DEVELOPMENT_LOG.md)**. CI runs all tests and the production build on every push (`.github/workflows/ci.yml`).

## Screenshots

| Dashboard | Study planner |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Study](docs/screenshots/study.png) |
| **Group with settle-up suggestions** | **Exact split with "left to assign"** |
| ![Group](docs/screenshots/group-detail.png) | ![Add expense](docs/screenshots/add-expense-exact.png) |
| **Snippet vault** | **Portfolio projects** |
| ![Snippets](docs/screenshots/snippets.png) | ![Projects](docs/screenshots/portfolio-projects.png) |
| **Public API + resume** | **Generated resume** |
| ![Share](docs/screenshots/portfolio-share.png) | ![Resume](docs/screenshots/resume.png) |

| Mobile: dashboard | Mobile: menu | Mobile: group |
|---|---|---|
| <img src="docs/screenshots/mobile-dashboard.png" width="240" alt="Mobile dashboard"> | <img src="docs/screenshots/mobile-menu.png" width="240" alt="Mobile menu"> | <img src="docs/screenshots/mobile-group.png" width="240" alt="Mobile group"> |

| Expenses list | Settle-up confirmation |
|---|---|
| ![Expenses list](docs/screenshots/expenses.png) | ![Settle confirmation](docs/screenshots/settle-confirm.png) |
| **Portfolio profile** | **Register form validation** |
| ![Portfolio profile](docs/screenshots/portfolio-profile.png) | ![Register validation](docs/screenshots/register-validation.png) |

**Demo video:** [watch in the browser](https://jaibalaji-e.github.io/OneDesk/docs/demo.mp4) (file: [docs/demo.mp4](docs/demo.mp4); recorded from the running app with an automated Playwright walkthrough).

## AI development experience

I used two AI tools on this project, and treated their output as drafts to verify, not as answers to trust.

- **Code0 (CodeZero) for VS Code**, the tool this assignment requires, for understanding code, generating tests, code review and viewing git history. I ran it with the free OpenRouter models, after first fixing its default Copilot provider, which wasn't installed.
- **Claude (Anthropic)** as my main pair programmer for building the app: planning the architecture, writing and refactoring code, writing tests, debugging, and cross-checking Code0's answers.

Every AI suggestion was checked by reading the diff, running the test suites (127 tests) and, for new tests, breaking the code on purpose to confirm the test fails. Code0 was useful but not always right: it overstated an algorithm's guarantee and made two incorrect claims in a review. Those are documented below.

### Tasks where I used Code0

| # | Task | How Code0 helped | How it was verified | Outcome |
|---|------|------------------|---------------------|---------|
| 1 | **Check git history** (Git Tree view) | Showed all commits and that `main` = `origin/main` after merging the GitHub-side commits | Compared commit hashes with GitHub | Confirmed a clean merge |
| 2 | **Understand the expense-splitting logic** | Read 3 files and explained integer paise, leftover-paise splitting, settlements and the greedy settle-up algorithm | Checked line numbers, wiring and examples against the code and tests | Caught one overclaim: greedy gives ≤ n−1 payments, not a guaranteed minimum |
| 3 | **Generate a unit test** for `splitEqually` | Wrote a test in the file's style, asked approval before editing, ran it | Read the diff before allowing; reran tests; mutation check (34 → 35 fails) | Test kept in `splits.test.js` |
| 4 | **Review `errorHandler.js`** for errors that fall through to 500 | Listed candidate error types | Checked each claim: 2 valid, 2 wrong, 2 not applicable | Added 503 for database outages and 401 for `NotBeforeError`, plus 2 regression tests |

#### Code0 screenshots

| Git Tree: commit history (task 1) | Provider error before switching to OpenRouter |
|---|---|
| ![Code0 Git Tree](docs/code0/1-git-tree.png) | ![Code0 provider error](docs/code0/2-provider-error.png) |
| **Diff approval before writing the test (task 3)** | **Code0 running the tests: 21 passed (task 3)** |
| ![Code0 diff approval](docs/code0/3-test-diff-approval.png) | ![Code0 test result](docs/code0/4-test-result.png) |

Full write-up with prompts, screenshots and the claim-by-claim review: **[docs/CODE0_LOG.md](docs/CODE0_LOG.md)**

## Known limitations

- **Token storage:** the JWT lives in `localStorage` (readable by XSS). Production would use an `httpOnly` cookie with CSRF protection and refresh tokens.
- **No password reset or email verification.**
- **Single currency (INR)** per group; no currency conversion.
- **Group members are names, not accounts.** Friends can't log in to see a shared group; the owner manages it.
- **Settle-up is greedy:** always ≤ n−1 payments, but not guaranteed to be the absolute minimum (that problem is NP-hard).
- **Balances are computed in application code** from a group's expenses. That's exact and simple at personal scale, but large shared groups would want stored running balances.
- **Search uses case-insensitive regex**, not a text index. Fine for one person's data, not for a big shared dataset.
- **No file uploads:** no profile photo or receipt images.
- **Reminders are in-app only** (dashboard and countdowns); no email or push notifications.
- **Dates are date-only (UTC midnight).** Forms send the user's local date, so this only matters for direct API calls around midnight.
- **Rate limiting is in-memory:** it resets on restart and isn't shared across instances.
- **Enums are duplicated** in client and server constants and must be kept in sync by hand.

## License

MIT
