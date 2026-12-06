# Status

## Done

- 2026-12-06: Wrote `docs/intent.md` for LearnLift v2 (structured feedback, revisions saved in the browser, server-side limit, rate limiting, local/prod config). No implementation yet.
- 2026-12-06: Narrowed the intent to grades 6 through 8. Wrote `docs/TECH_STACK.md` (keeps Next.js on Vercel and FastAPI on Render; moves the backend to uv; adds structured outputs, browser storage, slowapi rate limiting, root npm scripts and Vitest/pytest/Playwright).
- 2026-12-06: Upgraded Next.js 15.3.1 to 15.5.29 (and eslint-config-next to match) to fix critical advisories, including RCE in the React Server Components protocol. Build, lint and a local production start pass. Remaining `npm audit` findings are a PostCSS copy bundled inside Next (fixed only in Next 16; build-time only) and ESLint's dev dependencies.
- 2026-12-06: Filled gaps in `docs/intent.md` from an interview: v2 is done when it's ready to hand to a class (no pilot) and has no fixed date. Added the coach checking the last "fix", highlighted changes between drafts, autosave of unsent text, a moderation check with a 988 message for self-harm, a global daily request cap, waking the API on page load (staying on Render's free plan), WCAG 2.1 AA and a sample set of paragraphs reviewed by hand before sign-off.
- 2026-12-06: Updated `docs/TECH_STACK.md` to match: the OpenAI moderation endpoint and which categories block, jsdiff for draft changes, the previous fix in the feedback request, a `GET /api/health` wake-up call, a global `DAILY_REQUEST_LIMIT`, axe accessibility checks in the Playwright tests and the `test:ai` sample set.
- 2026-12-06: Added the `brand` skill (`.claude/skills/brand/SKILL.md`): Atkinson Hyperlegible Next with Shantell Sans as the coach's accent, a ballpoint, green pen and highlighter palette with no red, light and dark surfaces and the student-facing tone. Every listed color pairing checked against WCAG 2.1 AA.
- 2026-12-06: Added project `.claude/settings.json`: allows `npm test`, asks before `git push`, blocks reading `backend/.env`, `frontend/.env` and `frontend/.env.local`, and enables the frontend-design plugin.
- 2026-12-06: Added project `.mcp.json` with the Playwright MCP server (`npx @playwright/mcp@latest`) so Claude Code can drive the app in a browser.
