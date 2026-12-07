# LearnLift v2 MVP: plan

How to build what `docs/spec.md` describes. Requirement IDs (W1, F2 and so on) and concern numbers are the spec's. Anything this plan adds that the spec doesn't ask for is marked **(added)**.

## Files that change

v1 is one page (`FeedbackForm.tsx`) that posts free text to one FastAPI route calling `gpt-4`. Nearly all of it is replaced.

### Repo root

| File | Change |
|---|---|
| `package.json` | New. npm workspaces `["frontend"]`; scripts `dev`, `test`, `lint`, `test:ai`; dev dependencies `concurrently`, `@playwright/test`, `@axe-core/playwright` |
| `package-lock.json` | New. The workspace lockfile, replacing `frontend/package-lock.json` |
| `.gitignore` | Remove the stray `git remote add` text. Ignore `backend/tests/samples/last-run.md`, `test-results/`, `playwright-report/` and the e2e build folder |
| `README.md` | Rewrite running and deploying around the root scripts. Short |
| `docs/STATUS.md` | One line at the end of each phase |

### Backend (`backend/`)

| File | Change |
|---|---|
| `pyproject.toml`, `uv.lock` | New. Python 3.12; `fastapi`, `uvicorn[standard]`, `pydantic-settings`, `openai`, `slowapi`; dev: `pytest`, `pytest-asyncio`, `httpx`, `ruff`. Ruff and pytest settings live here |
| `.python-version` | New, `3.12`, so uv and Render pick the same Python **(added)** |
| `.env.example` | New. `OPENAI_API_KEY`, `OPENAI_MODEL`, `ALLOWED_ORIGINS=http://localhost:3000`, `DAILY_REQUEST_LIMIT=1000` |
| `app/main.py` | Rewrite. App, CORS from settings (exposing `Retry-After`), body-size guard, error handlers that never echo input, the request log line, routers |
| `app/api/feedback.py` | Rewrite. Validate, limits, moderation, coach, outcome |
| `app/api/health.py` | New. `GET /api/health` |
| `app/config.py` | New. Settings; a plain startup error when one is missing |
| `app/schemas.py` | New. Request, outcome and feedback models; code-point counting and `\r\n` handling |
| `app/limits.py` | New. Key functions, the four limits, the 429 handler |
| `app/moderation.py` | New. Moderation call and category mapping |
| `app/coach.py` | New. The `responses.parse` call, reply checks, one retry, timeouts |
| `app/prompts/coach.md` | New. The coach's instructions and grade table |
| `app/stub.py` | New. The stand-in AI for `AI_STUB=true` |
| `tests/conftest.py`, `tests/test_*.py` | New. Listed under Proof |
| `tests/samples/*.json`, `tests/samples/run.py` | New. The sample set and the `test:ai` runner |
| `requirements.txt` | Removed |
| `app/models/feedback.py` | Removed (a duplicate of the route's model) |

### Frontend (`frontend/`)

| File | Change |
|---|---|
| `package.json` | Add `diff` and `@radix-ui/react-tabs`; dev: `vitest`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`. `lint` becomes `eslint .`; add `test` (`vitest run`) |
| `package-lock.json` | Removed (moves to the root) |
| `.gitignore` | Its `.env*` rule hides the two env files the spec commits; add `!.env.example` and `!.env.development` **(added)** |
| `.env.example`, `.env.development` | New |
| `eslint.config.mjs` | Ignore build folders so `eslint .` works without `next lint` |
| `next.config.ts` | Fail a production build when `NEXT_PUBLIC_API_URL` is missing. Take the build folder from an env var so the e2e build doesn't overwrite a running dev server's `.next` **(added)** |
| `vitest.config.ts`, `vitest.setup.ts` | New. jsdom, the React plugin, jest-dom matchers |
| `src/app/globals.css` | Rewrite. Brand tokens plus `rule`, `@theme`, dark values, focus ring, reduced motion |
| `src/app/layout.tsx` | Rewrite. Brand fonts (Geist removed), `lang="en"`, header, footer notes, `<WakeServer/>` |
| `src/app/page.tsx` | Rewrite. Home: first visit or your pieces |
| `src/app/pieces/[id]/page.tsx` | New. One piece, Rename, "piece not found" |
| `src/components/` | New: `WritingPanel`, `DraftTabs`, `DraftCard`, `FeedbackParts`, `DraftChanges`, `ConfirmDialog`, `OutcomeMessage`, `PieceList`, `WakeServer`. Removed: `FeedbackForm` |
| `src/lib/` | New: `storage.ts`, `api.ts`, `text.ts`, `copy.ts` |
| `src/**/*.test.ts(x)` | New, next to the code they test |
| `public/*.svg` | Removed (the five create-next-app files) |

Unchanged: `tsconfig.json`, `postcss.config.mjs`, `src/app/favicon.ico`.

### End to end (`e2e/`)

| File | Change |
|---|---|
| `playwright.config.ts` | New. Installed Chrome at 1366×768; starts the stub backend on port 8100 and a production build of the frontend on port 3100 |
| `fixtures.ts` | New. Fails a test on any console error; an axe helper using the WCAG 2.1 A and AA rules |
| `*.spec.ts` | New. Listed under Proof |

### Outside the repo

- Render: build and start commands and environment variables (Phase 9), and a throwaway service for the address check (Phase 5).
- Vercel: `NEXT_PUBLIC_API_URL`, and a check that it installs from the root lockfile.
- OpenAI: a monthly budget, and the zero data retention request.

## Order of work

This follows the spec's build order with four changes **(added)**:

- Work outside the code that decides whether the MVP is done starts first. It doesn't need code and may take the longest.
- The sample set runs as soon as the coach exists (Phase 4), not near the end. The prompt, the reply checks and the moderation mapping are the least certain parts (concerns 3, 4, 9 and 10). If the real model often fails the quote checks, the backend should change before the frontend is built on it.
- Which `X-Forwarded-For` entry to trust is checked on a throwaway Render service before the limits are written (Phase 5), not after the real deploy.
- Playwright is set up with the frontend foundation, and each frontend phase adds its own end-to-end tests, so accessibility problems show up while each screen is built.

Every phase ends with `npm test` and `npm run lint` passing, a commit on `mvp` and a line in `docs/STATUS.md`. Phases 6 to 8 need only the stand-in AI, so they could start after Phase 2 if you want frontend work sooner.

Before Phase 2, confirm the calls in concern 11 and settle the spec gaps under Risks. They shape the API and the browser data.

### Phase 0: Outside work (you; runs alongside everything else)

1. Ask OpenAI about zero data retention for the API project (concern 1).
2. Decide whether and how a teacher hears about writing that suggests self-harm or abuse (concern 2).
3. Set a low monthly budget in the OpenAI dashboard before any real-model run (concern 6).

Done when: both questions are with the right people and the budget is set. They close in Phase 9.

### Phase 1: Tooling and cleanup

1. Root `package.json` with the workspace, the four scripts and `concurrently`.
2. Backend on uv: `pyproject.toml`, `uv.lock`, `.python-version`, Ruff and pytest. Remove `requirements.txt` and `app/models/feedback.py`.
3. Frontend: the env files and their gitignore exceptions, the ESLint CLI, the `next.config.ts` build check, Vitest and a minimal Playwright config.
4. Remove the v1 leftovers: the hard-coded Render URL, the Geist fonts, the unused SVGs and the stray `.gitignore` text.
5. One smoke test per runner. Vitest and Playwright fail, and pytest exits non-zero, when they find no tests **(added)**.

Done when: from a fresh clone, `npm install` then `npm run dev` starts both servers, and `npm test` and `npm run lint` pass. With your OK to push `mvp`, a Vercel preview build shows the root lockfile works there (risk 9).

### Phase 2: API contract

1. `config.py`, `schemas.py`, and the body-size guard and error handlers in `main.py`, so every bad request gets the right code and no error echoes the input (W6, D2).
2. `health.py` and CORS (E1, O3).
3. The log line: method, path, status, outcome, timing and token counts, nothing else. OpenAI SDK debug logging stays off (D2).
4. `stub.py`, and `feedback.py` wired to it, so the whole API contract exists before the real AI does.

Done when: the validation, health and CORS, config, stub and privacy tests pass.

### Phase 3: Safety and coach

1. `moderation.py`: the text and previous fix checked together, the category table, self-harm first, and any failure ending in `coach_unavailable` (S1 to S4, S7).
2. `prompts/coach.md` and `coach.py`: `responses.parse` with `store=False` and the model from settings, the writing and previous fix inside their tags, `CoachReply`, the reply checks with one retry, the 20-second client timeout and the 45-second cap (F1 to F7, S5).
3. Each `kind` mapped to its outcome in `feedback.py`.

Done when: the safety and coach tests pass.

### Phase 4: Sample set, first pass

1. Write the sample JSON files from the spec's list, about 25 in all, every one made up.
2. `run.py`: prints the outcome, the three parts, the quote and rewrite checks, the fix status, tokens, time and retries **(added)**. Writes `last-run.md`. Exits non-zero on a wrong shape or a failed check.
3. Run `npm run test:ai` with one or two candidate models and read the results.
4. Tune `coach.md`, the reply checks or a moderation category's threshold wherever a sample shows a problem.

Done when: every sample comes back in the right shape, none ends in `coach_unavailable`, retries are rare, the hard-subject samples get feedback, and a candidate model is in `backend/.env.example`. Your sign-off waits for Phase 9, in case the prompt changes again.

### Phase 5: Rate limits

1. Find out which `X-Forwarded-For` entry Render adds. Deploy the backend to a second, throwaway free Render service (not the live one), send a request with a made-up `X-Forwarded-For: 203.0.113.7`, and read the temporary log line from the spec's deploy step 2. Then delete the service. This needs `mvp` pushed and your OK.
2. `limits.py`: the browser and network key functions, with the network read from the right at the position found in step 1. The four limits are ordered narrowest first and the global ceiling last (risk 4). A 429 handler picks `slow_down` or `daily_limit` and sends `Retry-After` (E5).
3. A test-only setting that lifts the per-network minute limit for the e2e backend (risk 7) **(added)**.

Done when: the limits tests pass, including the spoofed-header test at the position found in step 1.

### Phase 6: Frontend foundation

1. `globals.css` tokens and `@theme`, the three fonts through `next/font/google`, and the header and footer with the AI and storage notes (A1, A6, A7, S8).
2. `text.ts`, `copy.ts` and `storage.ts`: the hook, the named writes, the schema version, the backup on bad data, the in-memory fallback, `storage` events and the browser ID (D1, D3 to D5).
3. `api.ts` with `getFeedback()` and `wake()`, and `WakeServer` (E1, E3).
4. Playwright fixtures: console errors and axe, in light and dark mode.

Done when: the text, storage and API unit tests pass, and an e2e smoke test opens home with no console errors and no axe violations in either mode.

### Phase 7: Write and get feedback

1. `WritingPanel`: the box, counter and announcements, names hint, grade, Get feedback with its reasons, the waiting states and the double-press guard (W1 to W5, E2, E4).
2. `FeedbackParts` and `OutcomeMessage`, with the motion and the 988 links.
3. Home on first visit (saved on the first keystroke, `replaceState` to `/pieces/<id>`), the piece page for a piece with no drafts, and "piece not found".
4. When feedback arrives: add the draft, close the box, announce it and move focus.

Done when: the `write`, `outcomes` and `errors` e2e specs pass with axe.

### Phase 8: Revise and progress

1. `DraftTabs` on Radix: newest first, wrapping upward, with the Writing now tab (P1, P3, P6).
2. `DraftCard` and `DraftChanges`, with the gap between a removal and the addition after it (P4).
3. The last draft's fix and next step above the box (P5).
4. `PieceList` on home, Rename, `ConfirmDialog` for both deletes, and the focus rules after each delete (PC1 to PC4, A4, A5).

Done when: every e2e spec passes.

### Phase 9: Sign-off, deploy and walk-through

1. A final `npm run test:ai` with the chosen model. You read every sample and sign off (Q3). The date and model name go in `docs/STATUS.md`.
2. Render: build and start commands and environment variables. Repeat the address check on the live service.
3. Vercel: set `NEXT_PUBLIC_API_URL`, then deploy. Backend first, then frontend (concern 12).
4. The spec's manual walk-through (Q4), including concern 13.
5. `README.md`.

Done when: the walk-through passes with a clean console, and concerns 1 and 2 are settled. If they aren't, the build is finished but LearnLift isn't ready to hand to a class, and `docs/STATUS.md` says which is still open.

## Risks

### From the spec

| Concern | Where this plan handles it |
|---|---|
| 1. Zero data retention for under-13s | Asked in Phase 0; gates done in Phase 9 |
| 2. Escalation for self-harm and abuse | Decided in Phase 0; gates done in Phase 9 |
| 3. Moderation turning away school writing | Hard-subject samples in Phase 4; a threshold per category if needed |
| 4. Outcomes the model decides | A sample for each in Phase 4; stub markers in e2e |
| 5. Spoofed `X-Forwarded-For` | Throwaway service in Phase 5, again on deploy; pytest spoof test |
| 6. Daily ceiling resets and can be used up | Accepted; budget in Phase 0; per-network daily cap in Phase 5 |
| 7. CORS doesn't stop scripts | Accepted; the limits protect the bill |
| 8. Shared computers | Storage note in the footer, Phase 6 |
| 9. Rewrites without quotation marks | Your read in Phases 4 and 9 |
| 10. Model choice | Candidates in Phase 4, final in Phase 9 |
| 11. Calls to confirm | Before Phase 2 |
| 12. Manual deploy steps | Phase 9 order |
| 13. Get feedback below the fold | Phase 9 walk-through |

### Gaps in the spec to settle before Phase 2 (added)

1. **Draft numbers can be reused.** P2 says numbers are never reused, but "the highest existing number plus one" gives 3 again after Draft 3 is deleted. Recommendation: keep P2 and store the next number on the piece (`nextDraftNumber`). Nothing has shipped, so the schema stays at version 1.
2. **Deleting a piece's only draft.** A piece with no drafts always has its box open, but the spec doesn't say what's in it. Recommendation: open it empty. PC4 then drops the piece from home once the student leaves, which matches what they asked for.
3. **Example words in quotation marks look like rewrites.** The spec's grade table puts transitions in quotation marks ("first", "however"). If `coach.md` does the same, the model will copy the habit, the rewrite check will fail the reply, and the retry costs time and money or ends in an error. Recommendation: `coach.md` names example words without quotation marks and tells the model to do the same. Phase 4 measures how often it slips.

### Found while planning (added)

4. **Stacked slowapi limits count rejected requests.** slowapi counts a request against each limit in turn and stops at the first one that's over. If the global ceiling came first, a script being slowed down would still use up the day's ceiling for everyone. Order the limits narrowest first and global last. The 429 handler also has to know which limit tripped to choose `slow_down` or `daily_limit`.
5. **Apostrophes look like single quotes.** A simple pattern reads `don't ... it's` as quoted text and fails good feedback as a rewrite. Count only straight and curly double quotes, and curly single quotes that don't sit between letters.
6. **Strict quote matching against a real model.** Models trim quotes, add "…" or fix a typo inside them. Each miss costs a retry, and two in a row show the student an error. Phase 4 counts retries per sample. If they're common, loosen the match (for example, treat "…" as a split) before the frontend depends on it.
7. **The e2e suite can trip its own limit.** Every e2e request comes from 127.0.0.1, and 60 a minute is within reach once tests run in parallel. The e2e backend lifts that one limit through a test-only setting, and pytest covers the real limits.
8. **Env files that never reach the repo.** `frontend/.gitignore` has `.env*`, which matches `.env.example` and `.env.development`. Without exceptions, `npm run dev` on a fresh clone has no API URL.
9. **Vercel and the root lockfile.** Moving the lockfile to the root changes how Vercel installs a project whose root directory is `frontend/`. Check it on a preview build in Phase 1, not on deploy day.
10. **The e2e build can break a running dev server.** `next build` writes `.next`, which `next dev` is using. The e2e build gets its own folder.
11. **Store snapshots must keep their identity.** `useSyncExternalStore` re-renders forever if `getSnapshot` returns a new object on each call. Parse `localStorage` once, and replace the cached store only on a write or a `storage` event.
12. **Timeouts add up past the 45-second cap.** Moderation and the coach each allow 20 seconds plus an SDK retry, and the coach can retry after a failed check. On a slow day the cap ends the request and the student sees `coach_unavailable`. That's intended, but Phase 4 records real times so the numbers can be tuned.
13. **jsdom doesn't fully support `<dialog>`.** Dialog focus (starts on Keep it, Esc closes, focus returns) is proven in the e2e tests, not in Vitest.
14. **A request with no `Content-Length` skips the size guard.** Browsers always send one, so the API rejects a POST without it.

## Proof

`npm test` runs Vitest, then pytest, then Playwright, stops at the first failure and never calls the real AI. Each test lists the requirements it proves. Tests beyond the spec's list are marked **(added)**.

### Backend unit tests (pytest)

`tests/conftest.py` builds the app with test settings and replaces `AsyncOpenAI` with a fake that records each call and returns scripted moderation results, replies, errors or delays. It also captures logs, stdout and stderr.

**`test_validation.py`** (W1, W6, D2)
- 1,000 code points are accepted; 1,001 gets `too_long`.
- An emoji counts as one; `\r\n` counts as one.
- Empty and whitespace-only text gets `empty`.
- Grades 5, 9 and "7th", and a missing grade, get `invalid`.
- A 600-character previous fix is accepted (the longest One thing to fix the reply checks allow); 601 gets `too_long`; an empty string is rejected.
- A missing or malformed `X-Client-Id`, and bad JSON, get `invalid`.
- A body over 16 KB gets 413 `too_long`; a POST with no `Content-Length` is rejected **(added)**.
- No error body contains the input.
- A request that fails validation counts toward no limit **(added)**.

**`test_safety.py`** (S1 to S4, S7)
- Moderation gets both the text and the previous fix.
- Each self-harm category gives `self_harm`; each of the eight blocking categories gives `flagged`.
- Self-harm wins when other categories are flagged too.
- `violence` and `violence/graphic` alone give feedback.
- A moderation error or timeout gives 502 `coach_unavailable`, and the coach is never called.

**`test_coach.py`** (F1 to F6, S5)
- A valid reply gives `feedback` with all three parts.
- The call passes `OPENAI_MODEL` and `store=False`, the grade is in the instructions, the writing is inside `<writing>`, and `<previous_fix>` appears only when a fix was sent.
- Each failing check retries once and then succeeds: zero or three strengths, a quote not in the text, a quote over 20 words, an empty part, a part over 600 characters, a quoted rewrite in One thing to fix or A next step, and `previous_fix` of `"none"` when a fix was sent, or the reverse.
- Each failing check on both tries gives 502.
- Quote matching ignores case, spacing and quotation-mark style.
- Apostrophes aren't read as quotation marks **(added)**.
- Example words follow the rule chosen for gap 3 **(added)**.
- `not_writing`, `write_for_me` and `concern` map to their outcomes.
- A coach slower than the overall cap gives 502, with the cap shortened for the test **(added)**.

**`test_limits.py`** (E5; concerns 5 and 6)
- Thirty browser IDs from one address all get feedback.
- One browser's 7th request in a minute gets 429 `slow_down` with `Retry-After`, and so does its 41st in an hour, with the clock moved between minutes.
- The 61st request in a minute from one address, across browser IDs, gets `slow_down`.
- The per-network daily cap and the global ceiling each give `daily_limit`, run with a small `DAILY_REQUEST_LIMIT`.
- The global ceiling turns away a new browser on a new network.
- A request turned away with `slow_down` doesn't use up the global ceiling **(added)**.
- A made-up leftmost `X-Forwarded-For` entry doesn't change the network key; with no header, the key is the socket address.
- `GET /api/health` is never limited **(added)**.

**`test_privacy.py`** (D2, S6)
- A marker string, sent as the writing and as the previous fix through every path (feedback, each outcome, each error code, a validation error and an exception inside the coach), never appears in logs, stdout, stderr or any error body.
- The OpenAI SDK's logger isn't at debug level.

**`test_health_cors.py`** (E1, O3)
- `GET /api/health` returns 200 `{"status": "ok"}` without calling OpenAI.
- An allowed origin gets CORS headers, with `Retry-After` exposed and `X-Client-Id` allowed in preflight. Any other origin gets none.

**`test_config.py`** (O2) **(added)**
- A missing `OPENAI_MODEL`, or a missing key without `AI_STUB=true`, stops startup with a plain message.
- `ALLOWED_ORIGINS` splits on commas.

**`test_stub.py`** **(added)**
- Each `[stub:...]` marker gives its outcome. Other writing gets valid feedback quoting its first four words, and `partly` when a previous fix is sent.

### Frontend unit tests (Vitest and React Testing Library)

**`lib/text.test.ts`** (W1)
- `countChars` and `normalize` on the same cases as the backend: emoji, `\r\n`, 1,000 and 1,001.

**`lib/storage.test.ts`** (D1, D3 to D5, W3, W5, P2, PC1, PC2, PC4)
- Each named write changes the store and saves it.
- Numbering: 1, 2, 3, and after Draft 3 is deleted the next is 4 (gap 1).
- The previous fix and the changes view use the latest remaining earlier draft.
- Derived title: the first six words, at most 40 characters, then "…"; "New piece" before Draft 1; the student's own title wins.
- Pieces sort by last worked on; a piece with no drafts and an empty box isn't listed.
- No grade on first use, then the last grade picked.
- The browser ID is a UUID v4, made once.
- Unreadable data and an unknown version move to `learnlift:backup:<timestamp>` and the store starts empty. Migrations run in order.
- A write that throws sets the storage notice, and the store keeps working in memory.
- A `storage` event reloads the store.
- Reading twice with no change returns the same object (risk 11) **(added)**.

**`lib/api.test.ts`** (W6, E3, E5, D5)
- Sends the text, grade, previous fix and `X-Client-Id` to `NEXT_PUBLIC_API_URL`.
- Maps every outcome, status and error code in the spec's API table.
- A network failure and the 100-second timeout give `coach_unavailable`; anything unexpected gives `invalid`.
- `wake()` calls `/api/health` and never throws.

**`components/WritingPanel.test.tsx`** (W2 to W5, E2, E4, P5, A5)
- The counter reads "742 characters left", "1 character left" and "12 characters over the limit".
- The polite message announces 100 left, 0 left and going over, and nothing on other keystrokes.
- Pasted text over the limit isn't cut off.
- Get feedback is `aria-disabled` with the right hint for empty, no grade and too long, and stays focusable.
- While waiting: "Getting feedback…", a read-only box, no second request, the status line, and the getting-ready line after 5 seconds.
- An error keeps the text, shows the message, moves focus to it, and the next press works.
- From Draft 2 on, the last draft's fix and next step sit above the box.

**`components/FeedbackParts.test.tsx`** (F1, A7)
- Three labeled parts in order, with the student's quotes. With reduced motion, they appear at once.

**`components/DraftChanges.test.tsx`** (P4)
- `<ins>` and `<del>` with "added:" and "removed:" text; whitespace-only changes ignored; line breaks kept; an addition right after a removal gets the gap; the key sentence above.

**`components/DraftTabs.test.tsx`** (P1, P3, P6, A5)
- Tabs are newest first, in a tablist labeled "Drafts".
- On load, the writing tab is selected when the box is open, and the newest draft's otherwise.
- After feedback, the writing tab becomes the new draft's tab, stays selected and gets focus, and "Feedback on Draft N is ready." is announced.
- Start Draft N appears only on the newest draft's tab with the box closed. It adds the Writing now tab first, selects it and focuses the box.
- After a draft is deleted, the next older draft's tab is selected and focused, or the one before it if the oldest went. With none left, focus goes to the H1.

**`components/OutcomeMessage.test.tsx`** (S2, S3, S5, F5, F6, E4, E5)
- Each outcome and error shows its text from `copy.ts`.
- The self-harm message links `tel:988` and `sms:988`. It and `concern` have no alert styling.

**`components/PieceList.test.tsx`** (PC1, PC3)
- Rows are in order, each with "You're writing Draft 3", "Feedback on Draft 4" or "Not sent yet" and a date like "Dec 6". Delete piece opens the dialog naming the title and the number of drafts.

### End-to-end tests (Playwright)

Installed Google Chrome at 1366×768, with `AI_STUB=true`, all started by the config. Every test fails on a browser console error, and every screen and state a test reaches gets an axe check. `npm test` needs Chrome installed. Tests 1 to 11 are the spec's.

| Spec file | Test | Proves |
|---|---|---|
| `write.spec.ts` | 1. First visit: a health request on open; the intro, AI note and storage note; the first keystroke saves the piece, the address becomes `/pieces/<id>` and the box keeps focus; feedback in three labeled parts | W1 to W5, F1, E1, S8 |
| | 5. The counter goes over and Get feedback won't send; empty text won't send; a direct API request with 1,001 characters gets `too_long` | W2, W4, W6 |
| | 8. Pressing Get feedback twice quickly sends one request | E2 |
| | 9. A response delayed 6 seconds shows the getting-ready message, with the box read-only | E2 |
| `revise.spec.ts` | 2. Start Draft 2 adds a Writing now tab with the text in the box and the last fix and next step above it; the request carries Draft 1's fix and not its text **(added)**; Draft 2's feedback arrives in that tab; the tabs read Draft 2 then Draft 1; Draft 2 shows its changes with screen-reader text; Draft 1 keeps its own feedback | P1 to P5, F4 |
| `persistence.spec.ts` | 3. Unsent text, drafts and feedback survive a reload and a new browser context with the same storage, and open on the right tab | W5, P6, D1 |
| | Corrupt saved data: the app starts empty and the backup key exists **(added)** | D3 |
| | A `localStorage` that throws: the storage notice shows and the loop still works **(added)** | D4 |
| `pieces.spec.ts` | 4. Deleting a draft and a piece: Keep it leaves it, confirming removes it, and focus lands where the spec says | PC3, A5 |
| | Rename: Enter saves and Esc cancels **(added)** | PC2 |
| | Home lists pieces most recent first and hides an empty one; an unknown ID shows "piece not found" **(added)** | PC1, PC4 |
| `outcomes.spec.ts` | 6. Each stub outcome shows its message, the 988 links are there, the text stays in the box, and no draft is added | S2 to S6, F5, F6 |
| `errors.spec.ts` | 7. A 502, a 429 `slow_down`, a 429 `daily_limit` and an aborted request each show the right message and keep the text, and the next try works | E3 to E5 |
| `keyboard.spec.ts` | 10. Write, get feedback, revise, move between tabs with the arrow keys, Home and End, and delete through the dialog, with the keyboard only and focus always visible | A4 |
| `narrow.spec.ts` | 11. At 320px wide (A2's floor; the spec's list says 375): the loop works, the tabs wrap with the newest row against the panel, and nothing scrolls sideways. Repeated at 683px, which is 1366 at 200% zoom **(added)** | A2 |
| `theme.spec.ts` | Dark mode: axe passes on home, the writing panel, a draft with changes, a message and a dialog **(added)** | A3, A6 |
| | Reduced motion: the feedback parts appear at once and the status text replaces the dots **(added)** | A7 |

### Beyond the automated tests

- `npm run test:ai` (Q2): checks the shape and the quote and rewrite rules on every sample and exits non-zero on a failure. An outcome that differs from the expected one prints as a warning.
- Your sign-off on the samples (Q3).
- The address check on Render (concern 5).
- The spec's manual walk-through (Q4).

The spec's "Success criteria, traced" table still holds. The tests above are what fill its "Checked by" column.
