'use client';

import { useEffect, useId, useRef, useState, type Ref } from 'react';
import OutcomeMessage from '@/components/OutcomeMessage';
import { getFeedback } from '@/lib/api';
import { copy, gradeName, type MessageCode } from '@/lib/copy';
import {
  GRADES,
  addDraft,
  getStore,
  latestDraft,
  previousFix,
  setGrade,
  setLastGrade,
  setUnsent,
  useStore,
  type Draft,
  type Grade,
  type Piece,
} from '@/lib/storage';
import { MAX_CHARS, countChars } from '@/lib/text';

export const SLOW_AFTER_MS = 5000;

// Where the count is, for the polite announcements: 100 left, 0 left and going over (W2)
type Zone = 'roomy' | 'near' | 'full' | 'over';
const zoneOf = (left: number): Zone =>
  left > 100 ? 'roomy' : left > 0 ? 'near' : left === 0 ? 'full' : 'over';

export interface FeedbackRequest {
  waiting: boolean;
  slow: boolean;
  message: MessageCode | null;
  send: (piece: Piece, text: string, grade: Grade) => Promise<void>;
}

/** A feedback request: waiting, the slow notice, the message and the guard against a second
 *  request (E2, E4). It lives in whatever holds the writing panel, not in the panel, because
 *  the panel remounts when a piece's last draft is deleted, and a request still in flight
 *  must keep blocking another. */
export function useFeedbackRequest(onFeedback: (draft: Draft) => void): FeedbackRequest {
  const [waiting, setWaiting] = useState(false);
  const [slow, setSlow] = useState(false);
  const [message, setMessage] = useState<MessageCode | null>(null);
  const inFlight = useRef(false);

  async function send(piece: Piece, text: string, grade: Grade) {
    if (inFlight.current) return;
    inFlight.current = true;
    setWaiting(true);
    setSlow(false);
    setMessage(null);
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    const sent = { text, grade, requestedAt: new Date().toISOString() };
    try {
      const result = await getFeedback({
        text: sent.text,
        grade: sent.grade,
        previousFix: previousFix(piece),
        clientId: getStore().clientId,
      });
      if (result.outcome === 'feedback') {
        if (!getStore().pieces.some((p) => p.id === piece.id)) return; // deleted meanwhile
        const draft = addDraft(piece.id, { ...sent, feedback: result.feedback });
        onFeedback(draft);
      } else {
        setMessage(result.outcome);
      }
    } finally {
      clearTimeout(timer);
      inFlight.current = false;
      setWaiting(false);
      setSlow(false);
    }
  }

  return { waiting, slow, message, send };
}

/** The box, counter, grade and Get feedback (W1 to W5, E2, E4, P5). `piece` is null on a
 *  first visit until the first keystroke, which calls onCreate to save the piece. */
export default function WritingPanel({
  piece,
  onCreate,
  request,
  boxRef,
}: {
  piece: Piece | null;
  onCreate?: (text: string) => string;
  request: FeedbackRequest;
  boxRef?: Ref<HTMLTextAreaElement>;
}) {
  const ids = useId();
  const [pendingText, setPendingText] = useState('');
  const text = piece ? (piece.unsent ?? '') : pendingText;
  const lastGrade = useStore()?.lastGrade ?? null;
  const grade: Grade | null = piece ? piece.grade : lastGrade;
  const left = MAX_CHARS - countChars(text);

  const [announcement, setAnnouncement] = useState('');
  const zone = useRef<Zone>(zoneOf(left));

  const { waiting, slow, message } = request;
  const messageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (message) messageRef.current?.focus();
  }, [message]);

  const reason =
    text.trim() === ''
      ? copy.cantSendEmpty
      : left < 0
        ? copy.cantSendTooLong
        : grade === null
          ? copy.cantSendNoGrade
          : null;
  const blocked = reason !== null || waiting;

  function changeText(value: string) {
    if (piece) setUnsent(piece.id, value);
    else if (onCreate && value !== '') onCreate(value);
    else setPendingText(value);

    const nowLeft = MAX_CHARS - countChars(value);
    const previous = zone.current;
    const next = zoneOf(nowLeft);
    if (next !== previous) {
      const entering = (next === 'near' && previous === 'roomy') || next === 'full' || next === 'over';
      if (entering) setAnnouncement(copy.counter(nowLeft));
    }
    zone.current = next;
  }

  function pickGrade(value: Grade) {
    if (piece) setGrade(piece.id, value);
    else setLastGrade(value);
  }

  function send() {
    if (blocked || !piece || grade === null) return;
    void request.send(piece, text, grade);
  }

  const last = piece ? latestDraft(piece) : null;
  const counterId = `${ids}-counter`;
  const namesId = `${ids}-names`;
  const hintId = `${ids}-hint`;

  return (
    <div className="space-y-4">
      {last && (
        <div className="space-y-3.5">
          <div className="part--fix">
            <p className="part-label">{copy.previousFixLabel(last.number)}</p>
            <p>{last.feedback.oneThingToFix}</p>
          </div>
          <div className="part--next">
            <p className="part-label">{copy.previousNextStepLabel(last.number)}</p>
            <p>{last.feedback.nextStep}</p>
          </div>
        </div>
      )}

      <div>
        <label className="mb-2 block font-bold" htmlFor={`${ids}-box`}>
          {copy.yourWriting}
        </label>
        <textarea
          ref={boxRef}
          id={`${ids}-box`}
          className="field"
          rows={8}
          value={text}
          readOnly={waiting}
          aria-describedby={`${counterId} ${namesId}`}
          onChange={(e) => changeText(e.target.value)}
        />
        <p id={counterId} className="mt-2 font-mono text-base text-quiet" data-testid="counter">
          {copy.counter(left)}
        </p>
        <p id={namesId} className="mt-0.5 text-base text-quiet">
          {copy.namesHint}
        </p>
        <p className="sr-only" aria-live="polite" data-testid="count-announcement">
          {announcement}
        </p>
      </div>

      <div>
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <fieldset>
            <legend className="mb-1 p-0 font-bold">{copy.yourGrade}</legend>
            <div className="flex flex-wrap gap-x-6 gap-y-1">
              {GRADES.map((g) => (
                <label key={g} className="inline-flex min-h-11 cursor-pointer items-center gap-2.5">
                  <input
                    type="radio"
                    name={`${ids}-grade`}
                    value={g}
                    checked={grade === g}
                    onChange={() => pickGrade(g)}
                    className="m-0 h-[22px] w-[22px] accent-primary"
                  />
                  {gradeName(g)}
                </label>
              ))}
            </div>
          </fieldset>
          <button
            type="button"
            className="btn btn-primary"
            aria-disabled={blocked}
            aria-describedby={reason && !waiting ? hintId : undefined}
            onClick={send}
          >
            {waiting ? copy.gettingFeedback : copy.getFeedback}
          </button>
        </div>

        {reason && !waiting && (
          <p id={hintId} className="mt-4 text-base text-quiet" data-testid="send-hint">
            {reason}
          </p>
        )}

        <div role="status" className="mt-2 min-h-[1.6em] text-quiet" data-testid="status">
          {waiting && (
            <>
              <p>
                <span className="dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                {copy.waiting}
              </p>
              {slow && <p>{copy.waitingLong}</p>}
            </>
          )}
        </div>
      </div>

      {message && <OutcomeMessage ref={messageRef} code={message} />}
    </div>
  );
}
