import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getFeedback } from '@/lib/api';
import { copy } from '@/lib/copy';
import { _resetForTests, createPiece, getStore, setGrade, startRevision } from '@/lib/storage';
import { LivePanel, addSentDraft, feedbackOutcome } from '@/test/harness';
import { SLOW_AFTER_MS } from './WritingPanel';

vi.mock('@/lib/api', () => ({ getFeedback: vi.fn(), wake: vi.fn() }));
const mockedGetFeedback = vi.mocked(getFeedback);

function setup(text = '', grade: 6 | 7 | 8 | null = 7) {
  const id = createPiece(text);
  if (grade) setGrade(id, grade);
  const onFeedback = vi.fn();
  render(<LivePanel pieceId={id} onFeedback={onFeedback} />);
  return { id, onFeedback, box: screen.getByLabelText('Your writing') as HTMLTextAreaElement };
}

const button = () => screen.getByRole('button', { name: /Get feedback|Getting feedback/ });
const type = (box: HTMLElement, value: string) => fireEvent.change(box, { target: { value } });

beforeEach(() => {
  _resetForTests();
  mockedGetFeedback.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('counter (W2)', () => {
  it.each([
    [258, '742 characters left'],
    [999, '1 character left'],
    [1000, '0 characters left'],
    [1012, '12 characters over the limit'],
  ])('with %i characters reads "%s"', (length, expected) => {
    const { box } = setup();
    type(box, 'a'.repeat(length));
    expect(screen.getByTestId('counter')).toHaveTextContent(expected);
  });

  it('is tied to the box, with the names hint', () => {
    const { box } = setup();
    const described = box.getAttribute('aria-describedby')!.split(' ');
    expect(described.map((id) => document.getElementById(id)?.textContent)).toEqual([
      '1000 characters left',
      copy.namesHint,
    ]);
    expect(screen.getByTestId('counter')).not.toHaveAttribute('aria-live');
  });

  it('announces 100 left, 0 left and going over, and nothing on other keystrokes', () => {
    const { box } = setup();
    const said = () => screen.getByTestId('count-announcement').textContent;
    type(box, 'a'.repeat(899));
    expect(said()).toBe('');
    type(box, 'a'.repeat(900));
    expect(said()).toBe('100 characters left');
    type(box, 'a'.repeat(901));
    expect(said()).toBe('100 characters left');
    type(box, 'a'.repeat(1000));
    expect(said()).toBe('0 characters left');
    type(box, 'a'.repeat(1001));
    expect(said()).toBe('1 character over the limit');
    type(box, 'a'.repeat(1005));
    expect(said()).toBe('1 character over the limit');
    type(box, 'a'.repeat(500));
    expect(said()).toBe('1 character over the limit');
  });

  it("doesn't cut off pasted text over the limit", () => {
    const { id, box } = setup();
    type(box, 'b'.repeat(1200));
    expect(box.value).toHaveLength(1200);
    expect(getStore().pieces.find((p) => p.id === id)!.unsent).toHaveLength(1200);
  });
});

describe("Get feedback when it can't send (W4)", () => {
  it.each([
    ['empty', '', 7, copy.cantSendEmpty],
    ['only spaces', '   \n ', 7, copy.cantSendEmpty],
    ['no grade', 'My paragraph.', null, copy.cantSendNoGrade],
    ['too long', 'a'.repeat(1001), 7, copy.cantSendTooLong],
  ] as const)('is aria-disabled with the right hint when %s', (_name, text, grade, hint) => {
    setup(text, grade);
    const send = button();
    expect(send).toHaveAttribute('aria-disabled', 'true');
    expect(send).not.toBeDisabled();
    const hintEl = document.getElementById(send.getAttribute('aria-describedby')!);
    expect(hintEl).toHaveTextContent(hint);
    send.focus();
    expect(send).toHaveFocus();
    fireEvent.click(send);
    expect(mockedGetFeedback).not.toHaveBeenCalled();
  });

  it('is ready with text and a grade', () => {
    setup('My paragraph.');
    expect(button()).toHaveAttribute('aria-disabled', 'false');
    expect(button()).not.toHaveAttribute('aria-describedby');
  });
});

describe('waiting (E2)', () => {
  it('reads Getting feedback…, makes the box read-only, sends once and says the coach is reading', async () => {
    vi.useFakeTimers();
    mockedGetFeedback.mockReturnValue(new Promise(() => {}));
    const { box } = setup('My paragraph.');
    fireEvent.click(button());
    fireEvent.click(button());
    fireEvent.click(button());
    expect(mockedGetFeedback).toHaveBeenCalledTimes(1);
    expect(button()).toHaveTextContent('Getting feedback…');
    expect(button()).toHaveAttribute('aria-disabled', 'true');
    expect(box).toHaveAttribute('readonly');
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(copy.waiting);
    expect(status).not.toHaveTextContent(copy.waitingLong);

    act(() => vi.advanceTimersByTime(SLOW_AFTER_MS - 1));
    expect(status).not.toHaveTextContent(copy.waitingLong);
    act(() => vi.advanceTimersByTime(1));
    expect(status).toHaveTextContent(copy.waiting);
    expect(status).toHaveTextContent(copy.waitingLong);
  });

  it('sends the text, grade, previous fix and browser ID', async () => {
    mockedGetFeedback.mockResolvedValue(feedbackOutcome(2));
    const id = createPiece('First draft.');
    setGrade(id, 8);
    addSentDraft(id, 'First draft.', 1);
    startRevision(id);
    render(<LivePanel pieceId={id} onFeedback={vi.fn()} />);
    await act(async () => fireEvent.click(button()));
    expect(mockedGetFeedback).toHaveBeenCalledWith({
      text: 'First draft.',
      grade: 7,
      previousFix: 'Fix from draft 1.',
      clientId: getStore().clientId,
    });
  });
});

describe('errors (E4)', () => {
  it('keeps the text, shows the message, moves focus to it, and the next press works', async () => {
    mockedGetFeedback.mockResolvedValueOnce({ outcome: 'coach_unavailable' });
    const { box, onFeedback } = setup('My paragraph about the river.');
    await act(async () => fireEvent.click(button()));

    const message = screen.getByTestId('message');
    expect(message).toHaveTextContent(copy.messages.coach_unavailable);
    expect(message).toHaveFocus();
    expect(box.value).toBe('My paragraph about the river.');
    expect(box).not.toHaveAttribute('readonly');
    expect(button()).toHaveTextContent('Get feedback');

    mockedGetFeedback.mockResolvedValueOnce(feedbackOutcome(1));
    await act(async () => fireEvent.click(button()));
    expect(mockedGetFeedback).toHaveBeenCalledTimes(2);
    expect(onFeedback).toHaveBeenCalledTimes(1);
    expect(onFeedback.mock.calls[0][0]).toMatchObject({
      number: 1,
      text: 'My paragraph about the river.',
      grade: 7,
    });
  });

  it.each(['slow_down', 'daily_limit', 'flagged', 'self_harm', 'concern', 'not_writing', 'write_for_me'] as const)(
    'shows the %s message and adds no draft',
    async (outcome) => {
      mockedGetFeedback.mockResolvedValueOnce({ outcome });
      const { id, onFeedback } = setup('My paragraph.');
      await act(async () => fireEvent.click(button()));
      expect(screen.getByTestId('message')).toHaveAttribute('data-code', outcome);
      expect(onFeedback).not.toHaveBeenCalled();
      const piece = getStore().pieces.find((p) => p.id === id)!;
      expect(piece.drafts).toEqual([]);
      expect(piece.unsent).toBe('My paragraph.');
    },
  );
});

describe('revising (P5)', () => {
  it("shows the last draft's fix and next step above the box from Draft 2 on", () => {
    const id = createPiece('First draft.');
    setGrade(id, 7);
    addSentDraft(id, 'First draft.', 1);
    startRevision(id);
    render(<LivePanel pieceId={id} onFeedback={vi.fn()} />);
    const fixLabel = screen.getByText('One thing to fix from Draft 1');
    const nextLabel = screen.getByText('A next step from Draft 1');
    const box = screen.getByLabelText('Your writing');
    expect(screen.getByText('Fix from draft 1.')).toBeInTheDocument();
    expect(screen.getByText('Next step from draft 1.')).toBeInTheDocument();
    expect(fixLabel.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(nextLabel.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect((box as HTMLTextAreaElement).value).toBe('First draft.');
  });

  it('shows no carried fix on Draft 1', () => {
    setup('Draft one');
    expect(screen.queryByText(/One thing to fix from/)).toBeNull();
  });
});
