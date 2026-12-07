// The browser store (spec "Browser data", D1 and D3 to D5). One localStorage key holds
// everything. Components read it through useStore() and change it only through the named
// writes below. The parsed store is cached and replaced only on a write or a `storage`
// event, so getSnapshot keeps its identity between renders (plan risk 11).

import { useSyncExternalStore } from 'react';

export type Grade = 6 | 7 | 8;
export const GRADES: Grade[] = [6, 7, 8];

export interface Strength {
  quote: string;
  why: string;
}

export interface Feedback {
  whatsWorking: Strength[];
  oneThingToFix: string;
  nextStep: string;
  previousFix: 'fixed' | 'partly' | 'not_yet' | null;
}

export interface Draft {
  id: string;
  number: number; // never reused within a piece
  text: string;
  grade: Grade;
  requestedAt: string; // ISO time Get feedback was pressed
  feedback: Feedback;
}

export interface Piece {
  id: string;
  title: string; // '' means use the derived title
  drafts: Draft[]; // oldest first in storage, shown newest first
  unsent: string | null; // the box's text; null when the box is closed
  grade: Grade | null; // last grade picked for this piece
  nextDraftNumber: number; // so numbers are never reused after a delete (plan gap 1)
  createdAt: string;
  updatedAt: string;
}

export interface Store {
  version: 1;
  clientId: string; // anonymous, for rate limiting only
  lastGrade: Grade | null;
  pieces: Piece[];
}

export const STORAGE_KEY = 'learnlift';
export const CURRENT_VERSION = 1;

type Migration = (data: Record<string, unknown>) => Record<string, unknown>;

// migrations[n] turns version n into n + 1
export const migrations: Record<number, Migration> = {};

export function runMigrations(
  data: Record<string, unknown>,
  steps: Record<number, Migration>,
  target: number,
): Record<string, unknown> {
  let current = data;
  while (typeof current.version === 'number' && current.version < target) {
    const step = steps[current.version];
    if (!step) throw new Error('No migration');
    current = { ...step(current), version: current.version + 1 };
  }
  return current;
}

// ---------- Internal state ----------

let cache: Store | null = null;
let saving = true; // false once a write has failed (D4)
const listeners = new Set<() => void>();

const now = () => new Date().toISOString();

function emptyStore(): Store {
  return { version: 1, clientId: crypto.randomUUID(), lastGrade: null, pieces: [] };
}

function looksLikeStore(data: unknown): data is Store {
  if (!data || typeof data !== 'object') return false;
  const store = data as Partial<Store>;
  return (
    store.version === CURRENT_VERSION &&
    typeof store.clientId === 'string' &&
    Array.isArray(store.pieces) &&
    store.pieces.every(
      (p) => p && typeof p.id === 'string' && Array.isArray(p.drafts) && typeof p.nextDraftNumber === 'number',
    )
  );
}

function backUp(raw: string) {
  try {
    localStorage.setItem(`${STORAGE_KEY}:backup:${Date.now()}`, raw);
  } catch {
    // Nothing more we can do; the store still starts empty in memory
  }
}

function read(): Store {
  let raw: string | null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    saving = false;
    return emptyStore();
  }
  if (raw === null) {
    const fresh = emptyStore();
    persist(fresh);
    return fresh;
  }
  try {
    let data = JSON.parse(raw) as Record<string, unknown>;
    const migrate = typeof data?.version === 'number' && data.version < CURRENT_VERSION;
    if (migrate) data = runMigrations(data, migrations, CURRENT_VERSION);
    if (looksLikeStore(data)) {
      if (migrate) persist(data);
      return data;
    }
  } catch {
    // Falls through to the backup below
  }
  // Unreadable, or a version this code doesn't know: move it aside, never delete (D3)
  backUp(raw);
  const fresh = emptyStore();
  persist(fresh);
  return fresh;
}

function persist(store: Store) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    saving = false;
  }
}

function notify() {
  listeners.forEach((listener) => listener());
}

function onStorageEvent(event: StorageEvent) {
  if (event.key === STORAGE_KEY || event.key === null) {
    cache = read();
    notify();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener('storage', onStorageEvent);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener('storage', onStorageEvent);
  };
}

export function getStore(): Store {
  if (cache === null) cache = read();
  return cache;
}

export function isSaving(): boolean {
  getStore();
  return saving;
}

function write(next: Store) {
  cache = next;
  persist(next);
  notify();
}

function updatePiece(id: string, change: (piece: Piece) => Piece) {
  const store = getStore();
  write({
    ...store,
    pieces: store.pieces.map((p) => (p.id === id ? { ...change(p), updatedAt: now() } : p)),
  });
}

// ---------- Hooks ----------

export function useStore(): Store | null {
  return useSyncExternalStore(subscribe, getStore, () => null);
}

export function useSaving(): boolean {
  return useSyncExternalStore(subscribe, isSaving, () => true);
}

// ---------- Named writes ----------

export function createPiece(unsent = ''): string {
  const store = getStore();
  const time = now();
  const piece: Piece = {
    id: crypto.randomUUID(),
    title: '',
    drafts: [],
    unsent,
    grade: store.lastGrade,
    nextDraftNumber: 1,
    createdAt: time,
    updatedAt: time,
  };
  write({ ...store, pieces: [...store.pieces, piece] });
  return piece.id;
}

export function setUnsent(pieceId: string, text: string) {
  updatePiece(pieceId, (p) => ({ ...p, unsent: text }));
}

export function setLastGrade(grade: Grade) {
  const store = getStore();
  write({ ...store, lastGrade: grade });
}

export function setGrade(pieceId: string, grade: Grade) {
  const store = getStore();
  write({
    ...store,
    lastGrade: grade,
    pieces: store.pieces.map((p) => (p.id === pieceId ? { ...p, grade, updatedAt: now() } : p)),
  });
}

export function renamePiece(pieceId: string, title: string) {
  updatePiece(pieceId, (p) => ({ ...p, title: title.trim() }));
}

export function startRevision(pieceId: string) {
  updatePiece(pieceId, (p) => {
    const latest = latestDraft(p);
    return { ...p, unsent: latest ? latest.text : '' };
  });
}

export function addDraft(
  pieceId: string,
  draft: Omit<Draft, 'id' | 'number'>,
): Draft {
  const piece = getStore().pieces.find((p) => p.id === pieceId);
  if (!piece) throw new Error('No such piece');
  const added: Draft = { ...draft, id: crypto.randomUUID(), number: piece.nextDraftNumber };
  updatePiece(pieceId, (p) => ({
    ...p,
    drafts: [...p.drafts, added],
    nextDraftNumber: p.nextDraftNumber + 1,
    unsent: null,
    grade: draft.grade,
  }));
  return added;
}

export function deleteDraft(pieceId: string, draftId: string) {
  updatePiece(pieceId, (p) => ({ ...p, drafts: p.drafts.filter((d) => d.id !== draftId) }));
}

export function deletePiece(pieceId: string) {
  const store = getStore();
  write({ ...store, pieces: store.pieces.filter((p) => p.id !== pieceId) });
}

// ---------- Derived values ----------

export function latestDraft(piece: Piece): Draft | null {
  return piece.drafts.reduce<Draft | null>(
    (latest, d) => (latest === null || d.number > latest.number ? d : latest),
    null,
  );
}

/** The latest remaining draft before this one, for the changes view. */
export function draftBefore(piece: Piece, draft: Draft): Draft | null {
  return piece.drafts.reduce<Draft | null>(
    (best, d) =>
      d.number < draft.number && (best === null || d.number > best.number) ? d : best,
    null,
  );
}

/** The fix sent with the next request: the latest remaining draft's. */
export function previousFix(piece: Piece): string | null {
  return latestDraft(piece)?.feedback.oneThingToFix ?? null;
}

export function isBoxOpen(piece: Piece): boolean {
  return piece.drafts.length === 0 || piece.unsent !== null;
}

export function pieceTitle(piece: Piece): string {
  if (piece.title) return piece.title;
  const first = piece.drafts.reduce<Draft | null>(
    (oldest, d) => (oldest === null || d.number < oldest.number ? d : oldest),
    null,
  );
  if (!first) return 'New piece';
  const words = first.text.split(/\s+/).filter(Boolean).slice(0, 6).join(' ');
  return [...words].slice(0, 40).join('').trimEnd() + '…';
}

/** Pieces for home: most recently worked on first, without empty ones (PC1, PC4). */
export function listedPieces(store: Store): Piece[] {
  return store.pieces
    .filter((p) => p.drafts.length > 0 || (p.unsent ?? '').trim() !== '')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export type PieceStatus =
  | { kind: 'writing'; draft: number }
  | { kind: 'feedback'; draft: number }
  | { kind: 'not_sent' };

export function pieceStatus(piece: Piece): PieceStatus {
  const latest = latestDraft(piece);
  if (!latest) return { kind: 'not_sent' };
  if (piece.unsent !== null) return { kind: 'writing', draft: piece.nextDraftNumber };
  return { kind: 'feedback', draft: latest.number };
}

// ---------- Tests only ----------

export function _resetForTests() {
  cache = null;
  saving = true;
  listeners.clear();
  window.removeEventListener('storage', onStorageEvent);
}
