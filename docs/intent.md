# Intent: LearnLift v2

## Problem

Middle schoolers get feedback on their writing long after they've stopped caring about it. A paragraph turned in today comes back marked up two weeks later, the red pen says what's wrong without showing what to do next, and most students never revise. The students who would gain most from another try are the least likely to get a useful nudge in time to take it.

LearnLift already answers part of this: a student pastes a paragraph, picks their grade and gets encouraging feedback pitched at their level within seconds. But the feedback is a block of free text that's hard for a 6th grader to act on. Nothing is kept, so a student can't see their writing get better from one draft to the next. And the app isn't ready to be put in front of a whole class.

## Proposed outcome

LearnLift is a writing coach for students in grades 6 through 8 that gives feedback like a good teacher, not a red pen. It will grow into a tool teachers use with their classes. This version is for the student: it turns LearnLift from a one-shot feedback box into a revision loop of writing, getting feedback you can act on, revising and seeing the improvement. It should feel calm, friendly and encouraging. It should be simple enough for an 11-year-old to use without instructions and sturdy enough for a teacher to hand the link to thirty students at once.

This version is done when it's ready to hand to a class, not when a class has used it. Its builder tests it end to end the way a student would, and a pilot with a real class comes later.

## What a student does

- **Write.** Paste or type a paragraph of up to 1,000 characters and pick a grade, 6th through 8th. A counter shows how much room is left. The limit holds even if someone gets around the page, and anything longer is turned away with a message a student understands. What's in the box is saved as the student types, so unsent writing is still there if they refresh or close the tab and come back.
- **Get feedback.** Feedback comes back in three parts, always in this order:
  - *What's working:* one or two specific strengths, quoting the student's own words.
  - *One thing to fix:* the single change that would help most, explained at the student's grade level.
  - *A next step:* something concrete to try in the next draft.

  The coach never rewrites the paragraph or hands back a corrected version. It points and explains, and the student does the writing. The same paragraph gets different expectations at 6th grade than at 8th. If what's pasted isn't a piece of writing, the coach says so kindly and asks for a paragraph.
- **Revise.** From the feedback, the student starts a new draft with their previous text already in the box, changes it and asks for feedback again. Drafts of the same piece are numbered: Draft 1, Draft 2 and so on. For Draft 2 and later, the coach is also told the previous draft's one thing to fix and says, within the three parts, whether the new draft took care of it. Only that fix is sent along, not the earlier draft's text.
- **See progress.** A piece of writing shows its drafts newest first, each with the feedback it got, so the student can look back at what they changed and what the coach said. Each draft after the first highlights what was added and removed since the draft before it, so the change is visible at a glance. A student can come back to a piece later on the same browser and pick up where they left off.
- **Start something new.** A student can start a new piece at any time, and their earlier pieces stay listed. A piece or a draft can be deleted. Deleting asks first.

## Inappropriate or worrying writing

- Before the coach gives feedback, the writing goes through an automatic safety check from the AI provider. Writing that's flagged, such as sexual content, hate or cruelty, gets a short, kind, plain message instead of feedback, asking for a school paragraph. The message never repeats what was flagged.
- Writing that suggests self-harm gets a gentle message instead of feedback. It encourages the student to talk to a trusted adult, like a teacher, counselor or parent, and gives the 988 Suicide & Crisis Lifeline (call or text 988).
- Ordinary school writing about hard subjects, like a war in a history paragraph or a sad moment in a story, still gets feedback. The check mustn't turn it away.
- If a student asks the coach to write or finish the paragraph for them, the coach kindly says no and points them back to their own writing.
- None of this is stored or reported to anyone. See open questions.

## Three kinds of record

- **Piece of writing:** something a student works on across drafts. A title (the student's own, or the start of the first draft if they don't give one), its drafts in order and any unsent text the student is still working on.
- **Draft:** one version of a piece. The text, the grade it was written for, when feedback was asked for and its number within the piece.
- **Feedback:** what came back for one draft. What's working, one thing to fix and a next step.

## Where things are kept

Students don't sign in, and LearnLift doesn't ask who they are. Pieces, drafts and feedback are kept in the student's own browser. They're still there after a refresh and when the student comes back on the same device, and they're never stored on LearnLift's server. The server sends a draft, and the previous draft's one thing to fix, to the AI provider for the safety check and feedback, and keeps nothing afterwards. A student on a shared or school-managed computer that clears its data will lose their history. That's accepted for this version.

## Look and feel

Friendly, calm and uncluttered, with large readable text and plenty of space. The tone is encouraging everywhere, including errors and empty screens. It's designed for a school Chromebook or laptop screen, and the single-column page should still work on a phone. The student can always tell that feedback is on its way, even when the server takes a while to wake up, and the Get Feedback button can't be pressed twice. The page wakes the server as soon as it opens, so it's usually ready by the time a student has written something.

It meets WCAG 2.1 AA, the usual bar for school web tools: everything works with a keyboard alone, it works with a screen reader, text has enough contrast, and the highlighted changes between drafts don't rely on color alone.

## Affected users and systems

- Students in grades 6 through 8, on their own or in class, mostly on school Chromebooks.
- A teacher who shares the link with a class and needs it to just work for all of them at once. Teachers don't have a view of their own yet, and no class uses this version before it's done.
- The AI provider that checks the writing and generates the feedback. Its API key stays on the server.
- Vercel hosts the page and Render hosts the API, on Render's free plan.

## Constraints

- The technology in `docs/TECH_STACK.md`.
- It runs locally, frontend and backend together, with documented commands. Switching between local and the deployed site takes configuration only, with no code edits.
- The deployed site at learnlift.vercel.app keeps working, and only the LearnLift site can call the API.
- The API stays on Render's free plan, which sleeps when idle. Waking it on page load and showing that feedback is on its way covers the wait.
- A whole class using it at the same time from one school network works. One person sending request after request is slowed down before they can run up the AI bill. A class shares one network address, so a limit per address alone would lock the whole class out.
- A ceiling on total feedback requests per day across everyone, set in configuration, keeps the AI bill bounded even if someone gets around the other limits. Once it's reached, students see a friendly message that the coach is resting and to come back tomorrow.
- No student personal information is asked for or collected, and student writing isn't stored on the server or written to logs.
- There's no fixed ship date. It ships when the success criteria pass.
- Not in this version: sign-in or student accounts; a teacher view, classes or assignments; sharing feedback with a teacher; a pilot with a real class; measuring whether students revise (analytics or usage counts); grades or scores; writing longer than 1,000 characters; languages other than English; spelling and grammar marked up inside the text; uploading files.

## Success criteria

- A student can open learnlift.vercel.app, paste a paragraph, pick a grade and get feedback in three labeled parts: what's working, one thing to fix and a next step. No part is missing or empty.
- The feedback quotes the student's own words and never includes a rewritten version of their paragraph. The same paragraph gets noticeably different feedback at 6th grade and at 8th grade.
- A student can revise from their feedback, get feedback on Draft 2 and see both drafts with their feedback on the piece, newest first. Draft 2 shows what changed since Draft 1, and its feedback says whether the student took care of Draft 1's one thing to fix.
- Pieces, drafts, feedback and unsent writing are still there after a refresh and after closing and reopening the browser. Deleting asks first.
- Writing over 1,000 characters is turned away by the server, not only by the counter, with a message a student understands. An empty paragraph can't be sent.
- Inappropriate writing gets a kind message instead of feedback. Writing that suggests self-harm points the student to a trusted adult and 988. A request to write the paragraph for them gets a kind no. A paragraph about a hard school subject still gets normal feedback.
- When the AI or the server fails, the student sees a kind, plain message, their writing is still in the box and they can try again.
- Thirty students sending requests from one network within a few minutes all get feedback. One person sending dozens in a minute is slowed down with a friendly message. Once the daily ceiling is reached, everyone sees the friendly come-back-tomorrow message.
- An automated accessibility check in the end-to-end tests finds no WCAG 2.1 AA violations, and the whole loop of writing, getting feedback, revising and deleting can be done with a keyboard alone.
- A set of about ten made-up sample paragraphs (never real student work), spread across grades 6 through 8 and from weak to strong, is kept in the repo. Before it's called done, the builder has read the real model's feedback on each and signed off that it sounds like a good teacher.
- Someone can run LearnLift locally with the documented commands and point the frontend at a local or the deployed API without editing code.
- Before it's called done, the builder has used it end to end in a real browser the way a student would. That means writing, getting feedback, revising twice, coming back later, deleting a piece, hitting the limit and seeing an error, at more than one grade level, on a Chromebook-sized screen and with no errors in the browser's console. Passing tests is necessary, but it isn't enough.

## Open questions

- A teacher view (classes, assignments, seeing students' drafts and feedback) is for a later intent. So are accounts, which would let a student's history follow them across devices.
- What LearnLift should do when a student's writing mentions something a teacher would need to know about, such as self-harm or abuse. For now, writing that suggests self-harm gets a message pointing to a trusted adult and 988, and the coach responds kindly to other worrying disclosures and points the student to a trusted adult. Whether and how a teacher is told needs a decision before LearnLift is used with a class.
- Students in grades 6 and 7 are often under 13. Student-privacy rules (COPPA, FERPA and district policy) need checking before a school adopts LearnLift officially. That check includes what the AI provider keeps: LearnLift's server stores nothing, but the provider may keep what it's sent for a time under its own data policy.
- Whether students actually revise more is the real measure of LearnLift. How to measure it, without collecting personal information, waits for a pilot with a real class.
