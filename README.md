# LearnLift

A writing coach for students in grades 6 through 8 that gives feedback like a good teacher, not a red pen. A student writes a paragraph, picks a grade and gets back what's working, one thing to fix and a next step. Then they revise, get feedback on the next draft and see what changed.

**Live:** [learnlift.vercel.app](https://learnlift.vercel.app)

```
Next.js (Vercel)  --POST /api/feedback-->  FastAPI (Render)  -->  OpenAI moderation, then the coach
pieces and drafts live in the browser       keeps nothing; rate-limited
```

## Run it locally

You need Node 24 or later, [uv](https://docs.astral.sh/uv/) and, for the end-to-end tests, Google Chrome.

```bash
npm install
cp backend/.env.example backend/.env   # then fill in OPENAI_API_KEY and OPENAI_MODEL
npm run dev                            # http://localhost:3000, API on :8000
```

To work on the UI without OpenAI, set `AI_STUB=true` and any `OPENAI_MODEL` in `backend/.env`. Writing that contains `[stub:flagged]`, `[stub:self_harm]`, `[stub:concern]`, `[stub:not_writing]`, `[stub:write_for_me]` or `[stub:fail]` gets that result.

The frontend reads the API address from `NEXT_PUBLIC_API_URL`. `npm run dev` uses `http://localhost:8000` from `frontend/.env.development`. To point it at the deployed API, put the address in a `frontend/.env.local`.

| Command | What it does |
|---|---|
| `npm run dev` | API and frontend together |
| `npm test` | Vitest, then pytest, then Playwright (with the stand-in AI and axe checks). Never calls OpenAI |
| `npm run lint` | ESLint on the frontend, Ruff on the backend |
| `npm run test:ai` | The sample set in `backend/tests/samples/` through the real moderation check and model. Costs money; writes `last-run.md` to read |

## Deploy

Deploy the backend first, then the frontend.

1. **Render** (root directory `backend`). Build: `uv sync --frozen`. Start: `uv run uvicorn app.main:app --host 0.0.0.0 --port $PORT --forwarded-allow-ips '*'`. Set `OPENAI_API_KEY`, `OPENAI_MODEL`, `ALLOWED_ORIGINS=https://learnlift.vercel.app` and `DAILY_REQUEST_LIMIT`.
2. **Check the client address.** Set `ADDRESS_CHECK_LOG=true`, send one request with a made-up `X-Forwarded-For: 203.0.113.7` and read the `address_check` log line. The chosen address should be your network's, not `203.0.113.7`. If it isn't, change `FORWARDED_FOR_POSITION` in `backend/app/limits.py`. Then remove the setting.
3. **Vercel** (root directory `frontend`). Set `NEXT_PUBLIC_API_URL` to the Render address, then deploy. A build without it fails on purpose.
4. **OpenAI.** Keep a monthly budget limit set in the dashboard.

## Docs

`docs/intent.md` (what and why), `docs/spec.md` (requirements and design), `docs/plan.md` (build plan), `docs/STATUS.md` (what's done).

---

Built by [Jeff Graham](https://github.com/jeffgrahamcodes). I teach 9th grade CS in DC, and this started as a tool I wanted for my own students.
