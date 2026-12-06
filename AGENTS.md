# LearnLift

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

## Testing

Run `npm test` from the repo root before calling a piece of work done. It runs the frontend unit tests (Vitest), the backend tests (pytest) and the end-to-end tests (Playwright, which builds and starts the app itself with the stand-in AI), and exits non-zero if any test fails or a `.only` is left in. It needs uv and Google Chrome installed, and nothing else running.

Update `docs/STATUS.md` when you finish a piece of work
