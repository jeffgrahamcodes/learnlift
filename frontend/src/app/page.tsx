'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { requestBoxFocus } from '@/components/DraftTabs';
import PieceList from '@/components/PieceList';
import PieceView from '@/components/PieceView';
import { copy } from '@/lib/copy';
import { createPiece, listedPieces, useStore } from '@/lib/storage';

/** Home: a new piece on a first visit, otherwise the student's pieces (spec "Home"). */
export default function Home() {
  const store = useStore();
  const router = useRouter();
  const pathname = usePathname();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [view, setView] = useState<'loading' | 'first' | 'list'>('loading');
  const [newPieceId, setNewPieceId] = useState<string | null>(null);

  // The first-visit page changes its address to /pieces/<id> without navigating. A link back
  // to "/" then lands on this same component, so once the address has left "/" and come
  // back, start over and show the list.
  const [leftHome, setLeftHome] = useState(false);
  if (newPieceId && pathname !== '/' && !leftHome) setLeftHome(true);
  if (newPieceId && leftHome && pathname === '/') {
    setNewPieceId(null);
    setLeftHome(false);
    setView('loading');
  }

  if (!store) return null;
  const pieces = listedPieces(store);
  if (view === 'loading') {
    // Decided once, so the first-visit page stays put after its first keystroke saves a piece
    setView(pieces.length > 0 ? 'list' : 'first');
    return null;
  }

  if (view === 'first') {
    return (
      <PieceView
        pieceId={newPieceId}
        firstVisit
        onCreate={(text) => {
          const id = createPiece(text);
          setNewPieceId(id);
          // Change the address without navigating, so the box keeps focus
          window.history.replaceState(null, '', `/pieces/${id}`);
          return id;
        }}
      />
    );
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 ref={headingRef} tabIndex={-1} className="page-title">
          {copy.yourWriting}
        </h1>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            const id = createPiece();
            requestBoxFocus(id);
            router.push(`/pieces/${id}`);
          }}
        >
          {copy.startNewPiece}
        </button>
      </div>
      {pieces.length > 0 ? (
        <PieceList pieces={pieces} headingRef={headingRef} />
      ) : (
        <p>{copy.firstVisitIntro}</p>
      )}
    </div>
  );
}
