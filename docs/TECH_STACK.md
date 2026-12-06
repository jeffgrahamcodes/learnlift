# Tech stack

This project will use the following high level technical stack:

- Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using Next.js 15 (App Router, kept on the latest 15.x patch), React 19, Tailwind CSS 4 and Framer Motion, in `frontend/`
- Python 3.12 for the backend using uv, with FastAPI and Pydantic, in `backend/`, with `pyproject.toml` and `uv.lock` in `backend/` (replacing `requirements.txt`)
- The OpenAI Python SDK for feedback, using structured outputs with a Pydantic model so every response has all three parts. The model name comes from configuration, not code.
- OpenAI's moderation endpoint (`omni-moderation-latest`, free), through the same SDK, run on every draft before feedback is requested
- jsdiff (the `diff` npm package) for the word-level changes between drafts. Changes render as `<ins>` and `<del>` with a visible marker and screen-reader text, not color alone.
- Radix UI Tabs (`@radix-ui/react-tabs`) for a piece's draft tabs. It's unstyled, so it takes the brand's look through Tailwind, and it handles the keyboard and screen-reader behavior of the WAI-ARIA tabs pattern. It supports React 19.

The frontend gets feedback from the backend's JSON API (`POST /api/feedback`). The request carries the text, the grade and, for Draft 2 and later, the previous draft's one thing to fix. That fix comes from the browser, so the server validates and length-limits it like the text. The response says which outcome it is: feedback in three parts, flagged writing or writing that suggests self-harm, so the frontend shows the right message. The page calls `GET /api/health` as soon as it opens, to wake the backend.

Moderation sends the self-harm categories to the self-harm outcome and the sexual, hate, harassment and illicit categories to the flagged outcome. The violence categories alone don't block, so a history paragraph about a war still gets feedback.

There is no server database: pieces, drafts, feedback and each piece's unsent text live in the browser's `localStorage`, behind one small typed module with a schema version so it can move to a server later. The backend keeps nothing and never logs student writing.

Rate limiting uses slowapi, in memory, since the backend runs as one Render instance. Limits are per browser, using an anonymous random ID the frontend keeps in `localStorage` and sends with each request, with a looser ceiling per network address so a class on one school network isn't locked out. Uvicorn trusts Render's forwarded headers, so the address is the student's network, not Render's proxy. A global ceiling of `DAILY_REQUEST_LIMIT` requests a day, using one shared slowapi key, bounds the total. The counters reset when the free instance restarts or sleeps, which takes 15 idle minutes, so someone sending requests nonstop can't reset them. A monthly budget limit in the OpenAI dashboard is the last backstop.

Prefer popular, well-supported libraries to custom code. Don't hand-roll what a mature library does well.

Configuration comes from environment variables, with a committed `.env.example` in each of `frontend/` and `backend/`:

- Frontend: `NEXT_PUBLIC_API_URL`
- Backend: `OPENAI_API_KEY`, `OPENAI_MODEL`, `ALLOWED_ORIGINS` (CORS), `DAILY_REQUEST_LIMIT`

It's deployed: the frontend on Vercel from `frontend/`, the backend as a Render web service on the free plan from `backend/` (built with `uv sync --frozen`, started with `uv run uvicorn app.main:app --host 0.0.0.0 --port $PORT --forwarded-allow-ips '*'`). Later, accounts and a teacher view will need sign-in and a server database. That choice waits for that intent.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together, with the frontend pointed at the local backend
- `npm test` runs all the tests and fails if any test fails
- `npm run lint` runs ESLint on the frontend and Ruff on the backend
- `npm run test:ai` runs the sample set in `backend/tests/samples/` through the real moderation check and model. The set has about ten made-up paragraphs across grades 6 through 8, from weak to strong, plus a hard-subject paragraph and a "write it for me" request. It checks each result's shape and that nothing is rewritten, and prints the feedback for a human to read. It needs an API key and costs money, so it isn't part of `npm test`.

`README.md` says how to run and deploy the app, kept short. `docs/STATUS.md` tracks what's done.

Testing will cover:

- Unit tests for the frontend, using Vitest and React Testing Library
- Unit tests for the backend, using pytest, with the OpenAI client (feedback and moderation) replaced by a stand-in
- End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome at a Chromebook-sized window. They start the app themselves, with the backend using a stand-in for the AI, so `npm test` needs nothing else running. Each screen is checked against WCAG 2.1 AA with `@axe-core/playwright`.

The tests never call the real AI, so running them is free and gives the same result every time.
