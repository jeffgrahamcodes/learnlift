'use client';

import DraftChanges from '@/components/DraftChanges';
import FeedbackParts from '@/components/FeedbackParts';
import { copy } from '@/lib/copy';
import { draftBefore, type Draft, type Piece } from '@/lib/storage';

/** One draft's tab: its details, its writing (with changes since the draft before) and its
 *  feedback. Start Draft N shows only on the newest draft when the box is closed (P1). */
export default function DraftCard({
  piece,
  draft,
  canStartNext,
  animate,
  onStartNext,
  onDelete,
}: {
  piece: Piece;
  draft: Draft;
  canStartNext: boolean;
  animate: boolean;
  onStartNext: () => void;
  onDelete: () => void;
}) {
  const before = draftBefore(piece, draft);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-quiet">
        <p>{copy.draftDetails(draft.grade, draft.requestedAt)}</p>
        <button type="button" className="btn-text" onClick={onDelete}>
          {copy.deleteDraft}
        </button>
      </div>
      <div>
        <h3 className="mb-2 text-[20px] leading-[1.35] font-bold">{copy.yourWriting}</h3>
        {before ? (
          <DraftChanges before={before.text} after={draft.text} beforeNumber={before.number} />
        ) : (
          <p className="writing-text">{draft.text}</p>
        )}
      </div>
      <div className="pt-3">
        <FeedbackParts feedback={draft.feedback} animate={animate} />
      </div>
      {canStartNext && (
        <div className="pt-2">
          <button type="button" className="btn btn-primary" onClick={onStartNext}>
            {copy.startDraft(piece.nextDraftNumber)}
          </button>
        </div>
      )}
    </div>
  );
}
