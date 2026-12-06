import { diffWords } from 'diff';
import { Fragment, type ReactNode } from 'react';
import { copy } from '@/lib/copy';

/** Word-level changes since the draft before (P4). Additions and removals are marked with
 *  <ins> and <del> and screen-reader text, so color is never the only signal. */
export default function DraftChanges({
  before,
  after,
  beforeNumber,
}: {
  before: string;
  after: string;
  beforeNumber: number;
}) {
  const nodes: ReactNode[] = [];
  // Whether the last thing written out was a <del>, with no space after it
  let lastWasRemoval = false;

  diffWords(before, after).forEach((part, i) => {
    if (!part.added && !part.removed) {
      nodes.push(<Fragment key={i}>{part.value}</Fragment>);
      lastWasRemoval = false;
      return;
    }
    // Whitespace-only changes are ignored. Otherwise the spaces around the words stay
    // outside the mark, so highlights and strikethroughs cover only the words.
    const [, lead, words, trail] = part.value.match(/^(\s*)([\s\S]*?)(\s*)$/)!;
    if (!words) {
      if (part.added) nodes.push(<Fragment key={i}>{part.value}</Fragment>);
      lastWasRemoval = false;
      return;
    }
    if (lead) nodes.push(<Fragment key={`${i}-lead`}>{lead}</Fragment>);
    if (part.removed) {
      nodes.push(
        <del key={i}>
          <span className="sr-only">{copy.removed}</span>
          {words}
        </del>,
      );
    } else {
      nodes.push(
        // An addition right after a removal gets a gap so the two words don't run together
        <ins key={i} className={lastWasRemoval && !lead ? 'after-del' : undefined}>
          <span className="sr-only">{copy.added}</span>
          {words}
        </ins>,
      );
    }
    if (trail) nodes.push(<Fragment key={`${i}-trail`}>{trail}</Fragment>);
    lastWasRemoval = Boolean(part.removed) && !trail;
  });

  return (
    <>
      <p className="mb-2 text-base text-quiet">{copy.changesKey(beforeNumber)}</p>
      <p className="writing-text" data-testid="changes">
        {nodes}
      </p>
    </>
  );
}
