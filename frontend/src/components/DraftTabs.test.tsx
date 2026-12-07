import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getFeedback, type Outcome } from '@/lib/api';
import { _resetForTests, createPiece, getStore, setGrade, startRevision } from '@/lib/storage';
import { LiveTabs, addSentDraft, feedbackOutcome } from '@/test/harness';

vi.mock('@/lib/api', () => ({ getFeedback: vi.fn(), wake: vi.fn() }));
const mockedGetFeedback = vi.mocked(getFeedback);

const tabNames = () => screen.getAllByRole('tab').map((t) => t.querySelector('.tab-name')!.textContent);
const selectedTab = () => screen.getAllByRole('tab').find((t) => t.getAttribute('aria-selected') === 'true')!;
const piece = (id: string) => getStore().pieces.find((p) => p.id === id)!;

function pieceWith(drafts: number, boxOpen: boolean) {
  const id = createPiece('Draft text');
  setGrade(id, 7);
  for (let n = 1; n <= drafts; n++) addSentDraft(id, `Draft ${n} words here.`, n);
  if (boxOpen) startRevision(id);
  render(<LiveTabs pieceId={id} />);
  return id;
}

beforeEach(() => {
  _resetForTests();
  mockedGetFeedback.mockReset();
});

describe('DraftTabs', () => {
  it('lists drafts newest first in a tablist labeled Drafts', () => {
    pieceWith(3, false);
    expect(screen.getByRole('tablist', { name: 'Drafts' })).toBeInTheDocument();
    expect(tabNames()).toEqual(['Draft 3', 'Draft 2', 'Draft 1']);
  });

  it('selects the writing tab on load when the box is open', () => {
    pieceWith(2, true);
    expect(tabNames()).toEqual(['Draft 3', 'Draft 2', 'Draft 1']);
    expect(selectedTab()).toHaveTextContent('Draft 3Writing now');
    expect(screen.getByLabelText('Your writing')).toBeVisible();
  });

  it("selects the newest draft's tab on load when the box is closed", () => {
    pieceWith(2, false);
    expect(selectedTab()).toHaveTextContent('Draft 2');
    expect(selectedTab()).not.toHaveTextContent('Writing now');
  });

  it('has no tabs before Draft 1, only the box under a visible heading', () => {
    pieceWith(0, false);
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'Draft 1' })).toBeVisible();
  });

  it("turns the writing tab into the new draft's tab after feedback, focuses it and announces it", async () => {
    const user = userEvent.setup();
    mockedGetFeedback.mockResolvedValue(feedbackOutcome(3));
    const id = pieceWith(2, true);
    await user.click(screen.getByRole('button', { name: 'Get feedback' }));

    expect(tabNames()).toEqual(['Draft 3', 'Draft 2', 'Draft 1']);
    const tab = selectedTab();
    expect(tab).not.toHaveTextContent('Writing now');
    expect(tab.querySelector('.tab-sub')!.textContent).toMatch(/^[A-Z][a-z]{2} \d{1,2}, \d{1,2}:\d{2} [AP]M$/);
    const panel = screen.getByRole('tabpanel');
    expect(panel).toHaveFocus();
    expect(panel).toHaveAttribute('aria-labelledby', tab.id);
    expect(within(panel).getByText('Fix from draft 3.')).toBeInTheDocument();
    expect(screen.getByTestId('ready')).toHaveTextContent('Feedback on Draft 3 is ready.');
    expect(screen.getByTestId('ready')).toHaveAttribute('role', 'status');
    expect(piece(id).unsent).toBeNull();
  });

  it('shows Start Draft N only on the newest draft with the box closed', async () => {
    const user = userEvent.setup();
    pieceWith(2, false);
    expect(screen.getByRole('button', { name: 'Start Draft 3' })).toBeInTheDocument();
    await user.click(screen.getAllByRole('tab')[1]);
    expect(screen.queryByRole('button', { name: /Start Draft/ })).toBeNull();
  });

  it('Start Draft N adds the Writing now tab first, selects it and focuses the box', async () => {
    const user = userEvent.setup();
    pieceWith(2, false);
    await user.click(screen.getByRole('button', { name: 'Start Draft 3' }));
    expect(screen.getAllByRole('tab')[0]).toHaveTextContent('Draft 3Writing now');
    expect(selectedTab()).toBe(screen.getAllByRole('tab')[0]);
    const box = screen.getByLabelText('Your writing') as HTMLTextAreaElement;
    expect(box).toHaveFocus();
    expect(box.value).toBe('Draft 2 words here.');
    expect(screen.queryByRole('button', { name: /Start Draft/ })).toBeNull();
  });

  async function deleteSelected(user: ReturnType<typeof userEvent.setup>) {
    await user.click(within(screen.getByRole('tabpanel')).getByRole('button', { name: 'Delete draft' }));
    const dialog = screen.getByRole('dialog');
    await act(async () => {
      await user.click(within(dialog).getByRole('button', { name: 'Delete draft' }));
    });
  }

  it('after a delete, selects and focuses the next older draft', async () => {
    const user = userEvent.setup();
    pieceWith(3, false);
    await deleteSelected(user);
    expect(tabNames()).toEqual(['Draft 2', 'Draft 1']);
    expect(selectedTab()).toHaveTextContent('Draft 2');
    expect(selectedTab()).toHaveFocus();
  });

  it('after deleting the oldest, selects and focuses the one before it', async () => {
    const user = userEvent.setup();
    pieceWith(3, false);
    await user.click(screen.getAllByRole('tab')[2]);
    await deleteSelected(user);
    expect(tabNames()).toEqual(['Draft 3', 'Draft 2']);
    expect(selectedTab()).toHaveTextContent('Draft 2');
    expect(selectedTab()).toHaveFocus();
  });

  it('with no drafts left, focus goes to the H1', async () => {
    const user = userEvent.setup();
    pieceWith(1, false);
    await deleteSelected(user);
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
    expect(screen.getByLabelText('Your writing')).toHaveValue('');
  });

  it('a request in flight still blocks a second one after the last draft is deleted (E2)', async () => {
    // With no drafts left the box moves out of the tabs, so this checks the waiting state
    // survives the move
    const user = userEvent.setup();
    let answer!: (outcome: Outcome) => void;
    mockedGetFeedback.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const id = pieceWith(1, true);
    await user.click(screen.getByRole('button', { name: 'Get feedback' }));
    await user.click(screen.getByRole('tab', { name: /Draft 1/ }));
    await deleteSelected(user);

    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.getByLabelText('Your writing')).toHaveAttribute('readonly');
    const button = screen.getByRole('button', { name: 'Getting feedback…' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    await user.click(button);
    expect(mockedGetFeedback).toHaveBeenCalledTimes(1);

    await act(async () => answer(feedbackOutcome(2)));
    expect(tabNames()).toEqual(['Draft 2']);
    expect(piece(id).drafts).toHaveLength(1);
  });

  it('Keep it leaves the draft', async () => {
    const user = userEvent.setup();
    pieceWith(2, false);
    await user.click(within(screen.getByRole('tabpanel')).getByRole('button', { name: 'Delete draft' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Delete Draft 2?');
    expect(dialog).toHaveTextContent('This deletes Draft 2 and its feedback from this browser.');
    await user.click(within(dialog).getByRole('button', { name: 'Keep it' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(tabNames()).toEqual(['Draft 2', 'Draft 1']);
  });

  it('shows changes on Draft 2 and plain writing on Draft 1', async () => {
    const user = userEvent.setup();
    pieceWith(2, false);
    expect(within(screen.getByRole('tabpanel')).getByText(/Changes since Draft 1/)).toBeInTheDocument();
    await user.click(screen.getAllByRole('tab')[1]);
    expect(within(screen.getByRole('tabpanel')).queryByText(/Changes since/)).toBeNull();
    expect(within(screen.getByRole('tabpanel')).getByText('Fix from draft 1.')).toBeInTheDocument();
  });
});
