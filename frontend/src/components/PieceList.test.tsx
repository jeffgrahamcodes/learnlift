import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  _resetForTests,
  createPiece,
  getStore,
  listedPieces,
  renamePiece,
  setGrade,
  startRevision,
} from '@/lib/storage';
import { addSentDraft } from '@/test/harness';
import PieceList from './PieceList';

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

beforeEach(() => {
  _resetForTests();
  vi.useRealTimers();
});

function makePieces() {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 4, 9, 0));
  const four = createPiece('x');
  setGrade(four, 7);
  for (let n = 1; n <= 4; n++) addSentDraft(four, `Middle schoolers need more time outside ${n}.`, n);
  vi.setSystemTime(new Date(2026, 11, 5, 9, 0));
  createPiece('Not sent yet text');
  vi.setSystemTime(new Date(2026, 11, 6, 9, 0));
  const river = createPiece('x');
  for (let n = 1; n <= 2; n++) addSentDraft(river, 'The day the river froze.', n);
  startRevision(river);
  renamePiece(river, 'The day the river froze');
  vi.useRealTimers();
  return listedPieces(getStore());
}

describe('PieceList', () => {
  it('lists rows in order with where the student is and the date', () => {
    render(<PieceList pieces={makePieces()} headingRef={createRef()} />);
    const rows = within(screen.getByRole('list', { name: 'Your pieces' })).getAllByRole('listitem');
    expect(rows.map((r) => r.querySelector('a')!.textContent)).toEqual([
      'The day the river froze',
      'New piece',
      'Middle schoolers need more time outside…',
    ]);
    expect(rows.map((r) => r.querySelector('.where')!.textContent)).toEqual([
      "You're writing Draft 3",
      'Not sent yet',
      'Feedback on Draft 4',
    ]);
    expect(rows.map((r) => r.querySelector('.when')!.textContent)).toEqual(['Dec 6', 'Dec 5', 'Dec 4']);
    expect(rows[0].querySelector('a')).toHaveAttribute('href', expect.stringMatching(/^\/pieces\//));
  });

  it('Delete piece opens the dialog naming the title and the number of drafts', async () => {
    const user = userEvent.setup();
    render(<PieceList pieces={makePieces()} headingRef={createRef()} />);
    await user.click(screen.getByRole('button', { name: 'Delete piece: The day the river froze' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Delete this piece?' })).toBeInTheDocument();
    expect(dialog).toHaveTextContent(
      'This deletes "The day the river froze" and its 2 drafts and feedback from this browser. You can\'t get it back.',
    );
    expect(within(dialog).getByRole('button', { name: 'Delete piece' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Keep it' })).toHaveFocus();
  });

  it('confirming deletes the piece and focuses the heading', async () => {
    const user = userEvent.setup();
    const heading = createRef<HTMLHeadingElement>();
    const pieces = makePieces();
    render(
      <>
        <h1 ref={heading} tabIndex={-1}>
          Your writing
        </h1>
        <PieceList pieces={pieces} headingRef={heading} />
      </>,
    );
    await user.click(screen.getByRole('button', { name: 'Delete piece: New piece' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete piece' }));
    expect(listedPieces(getStore())).toHaveLength(2);
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  });
});
