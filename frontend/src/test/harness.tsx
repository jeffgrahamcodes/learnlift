// Renders components the way the pages do: the piece comes from the live store.
import { useRef } from 'react';
import DraftTabs from '@/components/DraftTabs';
import WritingPanel, { useFeedbackRequest } from '@/components/WritingPanel';
import type { Outcome } from '@/lib/api';
import { addDraft, useStore, type Draft, type Feedback, type Grade } from '@/lib/storage';

export function LivePanel({ pieceId, onFeedback }: { pieceId: string; onFeedback: (d: Draft) => void }) {
  const store = useStore();
  const request = useFeedbackRequest(onFeedback);
  const piece = store?.pieces.find((p) => p.id === pieceId) ?? null;
  if (!piece) return null;
  return <WritingPanel piece={piece} request={request} />;
}

export function LiveTabs({ pieceId }: { pieceId: string }) {
  const store = useStore();
  const heading = useRef<HTMLHeadingElement>(null);
  const piece = store?.pieces.find((p) => p.id === pieceId) ?? null;
  if (!piece) return null;
  return (
    <>
      <h1 ref={heading} tabIndex={-1}>
        Piece
      </h1>
      <DraftTabs piece={piece} headingRef={heading} />
    </>
  );
}

export const feedback = (n: number): Feedback => ({
  whatsWorking: [{ quote: `Draft ${n} words`, why: `Why ${n}.` }],
  oneThingToFix: `Fix from draft ${n}.`,
  nextStep: `Next step from draft ${n}.`,
  previousFix: n > 1 ? 'partly' : null,
});

export function addSentDraft(pieceId: string, text: string, n: number, grade: Grade = 7) {
  return addDraft(pieceId, {
    text,
    grade,
    requestedAt: new Date(2026, 11, 6, 13 + n, 10 + n).toISOString(),
    feedback: feedback(n),
  });
}

export const feedbackOutcome = (n: number): Outcome => ({ outcome: 'feedback', feedback: feedback(n) });
