// Every student-facing string (spec "Words on the page"), in the brand's tone.

export type MessageCode =
  | 'flagged'
  | 'self_harm'
  | 'concern'
  | 'not_writing'
  | 'write_for_me'
  | 'invalid'
  | 'too_long'
  | 'empty'
  | 'slow_down'
  | 'daily_limit'
  | 'coach_unavailable';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

const dayFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });

export const shortDate = (iso: string) => dayFormat.format(new Date(iso));
export const shortTime = (iso: string) => timeFormat.format(new Date(iso));

export const gradeName = (grade: number) => `${grade}th`;

export const copy = {
  siteName: 'LearnLift',
  tagline: 'A coach for your writing',
  yourWriting: 'Your writing',
  firstVisitIntro:
    "Paste or type a paragraph you're working on and pick your grade. The coach will tell you what's working, one thing to fix and a next step.",
  aiNote:
    "The coach is an AI. It can get things wrong, so use what helps and ask your teacher if you're not sure.",
  storageNote:
    "Your writing is saved in this browser only. Anyone who uses this browser can see it, and clearing the browser's data deletes it.",
  storageNotWorking:
    "This browser isn't saving your writing. Copy it somewhere safe before you close this tab.",
  namesHint: 'Use first names only, and leave out addresses and phone numbers.',

  counter(left: number): string {
    return left >= 0
      ? `${plural(left, 'character')} left`
      : `${plural(-left, 'character')} over the limit`;
  },

  cantSendEmpty: 'Write something first, then ask for feedback.',
  cantSendNoGrade: 'Pick your grade first.',
  cantSendTooLong: 'Trim it to 1,000 characters to get feedback.',

  yourGrade: 'Your grade',
  getFeedback: 'Get feedback',
  gettingFeedback: 'Getting feedback…',
  waiting: 'The coach is reading your writing.',
  waitingLong: 'The coach is getting ready. The first feedback of the day can take up to a minute.',
  ready: (n: number) => `Feedback on Draft ${n} is ready.`,

  startDraft: (n: number) => `Start Draft ${n}`,
  previousFixLabel: (n: number) => `One thing to fix from Draft ${n}`,
  previousNextStepLabel: (n: number) => `A next step from Draft ${n}`,
  draftsLabel: 'Drafts',
  draftName: (n: number) => `Draft ${n}`,
  writingNow: 'Writing now',
  draftTabDate: (iso: string) => `${shortDate(iso)}, ${shortTime(iso)}`,
  draftDetails: (grade: number, iso: string) =>
    `${gradeName(grade)} grade. Sent ${shortDate(iso)} at ${shortTime(iso)}.`,
  changesKey: (n: number) =>
    `Changes since Draft ${n}: added words are highlighted and underlined, and removed words are crossed out.`,
  added: 'added: ',
  removed: 'removed: ',

  whatsWorking: "What's working",
  oneThingToFix: 'One thing to fix',
  aNextStep: 'A next step',

  newPiece: 'New piece',
  startNewPiece: 'Start a new piece',
  yourPieces: 'Your pieces',
  rowWriting: (n: number) => `You're writing Draft ${n}`,
  rowFeedback: (n: number) => `Feedback on Draft ${n}`,
  rowNotSent: 'Not sent yet',
  rename: 'Rename',
  titleLabel: 'Title',
  saveTitle: 'Save title',
  cancel: 'Cancel',

  deletePiece: 'Delete piece',
  deleteDraft: 'Delete draft',
  keepIt: 'Keep it',
  deletePieceTitle: 'Delete this piece?',
  deletePieceBody: (title: string, drafts: number) =>
    drafts === 0
      ? `This deletes "${title}" from this browser. You can't get it back.`
      : `This deletes "${title}" and its ${plural(drafts, 'draft')} and feedback from this browser. You can't get it back.`,
  deleteDraftTitle: (n: number) => `Delete Draft ${n}?`,
  deleteDraftBody: (n: number) =>
    `This deletes Draft ${n} and its feedback from this browser. You can't get it back.`,

  pieceNotFoundTitle: 'Piece not found',
  pieceNotFound:
    "That piece isn't in this browser. It may have been deleted, or saved on a different computer.",

  // The self-harm message in parts, so "call or text 988" can be tel: and sms: links.
  // Joined, it reads exactly as messages.self_harm.
  selfHarm: {
    before:
      "It sounds like things might be really hard right now. You don't have to handle this alone. Please talk to an adult you trust, like a teacher, school counselor or parent. You can ",
    call: 'call',
    between: ' or ',
    text: 'text 988',
    after:
      " any time to reach the 988 Suicide & Crisis Lifeline. It's free and private. If you're in danger right now, call 911.",
  },

  messages: {
    too_long:
      'This is over 1,000 characters. Trim it to one paragraph and try again. Your writing is still here.',
    empty: "There's no writing to send yet. Write a paragraph, then ask for feedback.",
    slow_down:
      "That's a lot of feedback in a short time. Take a minute to work on your writing, then try again. Your writing is still here.",
    daily_limit:
      'The coach is resting for today. Come back tomorrow for more feedback. Your writing is saved in this browser.',
    coach_unavailable:
      "The coach couldn't be reached. Your writing is still here. Wait a moment, then press Get feedback again.",
    invalid: "That request didn't work. Your writing is still here. Reload the page and try again.",
    flagged:
      "The coach can only give feedback on writing for school. Try a paragraph you'd hand in for class.",
    not_writing:
      'The coach gives feedback on paragraphs. Paste or type a paragraph you wrote, then ask again.',
    write_for_me:
      "The coach won't write or finish your paragraph, but it can help you do it. Take out any request to the coach, write your own paragraph, even a rough one, and ask for feedback.",
    // self_harm is built in OutcomeMessage so "call or text 988" can be links; this is its plain text
    self_harm:
      "It sounds like things might be really hard right now. You don't have to handle this alone. Please talk to an adult you trust, like a teacher, school counselor or parent. You can call or text 988 any time to reach the 988 Suicide & Crisis Lifeline. It's free and private. If you're in danger right now, call 911.",
    concern:
      "What you wrote sounds serious, and you deserve help with it. Please tell an adult you trust, like a teacher, school counselor or parent. If you're in danger right now, call 911.",
  } satisfies Record<MessageCode, string>,
} as const;
