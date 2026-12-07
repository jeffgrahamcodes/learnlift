'use client';

import * as Tabs from '@radix-ui/react-tabs';
import { useEffect, useRef, useState, type RefObject } from 'react';
import ConfirmDialog from '@/components/ConfirmDialog';
import DraftCard from '@/components/DraftCard';
import WritingPanel, { useFeedbackRequest } from '@/components/WritingPanel';
import { copy } from '@/lib/copy';
import { deleteDraft, isBoxOpen, startRevision, type Draft, type Piece } from '@/lib/storage';

declare global {
  // In the HTML standard and Chrome, but not yet in TypeScript's DOM types
  interface FocusOptions {
    focusVisible?: boolean;
  }
}

const WRITING = 'writing';

type FocusTarget =
  | { kind: 'panel' | 'tab'; value: string }
  | { kind: 'box' }
  | { kind: 'heading' }
  | null;

// Set by "Start a new piece" so the new piece's page opens with focus in the box
let boxFocusFor: string | null = null;
export function requestBoxFocus(pieceId: string) {
  boxFocusFor = pieceId;
}

/** A piece's drafts as tabs, newest first (P1, P3, P6), on Radix Tabs. With the box open,
 *  the first tab is "Draft N / Writing now". A piece with no drafts has no tabs, only the
 *  writing panel under a visible "Draft N" heading. */
export default function DraftTabs({
  piece,
  onCreate,
  headingRef,
}: {
  piece: Piece | null;
  onCreate?: (text: string) => string;
  headingRef: RefObject<HTMLHeadingElement | null>;
}) {
  const drafts = piece ? [...piece.drafts].sort((a, b) => b.number - a.number) : [];
  const boxOpen = piece ? isBoxOpen(piece) : true;
  const nextNumber = piece?.nextDraftNumber ?? 1;
  const values = [...(boxOpen && drafts.length ? [WRITING] : []), ...drafts.map((d) => d.id)];

  const [chosen, setChosen] = useState<string | null>(null);
  const selected = chosen && values.includes(chosen) ? chosen : values[0];
  const [fresh, setFresh] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [deleting, setDeleting] = useState<Draft | null>(null);
  const [focusTarget, setFocusTarget] = useState<FocusTarget>(null);

  const boxRef = useRef<HTMLTextAreaElement>(null);
  const triggers = useRef(new Map<string, HTMLButtonElement>());
  const panels = useRef(new Map<string, HTMLDivElement>());

  useEffect(() => {
    if (piece && boxFocusFor === piece.id) {
      boxFocusFor = null;
      boxRef.current?.focus();
    }
  }, [piece]);

  useEffect(() => {
    if (!focusTarget) return;
    if (focusTarget.kind === 'panel') panels.current.get(focusTarget.value)?.focus();
    else if (focusTarget.kind === 'tab') triggers.current.get(focusTarget.value)?.focus();
    else if (focusTarget.kind === 'box') boxRef.current?.focus();
    else headingRef.current?.focus();
    setFocusTarget(null);
  }, [focusTarget, headingRef]);

  function select(value: string) {
    setChosen(value);
    if (value !== fresh) setFresh(null);
  }

  function feedbackArrived(draft: Draft) {
    setChosen(draft.id);
    setFresh(draft.id);
    setAnnouncement(copy.ready(draft.number));
    setFocusTarget({ kind: 'panel', value: draft.id });
  }

  function startNext() {
    if (!piece) return;
    startRevision(piece.id);
    setChosen(WRITING);
    setFresh(null);
    setFocusTarget({ kind: 'box' });
  }

  function confirmDelete() {
    if (!piece || !deleting) return;
    const index = drafts.findIndex((d) => d.id === deleting.id);
    const replacement = drafts[index + 1] ?? drafts[index - 1] ?? null; // next older, else newer
    deleteDraft(piece.id, deleting.id);
    setDeleting(null);
    if (replacement) {
      setChosen(replacement.id);
      setFocusTarget({ kind: 'tab', value: replacement.id });
    } else {
      setChosen(null);
      setFocusTarget({ kind: 'heading' });
    }
  }

  // Held here, not in the panel: the panel moves out of the tabs, and remounts, when the
  // last draft is deleted, and a request in flight must survive that
  const request = useFeedbackRequest(feedbackArrived);

  const writingPanel = (
    <WritingPanel piece={piece} onCreate={onCreate} request={request} boxRef={boxRef} />
  );

  return (
    <div>
      <p role="status" className="sr-only" data-testid="ready">
        {announcement}
      </p>

      {drafts.length === 0 ? (
        <section className="panel">
          <h2 className="mb-4 text-2xl font-bold">{copy.draftName(nextNumber)}</h2>
          {writingPanel}
        </section>
      ) : (
        <Tabs.Root value={selected} onValueChange={select}>
          <Tabs.List className="tabs" aria-label={copy.draftsLabel}>
            {values.map((value) => {
              const draft = drafts.find((d) => d.id === value);
              return (
                <Tabs.Trigger
                  key={value}
                  value={value}
                  className="tab"
                  // Radix focuses the tab from script on mousedown. Before anything on the
                  // page has had focus, Chrome treats that like keyboard focus and draws the
                  // ring, so a first click would ring the tab. Focus it as a mouse click first.
                  onMouseDown={(e) => {
                    if (e.button === 0 && !e.ctrlKey) e.currentTarget.focus({ focusVisible: false });
                  }}
                  ref={(el) => {
                    if (el) triggers.current.set(value, el);
                    else triggers.current.delete(value);
                  }}
                >
                  <span className="tab-name">{copy.draftName(draft ? draft.number : nextNumber)}</span>
                  <span className="tab-sub">
                    {draft ? copy.draftTabDate(draft.requestedAt) : copy.writingNow}
                  </span>
                </Tabs.Trigger>
              );
            })}
          </Tabs.List>

          {values.map((value) => {
            const draft = drafts.find((d) => d.id === value);
            const isWriting = value === WRITING;
            return (
              <Tabs.Content
                key={value}
                value={value}
                // The writing panel stays mounted, so a request in flight survives a tab
                // switch. Other panels keep Radix's own hidden handling.
                {...(isWriting ? { forceMount: true, hidden: selected !== WRITING } : {})}
                className={`panel tab-panel${selected === values[0] ? ' first' : ''}`}
                ref={(el) => {
                  if (el) panels.current.set(value, el);
                  else panels.current.delete(value);
                }}
              >
                <h2 className="sr-only">{copy.draftName(draft ? draft.number : nextNumber)}</h2>
                {draft && piece ? (
                  <DraftCard
                    piece={piece}
                    draft={draft}
                    canStartNext={!boxOpen && draft.id === drafts[0].id}
                    animate={fresh === draft.id}
                    onStartNext={startNext}
                    onDelete={() => setDeleting(draft)}
                  />
                ) : (
                  writingPanel
                )}
              </Tabs.Content>
            );
          })}
        </Tabs.Root>
      )}

      {deleting && (
        <ConfirmDialog
          title={copy.deleteDraftTitle(deleting.number)}
          body={copy.deleteDraftBody(deleting.number)}
          confirmLabel={copy.deleteDraft}
          onConfirm={confirmDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

