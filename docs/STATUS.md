# Status

## Done

- 2026-12-06: Wrote `docs/intent.md` for LearnLift v2 (structured feedback, revisions saved in the browser, server-side limit, rate limiting, local/prod config). No implementation yet.
- 2026-12-06: Narrowed the intent to grades 6 through 8. Wrote `docs/TECH_STACK.md` (keeps Next.js on Vercel and FastAPI on Render; moves the backend to uv; adds structured outputs, browser storage, slowapi rate limiting, root npm scripts and Vitest/pytest/Playwright).
- 2026-12-06: Upgraded Next.js 15.3.1 to 15.5.29 (and eslint-config-next to match) to fix critical advisories, including RCE in the React Server Components protocol. Build, lint and a local production start pass. Remaining `npm audit` findings are a PostCSS copy bundled inside Next (fixed only in Next 16; build-time only) and ESLint's dev dependencies.
