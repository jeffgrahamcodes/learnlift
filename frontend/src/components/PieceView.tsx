'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import DraftTabs from '@/components/DraftTabs';
import { copy } from '@/lib/copy';
import { pieceTitle, renamePiece, useStore, type Piece } from '@/lib/storage';

function Rename({ piece }: { piece: Piece }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const buttonRef = useRef<HTMLButtonElement>(null);

  function close() {
    setEditing(false);
    requestAnimationFrame(() => buttonRef.current?.focus());
  }

  if (!editing) {
    return (
      <button
        ref={buttonRef}
        type="button"
        className="btn-text"
        onClick={() => {
          setValue(pieceTitle(piece));
          setEditing(true);
        }}
      >
        {copy.rename}
      </button>
    );
  }

  return (
    <form
      className="flex w-full flex-wrap items-end gap-x-4 gap-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        renamePiece(piece.id, value === pieceTitle(piece) && !piece.title ? '' : value);
        close();
      }}
    >
      <label className="grow basis-64">
        <span className="mb-2 block font-bold">{copy.titleLabel}</span>
        <input
          className="field"
          value={value}
          maxLength={80}
          autoFocus
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              close();
            }
          }}
        />
      </label>
      <div className="flex gap-x-4">
        <button type="submit" className="btn btn-primary">
          {copy.saveTitle}
        </button>
        <button type="button" className="btn-text" onClick={close}>
          {copy.cancel}
        </button>
      </div>
    </form>
  );
}

/** A piece's page: its title with Rename, then its drafts (spec "Piece"). On a first visit
 *  pieceId is null until the first keystroke saves the piece through onCreate. */
export default function PieceView({
  pieceId,
  firstVisit = false,
  onCreate,
}: {
  pieceId: string | null;
  firstVisit?: boolean;
  onCreate?: (text: string) => string;
}) {
  const store = useStore();
  const headingRef = useRef<HTMLHeadingElement>(null);
  if (!store) return null;

  const piece = pieceId ? (store.pieces.find((p) => p.id === pieceId) ?? null) : null;
  if (pieceId && !piece) {
    return (
      <div className="space-y-4">
        <h1 className="page-title">{copy.pieceNotFoundTitle}</h1>
        <p>{copy.pieceNotFound}</p>
        <p>
          <Link href="/" className="font-bold">
            {copy.yourWriting}
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 ref={headingRef} tabIndex={-1} className="page-title">
          {piece ? pieceTitle(piece) : copy.newPiece}
        </h1>
        {piece && <Rename key={piece.id} piece={piece} />}
      </div>
      {firstVisit && <p className="mb-8">{copy.firstVisitIntro}</p>}
      <DraftTabs piece={piece} onCreate={onCreate} headingRef={headingRef} />
    </div>
  );
}
