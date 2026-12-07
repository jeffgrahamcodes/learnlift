import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CURRENT_VERSION,
  STORAGE_KEY,
  _resetForTests,
  addDraft,
  createPiece,
  deleteDraft,
  deletePiece,
  draftBefore,
  getStore,
  isSaving,
  latestDraft,
  listedPieces,
  pieceStatus,
  pieceTitle,
  previousFix,
  renamePiece,
  runMigrations,
  setGrade,
  setLastGrade,
  setUnsent,
  startRevision,
  useStore,
  type Feedback,
  type Grade,
  type Piece,
} from './storage';

const feedback = (fix = 'Add a detail.'): Feedback => ({
  whatsWorking: [{ quote: 'the river', why: 'It sets the scene.' }],
  oneThingToFix: fix,
  nextStep: 'Add a sound.',
  previousFix: null,
});

const saved = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!);
const piece = (id: string) => getStore().pieces.find((p) => p.id === id)!;

function send(id: string, text: string, fix = 'Fix it.', grade: Grade = 7) {
  return addDraft(id, { text, grade, requestedAt: new Date().toISOString(), feedback: feedback(fix) });
}

beforeEach(() => {
  _resetForTests();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('named writes', () => {
  it('each change updates the store and saves it', () => {
    const id = createPiece('First words');
    expect(saved().pieces[0].unsent).toBe('First words');

    setUnsent(id, 'More words');
    expect(piece(id).unsent).toBe('More words');
    expect(saved().pieces[0].unsent).toBe('More words');

    setGrade(id, 8);
    expect(piece(id).grade).toBe(8);
    expect(saved().lastGrade).toBe(8);

    renamePiece(id, '  The river  ');
    expect(saved().pieces[0].title).toBe('The river');

    const draft = send(id, 'More words');
    expect(saved().pieces[0].drafts[0].id).toBe(draft.id);
    expect(saved().pieces[0].unsent).toBeNull();

    startRevision(id);
    expect(saved().pieces[0].unsent).toBe('More words');

    deleteDraft(id, draft.id);
    expect(saved().pieces[0].drafts).toEqual([]);

    deletePiece(id);
    expect(saved().pieces).toEqual([]);
  });

  it('adds a draft with the exact text sent and closes the box', () => {
    const id = createPiece('My text\nwith a line');
    const draft = send(id, 'My text\nwith a line');
    expect(draft.text).toBe('My text\nwith a line');
    expect(piece(id).unsent).toBeNull();
  });
});

describe('numbering (P2, plan gap 1)', () => {
  it('numbers 1, 2, 3 and never reuses a number after a delete', () => {
    const id = createPiece('a');
    expect(send(id, 'one').number).toBe(1);
    expect(send(id, 'two').number).toBe(2);
    const three = send(id, 'three');
    expect(three.number).toBe(3);
    deleteDraft(id, three.id);
    expect(send(id, 'four').number).toBe(4);
  });
});

describe('previous fix and changes view', () => {
  it('use the latest remaining earlier draft', () => {
    const id = createPiece('a');
    const one = send(id, 'one', 'Fix one.');
    const two = send(id, 'two', 'Fix two.');
    const three = send(id, 'three', 'Fix three.');
    expect(previousFix(piece(id))).toBe('Fix three.');
    expect(draftBefore(piece(id), three)?.id).toBe(two.id);

    deleteDraft(id, two.id);
    expect(draftBefore(piece(id), three)?.id).toBe(one.id);
    deleteDraft(id, three.id);
    expect(previousFix(piece(id))).toBe('Fix one.');
    expect(latestDraft(piece(id))?.id).toBe(one.id);
    expect(draftBefore(piece(id), one)).toBeNull();
  });

  it('starting a revision puts the latest draft text in the box', () => {
    const id = createPiece('a');
    send(id, 'one');
    send(id, 'two');
    startRevision(id);
    expect(piece(id).unsent).toBe('two');
  });
});

describe('titles (PC2)', () => {
  it('is "New piece" before Draft 1', () => {
    expect(pieceTitle(piece(createPiece('Some words here')))).toBe('New piece');
  });

  it('is the first six words, at most 40 characters, then …', () => {
    const id = createPiece('');
    send(id, 'Middle schoolers need more time outside during the day.');
    expect(pieceTitle(piece(id))).toBe('Middle schoolers need more time outside…');

    const long = createPiece('');
    send(long, 'Extraordinarily unbelievable circumstances surrounded everybody yesterday afternoon');
    const title = pieceTitle(piece(long));
    expect(title.endsWith('…')).toBe(true);
    expect([...title.slice(0, -1)].length).toBeLessThanOrEqual(40);
  });

  it("uses the student's own title when there is one", () => {
    const id = createPiece('');
    send(id, 'Middle schoolers need more time outside.');
    renamePiece(id, 'Recess');
    expect(pieceTitle(piece(id))).toBe('Recess');
    renamePiece(id, '   ');
    expect(pieceTitle(piece(id))).toBe('Middle schoolers need more time outside.…');
  });
});

describe('listing pieces (PC1, PC4)', () => {
  it('sorts by last worked on and hides a piece with no drafts and an empty box', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
    const older = createPiece('older');
    vi.setSystemTime(new Date('2026-12-02T10:00:00Z'));
    const newer = createPiece('newer');
    vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
    createPiece('');
    const blank = createPiece('   ');
    expect(listedPieces(getStore()).map((p) => p.id)).toEqual([newer, older]);

    vi.setSystemTime(new Date('2026-12-04T10:00:00Z'));
    setUnsent(older, 'older, now edited');
    expect(listedPieces(getStore()).map((p) => p.id)).toEqual([older, newer]);
    expect(listedPieces(getStore()).some((p) => p.id === blank)).toBe(false);
  });

  it('a piece whose only draft was deleted opens empty and is no longer listed (plan gap 2)', () => {
    const id = createPiece('text');
    const draft = send(id, 'text');
    deleteDraft(id, draft.id);
    expect(piece(id).drafts).toEqual([]);
    expect(listedPieces(getStore())).toEqual([]);
  });

  it('describes where the student is', () => {
    const id = createPiece('text');
    expect(pieceStatus(piece(id))).toEqual({ kind: 'not_sent' });
    send(id, 'text');
    send(id, 'text 2');
    send(id, 'text 3');
    send(id, 'text 4');
    expect(pieceStatus(piece(id))).toEqual({ kind: 'feedback', draft: 4 });
    startRevision(id);
    expect(pieceStatus(piece(id))).toEqual({ kind: 'writing', draft: 5 });
  });
});

describe('grade (W3)', () => {
  it('has no grade on first use, then remembers the last one picked', () => {
    expect(getStore().lastGrade).toBeNull();
    const first = createPiece('a');
    expect(piece(first).grade).toBeNull();
    setGrade(first, 6);
    expect(piece(createPiece('b')).grade).toBe(6);
    setLastGrade(8);
    expect(piece(createPiece('c')).grade).toBe(8);
  });
});

describe('browser ID (D5)', () => {
  it('is a UUID v4, made once', () => {
    const id = getStore().clientId;
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    _resetForTests();
    expect(getStore().clientId).toBe(id);
  });
});

describe('bad saved data (D3)', () => {
  function backups() {
    return Object.keys(localStorage).filter((k) => k.startsWith(`${STORAGE_KEY}:backup:`));
  }

  it('moves unreadable data to a backup key and starts empty', () => {
    localStorage.setItem(STORAGE_KEY, '{not json');
    expect(getStore().pieces).toEqual([]);
    const keys = backups();
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(/^learnlift:backup:\d+$/);
    expect(localStorage.getItem(keys[0])).toBe('{not json');
    expect(saved().version).toBe(CURRENT_VERSION);
  });

  it('moves an unknown version aside too', () => {
    const future = JSON.stringify({ version: 99, clientId: 'x', pieces: [] });
    localStorage.setItem(STORAGE_KEY, future);
    expect(getStore().pieces).toEqual([]);
    expect(localStorage.getItem(backups()[0])).toBe(future);
  });

  it('moves data of the right version but the wrong shape aside', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, pieces: 'nope' }));
    expect(getStore().pieces).toEqual([]);
    expect(backups()).toHaveLength(1);
  });
});

describe('migrations', () => {
  it('run in order up to the target version', () => {
    const order: number[] = [];
    const steps = {
      1: (d: Record<string, unknown>) => (order.push(1), { ...d, a: 1 }),
      2: (d: Record<string, unknown>) => (order.push(2), { ...d, b: (d.a as number) + 1 }),
    };
    const result = runMigrations({ version: 1 }, steps, 3);
    expect(order).toEqual([1, 2]);
    expect(result).toEqual({ version: 3, a: 1, b: 2 });
  });

  it('throws when a step is missing, so the data is backed up rather than lost', () => {
    expect(() => runMigrations({ version: 1 }, {}, 2)).toThrow();
  });
});

describe('storage failure (D4)', () => {
  it('sets the notice and keeps working in memory when a write throws', () => {
    getStore();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    expect(isSaving()).toBe(true);
    const id = createPiece('still here');
    expect(isSaving()).toBe(false);
    setUnsent(id, 'still here, and more');
    expect(piece(id).unsent).toBe('still here, and more');
  });

  it('works in memory when localStorage itself throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError');
    });
    expect(getStore().pieces).toEqual([]);
    expect(isSaving()).toBe(false);
    const id = createPiece('in memory');
    expect(piece(id).unsent).toBe('in memory');
  });
});

describe('useStore', () => {
  it('reloads the store on a storage event from another tab', () => {
    const { result } = renderHook(() => useStore());
    expect(result.current?.pieces).toEqual([]);

    const other = { ...getStore(), pieces: [{ id: 'p1' } as Piece] };
    other.pieces = [
      {
        id: 'p1',
        title: 'From the other tab',
        drafts: [],
        unsent: 'hello',
        grade: 7,
        nextDraftNumber: 1,
        createdAt: '2026-12-06T10:00:00Z',
        updatedAt: '2026-12-06T10:00:00Z',
      },
    ];
    act(() => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(other));
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
    });
    expect(result.current?.pieces[0].title).toBe('From the other tab');
  });

  it('returns the same object when nothing changed (plan risk 11)', () => {
    const { result, rerender } = renderHook(() => useStore());
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
    expect(getStore()).toBe(getStore());
    act(() => {
      createPiece('change');
    });
    expect(result.current).not.toBe(first);
  });
});
