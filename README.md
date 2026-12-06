# LearnLift

Writing feedback for middle schoolers that sounds like a good teacher, not a red pen.

A student pastes in a paragraph, picks their grade (6th through 8th), and gets back feedback pitched at their level: constructive, and encouraging enough that they'll actually try again. I built it because I teach, and the gap between "turn in an essay" and "get useful feedback on it" is usually about two weeks long.

**Live:** [learnlift.vercel.app](https://learnlift.vercel.app)

## How it works

```
Next.js form  ──POST /api/feedback──►  FastAPI  ──►  OpenAI chat completion
 (Vercel)       { text, grade_level }  (Render)       grade-aware coaching prompt
```

- **Frontend** (`frontend/`): Next.js 15 App Router, React 19, TypeScript, Tailwind CSS 4, Framer Motion for the feedback reveal. One page, one form: write, choose grade, get feedback.
- **Backend** (`backend/`): FastAPI with a single `POST /api/feedback` route. Request bodies are validated with Pydantic, the OpenAI key stays server-side, and CORS only allows the production frontend.

The prompt casts the model as a supportive writing coach for the student's specific grade, so the same paragraph gets different expectations from a 6th grader than from an 8th grader.

## Run it locally

**Backend**

```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
echo "OPENAI_API_KEY=sk-..." > .env
uvicorn app.main:app --reload
```

**Frontend**

```bash
cd frontend
npm install
npm run dev
```

Heads up: the form currently posts to the deployed Render URL and the backend's CORS only allows the Vercel domain. For a fully local loop, point `FeedbackForm.tsx` at `http://localhost:8000` and add `http://localhost:3000` to `allow_origins` in `backend/app/main.py`.

## Deploy

- **Frontend:** Vercel, auto-deploys from `frontend/`
- **Backend:** Render web service, start command `uvicorn app.main:app --host 0.0.0.0 --port 10000`, with `OPENAI_API_KEY` set as an environment variable

## What's next

- Move the API URL into `NEXT_PUBLIC_API_URL` so local and prod don't need code edits
- Enforce the 1,000-character limit server-side, not just in the counter
- Return structured feedback (strengths, one thing to fix, a next step) instead of free text
- Save drafts so a student can see their writing improve across revisions
- Rate limiting before it goes in front of a whole class

## Tech

Next.js 15 · React 19 · TypeScript · Tailwind CSS 4 · Framer Motion · FastAPI · Pydantic · OpenAI API · Vercel · Render

---

Built by [Jeff Graham](https://github.com/jeffgrahamcodes). I teach 9th grade CS in DC, and this started as a tool I wanted for my own students.
