# Development log: bugs found, fixes, and design decisions

Real issues found while building and testing OneDesk. Most now have a test that fails if the bug comes back.

## Bugs found and fixed

| # | Bug | How it was found | Fix | Guarded by |
|---|-----|------------------|-----|------------|
| 1 | **Undated tasks counted as overdue.** In a MongoDB *aggregation*, a missing `dueDate` compares as less than any date, so `$lt: ['$dueDate', today]` was true for tasks with no due date. (Normal `find()` queries don't behave this way, which made it easy to miss.) | Code review of the subject-progress aggregation | Check `{ $type: '$dueDate' } == 'date'` before comparing | `study.test.js` › *lists subjects with progress…* (an undated task must not count) |
| 2 | **Wrong duplicate-key message.** The shared error handler said "An account with this … already exists" even for a duplicate *subject*, and for compound indexes like `{ user, name }` it named the field `user`. | Writing the study module | Generic "This name is already in use", skip `user`, map internal fields (`nameKey` → `name`), and return a field error so the form highlights the input | `validation-and-models.test.js` › *names the meaningful field…* |
| 3 | **Portfolio sort ignored "featured" for some items.** `Number(undefined)` is `NaN`, and `NaN \|\| next` silently falls through, so items without the flag skipped the rule. | Unit test failed on first run | Coerce with `Number(Boolean(x))` | `validation-and-models.test.js` › *sorts portfolio items…* |
| 4 | **Case-insensitive unique index wasn't portable.** The first version used a collation index, which some MongoDB-compatible servers don't support. Integration tests failed when run against one. | Running the integration suite | Store a lowercased `nameKey` and index `{ user, nameKey }`. Works on every MongoDB-compatible server. | All 32 integration tests |
| 5 | **Empty expense date became `null`.** Sending `date: ""` stored `null`, and Mongoose defaults only apply to `undefined`, so the expense had no date. | Code review | Drop empty `date` before create so the default (today) applies | Manual + integration flows |
| 6 | **Group "recently used" order never changed.** `markModified('updatedAt')` doesn't reliably bump timestamps. | Code review | Explicit `updateOne({ $set: { updatedAt } }, { timestamps: false })` | Manual |
| 7 | **Modal stole focus on every keystroke** (carried over from my first prototype). The effect depended on an inline `onClose`, so it re-ran on every parent render. | Writing component tests | Keep `onClose` in a ref; run the mount effect once | `forms.test.jsx` › *keeps focus where the user is typing…* (verified to fail on the old code) |
| 8 | **Oversized bodies returned 500 instead of 413.** | Unit test | Map body-parser's `entity.too.large` and other exposed 4xx errors | `validation-and-models.test.js` › *returns 413…* |
| 9 | **Optional fields couldn't be cleared.** `optional({ values: 'falsy' })` drops `""` from `matchedData()`, so clearing a URL was silently ignored. | Reading the express-validator source | Treat only `undefined` as "not provided" (`core/rules.js`) | `validation-and-models.test.js` › *requires a valid type…* (sends `repoUrl: ''`) |
| 10 | **"Balances" card heading rendered larger than its siblings** (CSS specificity: `.card__head h2` beat `.card__title`). | Screenshot review | More specific selector | Visual check |
| 11 | **Database outages and `NotBeforeError` returned a vague 500.** An unreachable MongoDB isn't a bug, so the client should be told to retry (503). A JWT used before its `nbf` time should be a 401. | **Code0 code review** of `errorHandler.js` (see `docs/CODE0_LOG.md`, activity 4) | Map MongoDB connectivity errors to 503 and `NotBeforeError` to 401 | `validation-and-models.test.js` › *maps not-yet-valid JWT / database down* |

**A test bug, not an app bug:** one integration test expected removing a member to succeed, but the API returned 409. The member had been added *before* an equal-split expense, so they were part of it, and refusing removal was correct. I fixed the test by limiting that expense's participants. This is why a failing test gets investigated before the code is "fixed".

## Design decisions

- **Money is stored as integer paise.** `0.1 + 0.2 !== 0.3` in floating point; integers make every balance sum to exactly zero (property-tested over hundreds of random groups). Rupee ↔ paise conversion in the UI uses string parsing (`utils/money.js`) so the conversion never touches floats.
- **Equal splits give leftover paise to the first people** (₹10 / 3 → 3.34, 3.33, 3.33). The client preview uses the same rule as the server, so what you see is what's saved.
- **Settle-up uses a greedy algorithm** that matches the largest creditor with the largest debtor. It needs at most *n − 1* payments for *n* people (tested). Finding the true minimum is NP-hard, and greedy is the standard practical choice (Splitwise-style).
- **Feature modules.** Each feature (`auth`, `portfolio`, `expenses`, `study`, `snippets`, `dashboard`) owns its models, validators, controller and routes. Shared pieces live in `core/`. The dashboard only *combines* summaries each module exposes (`studyOverview`, `moneyOverview`).
- **The public portfolio API is opt-in and whitelisted.** It returns 404 until the user turns "public" on, strips internal fields, never includes the phone number or hidden items, and is the only route with open CORS (mounted before the restricted CORS middleware).
- **Ownership checks return 404, not 403**, so ids belonging to other users can't be probed.
- **`matchedData()` is the write whitelist.** Clients can't set `user`, `kind: 'settlement'`, `priorityRank`, etc.
- **Updates use `doc.save()`**, so schema hooks (completedAt, priority rank, date rules, nameKey) always run.
- **Expense shares are recomputed on the server** from the split type, never trusted from the client, and every person must belong to the group.
- **Client data loading (`useAsync`) ignores stale responses**, so fast filter changes can't flash old results. Task ticks are optimistic with rollback on failure.
- **One `useForm` hook powers every form:** client validation, mapping server field errors back onto inputs, and focusing the first invalid field.
