import type { BookNote } from '@/types/book';

// These colors are outside Readest's standard red/yellow/green/blue/violet palette.
export const WORDHARVEST_SUGGESTED_COLOR = '#E5C07B';
export const WORDHARVEST_LEARNING_COLOR = '#82C7BE';
/** Looked-up words kept as highlights, without a card. */
export const WORDHARVEST_KEPT_COLOR = '#C9B5A7';
const LEGACY_SCAN_COLOR = '#80CBC4';
// Before kept words took the grey-beige, suggestions used it and kept words a lavender.
const PREVIOUS_SUGGESTED_COLOR = '#C9B5A7';
const PREVIOUS_KEPT_COLOR = '#B9B4CF';

const statusColor = (status: string | undefined) =>
  status === 'suggested'
    ? WORDHARVEST_SUGGESTED_COLOR
    : status === 'kept'
      ? WORDHARVEST_KEPT_COLOR
      : WORDHARVEST_LEARNING_COLOR;

/** The current color for a note still carrying a previous WordHarvest color, if any. */
const upgradedColor = (note: BookNote): string | undefined => {
  const color = note.color?.toUpperCase();
  if (color === PREVIOUS_KEPT_COLOR) return WORDHARVEST_KEPT_COLOR;
  if (!note.wordHarvest) return undefined;
  if (color === LEGACY_SCAN_COLOR) return statusColor(note.wordHarvest.status);
  if (color === PREVIOUS_SUGGESTED_COLOR && note.wordHarvest.status === 'suggested')
    return WORDHARVEST_SUGGESTED_COLOR;
  return undefined;
};

export const markWordHarvestNoteLearning = (note: BookNote, updatedAt: number): BookNote => ({
  ...note,
  color: WORDHARVEST_LEARNING_COLOR,
  wordHarvest: note.wordHarvest ? { ...note.wordHarvest, status: 'learning' } : undefined,
  updatedAt,
});

export const applyWordHarvestLearningDecisions = (
  notes: BookNote[],
  decisions: Array<{ term: string; context: string; senseKey: string; decision: string }>,
  updatedAt: number,
): { notes: BookNote[]; changed: Array<{ before: BookNote; after: BookNote }> } => {
  const learned = new Set(
    decisions
      .filter((item) => item.decision === 'learning')
      .map((item) => `${item.term}\n${item.context}\n${item.senseKey}`),
  );
  const changed: Array<{ before: BookNote; after: BookNote }> = [];
  const updated = notes.map((note) => {
    const metadata = note.wordHarvest;
    if (
      note.deletedAt ||
      metadata?.status !== 'suggested' ||
      !learned.has(`${metadata.term}\n${metadata.context}\n${metadata.senseKey ?? ''}`)
    )
      return note;
    const after = markWordHarvestNoteLearning(note, updatedAt);
    changed.push({ before: note, after });
    return after;
  });
  return { notes: updated, changed };
};

/**
 * Recolor notes still carrying a previous WordHarvest color: legacy single-color
 * scan notes, and the suggested/kept colors before kept words took the
 * grey-beige. Colors the reader chose are left alone.
 */
export const upgradeLegacyWordHarvestColors = (
  notes: BookNote[],
  updatedAt: number,
): { notes: BookNote[]; changed: Array<{ before: BookNote; after: BookNote }> } => {
  const changed: Array<{ before: BookNote; after: BookNote }> = [];
  const upgraded = notes.map((note) => {
    const color = note.deletedAt ? undefined : upgradedColor(note);
    if (!color) return note;
    const after = { ...note, color, updatedAt };
    changed.push({ before: note, after });
    return after;
  });
  return { notes: upgraded, changed };
};
