# Code0 usage log

Four real activities with the **Code0 (CodeZero)** VS Code extension on this repository, recorded on 13 Dec 2026. Each one lists what I asked, what Code0 did, how its output was checked, and the outcome. Screenshots are in [`docs/code0/`](code0/).

> **Transparency:** I also used **Claude** (Anthropic) during this project (see the README's AI section). For these Code0 activities I ran Code0 myself in VS Code. Some of the cross-checks of Code0's output were done together with Claude, and those are marked *(with Claude)* below.

**Setup:** installed the extension, opened `D:\SDE Intern\onedesk`, and signed in to CodeZero. The chat first failed because its default AI provider is **GitHub Copilot**, which wasn't installed (screenshot below). I switched the provider to **OpenRouter (free tier)**. Free models are often busy, so Code0 switched models automatically during the session (Gemma 4 31B → Flint 1.1 → Nemotron 3.5 Super VL → Nemotron 3.5 Lightning). Answers were consistent across them, but it's a reason to keep checking everything.

<img src="code0/2-provider-error.png" width="700" alt="Code0 chat failing because the default provider, GitHub Copilot, was not installed">

---

## 1. Checking the commit history with Code0's Git Tree

- **Goal:** confirm my local repo and GitHub were in sync after merging two commits made on GitHub (the CI workflow and `.vscode/extensions.json`).
- **What Code0 showed:** the Git Tree view with all 5 commits, the `main` and `origin/main` branches at the same commit, and the two GitHub-side commits joining in through *"Merge branch 'origin/main'"*:

  <img src="code0/1-git-tree.png" width="700" alt="Code0 Git Tree view showing main and origin/main at the merge commit">

- **What I verified:** the hashes match GitHub's commit list (`8c462ab` merge, `6ef2f88`, `aabe923`, `b8da9eb`, `9a39a48`), and the Changes panel shows no uncommitted work.
- **Outcome:** confirmed the merge was clean before continuing.

## 2. Understanding the expense-splitting logic (application understanding)

- **Prompt:** *"Explain how server/src/modules/expenses/splits.js works. Why are amounts stored in paise, and how does simplifyDebts decide who pays whom?"*
- **What Code0 did:** read `splits.js`, `expenses.models.js` and `expenses.controller.js`. Its first shell command (`ls` with a Windows path) failed with exit code 1, and it recovered by reading the files directly. It then explained:
  - integer paise avoid floating-point drift, so balances sum to exactly zero;
  - `splitEqually` gives leftover paise to the first people (1000 / 3 → 334, 333, 333);
  - settlements reuse the same balance formula (`paidBy: A, shares: [{B, X}]`);
  - `simplifyDebts` greedily matches the largest creditor with the largest debtor, and needs at most n−1 payments;
  - how `summarise()` in the controller connects it all into the `settleUp` list.
- **What was verified** *(with Claude)*:
  - ✅ `simplifyDebts` is at lines 72–96 as stated, and the controller wiring is correct.
  - ✅ The 334/333/333 example and the n−1 bound match the property tests in `tests/unit/splits.test.js`.
  - ⚠️ **One overclaim:** Code0 called the result a *"minimal transfer list"*. Greedy matching guarantees *at most* n−1 payments, not the true minimum; finding the minimum is NP-hard. The code's own comment says "smallest *practical* list", and the README's Known limitations already states this.
- **Outcome:** a clear walkthrough of the money logic, and one inaccuracy caught.

## 3. Generating a unit test (testing)

- **Prompt:** *"Write one new Jest test for splitEqually in server/src/modules/expenses/splits.js that checks splitting 100 paise between 3 people gives 34, 33, 33."*
- **What Code0 did:**
  - read `package.json` and the existing test file, then proposed an 8-line edit inside the existing `describe('splitEqually')` block;
  - asked for approval before writing:

    <img src="code0/3-test-diff-approval.png" width="700" alt="Code0 showing the proposed test diff and asking for approval">

  - ran the tests. The first run failed (exit 255) because `node_modules` wasn't installed; it retried with a temporary copy of Jest and reported **21 passed**:

    <img src="code0/4-test-result.png" width="700" alt="Code0 terminal output: 21 tests passed">

- **What was verified:**
  - ✅ I read the diff before clicking **Allow**: the test sits in the right `describe` block, follows the file's style, and only adds lines.
  - ✅ Re-ran the unit tests *(with Claude, in a copy of the repo)*: **61/61 passed** at that point.
  - ✅ **Mutation check** *(with Claude)*: changed the expected `34` to `35`, and the test **failed** (1 failed, 20 passed). That proves it really checks the values. Then it was restored.
- **Outcome:** the test is kept in `server/tests/unit/splits.test.js` (*"gives a single leftover paise to the first people (100 over 3)"*).

## 4. Reviewing the error handler (debugging / code review)

- **Prompt:** *"Review server/src/core/errorHandler.js. Which error types could still slip through as a generic 500? Don't change any files, just list them."*
- **What Code0 did:** read the file and listed what reaches the catch-all `return new ApiError(500, …)` at line 63: runtime bugs, MongoDB connection and network errors, other Mongoose errors, other JWT errors, Multer and express-validator errors, `expose` errors with a 5xx status, and file-system errors.
- **Claim-by-claim check** *(with Claude)*:

  | Code0's claim | My finding |
  |---|---|
  | Runtime bugs (`TypeError`, …) become 500 | ✅ Correct, and intended: they're real server bugs |
  | MongoDB connection errors become a generic 500 | ✅ **Valid.** A temporary outage should be **503 (retry later)**, not "something went wrong" |
  | "Other JWT errors" can slip through | ✅ Right idea but vague. The concrete one is **`NotBeforeError`** (token used before its `nbf` time), which became 500 instead of 401 |
  | `ValidatorError` isn't caught | ❌ Misleading: Mongoose wraps `ValidatorError`s inside a `ValidationError`, which *is* handled |
  | express-validator errors could reach it | ❌ Wrong: `core/validate.js` converts them to a 400 before they get here |
  | Multer and file-system errors | ➖ Not applicable: this project uses neither |

- **Outcome:** fixed the two valid findings in `errorHandler.js` *(implemented with Claude)*:
  - `NotBeforeError` → **401**
  - `MongoServerSelectionError`, `MongoNetworkError`, `MongoNetworkTimeoutError` and `MongooseServerSelectionError` → **503** *"Database temporarily unavailable"*

  Two regression tests were added to `tests/unit/validation-and-models.test.js`. Unit tests: **63/63 passed**.

---

## What I learned about using Code0

- **Good at:** reading across several files to explain how they connect (activity 2), producing a test that matches the file's existing style (activity 3), and turning up review leads quickly (activity 4).
- **Needs checking:** it overstated an algorithm's guarantee ("minimal"), made two incorrect claims in the review, and its test runs failed at first because of the environment. Every output needed verifying against the code and tests.
- **Workflow that worked:** let it *propose* a change → read the diff → **Allow** only if correct → run the tests myself → break the test on purpose to confirm it actually tests something.
