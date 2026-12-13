# Code0 usage log

> **Fill this in yourself as you actually use Code0.** Reviewers score AI-tool usage *and* independent understanding (and may ask you to explain any part of the code), so every entry should describe something you really did, including what you checked yourself. Delete this note and any activity you didn't do.

Install: VS Code → Extensions → search **Code0** (`frigga.code0`). The repo recommends it in `.vscode/extensions.json`.

For each activity record: **Goal**, **Prompt** (what you asked), **What Code0 produced**, **What I verified independently** (tests run, docs read, edge cases tried, anything changed or rejected), and **Outcome**.

---

## Suggested activities (each maps to a real part of OneDesk)

### 1. Understand the settle-up algorithm (application understanding)
Open `server/src/modules/expenses/splits.js` and ask Code0 to explain `simplifyDebts` and why amounts are integer paise.
*Verify:* work through a 3-person example on paper, then run `npm --prefix server run test:unit` and read the property tests in `tests/unit/splits.test.js`.

### 2. Generate extra API tests (testing)
Ask Code0 for more Supertest cases, e.g. editing an exact-split expense with new shares, or `?due=later` in the study planner.
*Verify:* run them; deliberately break the code they cover and confirm they fail; restore it.

### 3. Review the aggregation for edge cases (debugging / code review)
Ask Code0 to review the subject-progress aggregation in `study.controller.js`.
*Verify:* compare with bug #1 in `docs/DEVELOPMENT_LOG.md` (missing dates in `$lt`). Did it spot that class of issue? Check its claims against the MongoDB docs.

### 4. Refactor a component (refactoring)
Ask Code0 to split `GroupDetailPage.jsx` into smaller components (e.g. `SettleUpCard`, `BalancesCard`, `ExpenseList`).
*Verify:* `npm --prefix client test`, `npm --prefix client run build`, then click through add expense → record payment → delete.

### 5. Add a feature end to end (component + API + database)
Examples: **CSV export of a group's expenses**, **recurring study tasks**, or a **"copy as Markdown"** button for snippets. Use Code0 for the model/validator/controller/form changes.
*Verify:* new tests on both sides, validation errors in the UI, and the stored documents in MongoDB Compass.

---

## Log

### Activity 1: _title_
- **Goal:**
- **Prompt:**
- **What Code0 produced:**
- **What I verified independently:**
- **Outcome:**

### Activity 2: _title_
- **Goal:**
- **Prompt:**
- **What Code0 produced:**
- **What I verified independently:**
- **Outcome:**

### Activity 3: _title_
- **Goal:**
- **Prompt:**
- **What Code0 produced:**
- **What I verified independently:**
- **Outcome:**

<!-- Add Activity 4 and 5 the same way if you do them. -->
