---
name: brand
description: LearnLift's fonts, colors and tone. Use for any UI work or student-facing copy.
---
# Brand

LearnLift gives feedback like a good teacher, not a red pen. The look borrows from a student's desk: blue ballpoint on notebook paper, a teacher's green pen and highlighters. It should feel calm and grown-up enough for a 13-year-old, never babyish.

## Fonts

From Google Fonts, loaded with `next/font/google`:

- **Headings and body**: Atkinson Hyperlegible Next. The Braille Institute designed it so letters like I, l and 1 can't be mixed up. Body text is at least 18px, with a line height of 1.6 and lines under 70 characters.
- **Accent (the coach's voice)**: Shantell Sans, a marker handwriting face that looks like a note in the margin. It's only for the three feedback labels and the tagline, at 20px or larger. Never use it for feedback text, the student's writing, buttons or anything else a student has to read closely.
- **Character counter**: Atkinson Hyperlegible Mono, so the number doesn't shift as the student types. Use it nowhere else.

Use sentence case everywhere, with no all-caps labels.

## Colors

The color scheme for this product:

- **Primary**: Coach Green `#18714F`, white text. The Get feedback button, links and What's working.
- **Ink on light backgrounds**: Ballpoint `#1D2A5B`
- **Quiet text on light backgrounds**: Graphite `#4B5567`, for hints, dates and the counter
- **Ink on dark backgrounds**: Chalk `#E6EAF2`, with Dust `#A9B3C7` for quiet text

Highlighters are backgrounds behind dark ink (Ballpoint in light mode, Night `#121A33` in dark mode), never text colors:

- **Highlighter green** `#B9F2C9`: What's working, and words added since the last draft
- **Highlighter yellow** `#FFE066`: One thing to fix
- **Highlighter blue** `#A6D8FF`: A next step
- **Highlighter orange** `#FFC891`: errors and limits (too long, slow down, come back tomorrow)

The three feedback parts always use green, yellow and blue in that order, and so does anything else with three things side by side. When a part's color is needed as text, use its ink: green `#18714F`, yellow `#7A5300` and blue `#1D5FA8` on light backgrounds, and `#6EDBA8`, `#FFD95C` and `#8CC8FF` on dark ones.

Focus rings are 3px, `#1D5FA8` in light mode and `#8CC8FF` in dark mode, with a 2px gap.

Every pairing above meets WCAG 2.1 AA (4.5:1 for text, 3:1 for focus rings). Check any new color before using it.

## Surfaces

- **Light mode**: page background Paper `#F3F6FA`, white panels
- **Dark mode**, following the device setting: page background Night `#121A33`, panels `#1B2444`. The main button is green `#6EDBA8` with Night text.

Panels are rounded (12px) with no outline and no shadow. The step from Paper to white is enough. Use one column, at most about 42rem wide, with left-aligned text and plenty of space.

Each feedback label sits on a band of its highlighter color, a little wider than the handwritten text, as if the student had marked it. That's the one decorative touch. Keep everything else plain.

To show changes between drafts, added words get the green highlighter and an underline, and removed words are Graphite (Dust in dark mode) with a strikethrough. Each also has screen-reader text ("added", "removed"), so color is never the only signal.

## Motion

Keep it calm. When feedback arrives, its parts appear once, in order. Motion answers something the student did, and the "feedback is on its way" indicator is the only thing that moves on its own. Respect reduced motion.

## Avoid

- Red anywhere, including errors, because it's the red pen LearnLift replaces. Errors use Highlighter orange.
- Alert styling for the self-harm message. It's a plain panel in ink, calm and kind.
- Borders on one edge of panels, or single-line borders at the top of the page.
- Gradient fills, drop shadows, mascots, emoji, confetti and celebration effects.
- Anything that looks made for little kids, like bubble fonts, rainbow palettes or cartoon characters. Middle schoolers notice.
- Scores, stars, badges or anything else that looks like a grade.

## Tone

Plain words an 11-year-old knows. Talk to the student as "you" and call the AI "the coach". Short labels in sentence case, no jargon, no exclamation marks. Encouragement comes from being specific about the student's writing, not from punctuation or praise words like "Amazing".

Use the same words everywhere: piece, draft (Draft 1, Draft 2), feedback, What's working, One thing to fix, A next step and Get feedback. A button says what it does, and whatever it leads to uses the same word.

Errors say what happened and what to do next, and tell the student their writing is safe. No apologies, no blame and no "Oops". An empty screen invites the student to start writing.

Down-to-earth language without LLM smells like "It's not X. It's Y." and overly profound pithy statements where not needed.
