'use client';

import Link from 'next/link';
import { useState, type RefObject } from 'react';
import ConfirmDialog from '@/components/ConfirmDialog';
import { copy, shortDate } from '@/lib/copy';
import { deletePiece, pieceStatus, pieceTitle, type Piece } from '@/lib/storage';

function statusText(piece: Piece): string {
  const status = pieceStatus(piece);
  if (status.kind === 'writing') return copy.rowWriting(status.draft);
  if (status.kind === 'feedback') return copy.rowFeedback(status.draft);
  return copy.rowNotSent;
}

/** Home's list of pieces, the most recently worked on first (PC1, PC3). After a piece is
 *  deleted, focus goes to the "Your writing" heading. */
export default function PieceList({
  pieces,
  headingRef,
}: {
  pieces: Piece[];
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  const [deleting, setDeleting] = useState<Piece | null>(null);

  function confirmDelete() {
    if (!deleting) return;
    deletePiece(deleting.id);
    setDeleting(null);
    headingRef.current?.focus();
  }

  return (
    <>
      <ul className="panel py-1" aria-label={copy.yourPieces}>
        {pieces.map((piece) => {
          const title = pieceTitle(piece);
          return (
            <li key={piece.id} className="piece-row">
              <Link href={`/pieces/${piece.id}`} className="piece-link">
                {title}
              </Link>
              <p className="where">{statusText(piece)}</p>
              <p className="when">{shortDate(piece.updatedAt)}</p>
              <button type="button" className="btn-text" onClick={() => setDeleting(piece)}>
                {copy.deletePiece}
                <span className="sr-only">: {title}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {deleting && (
        <ConfirmDialog
          title={copy.deletePieceTitle}
          body={copy.deletePieceBody(pieceTitle(deleting), deleting.drafts.length)}
          confirmLabel={copy.deletePiece}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}
