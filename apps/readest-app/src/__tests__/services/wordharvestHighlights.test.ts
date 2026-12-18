import { describe, expect, it } from 'vitest';
import type { BookNote } from '@/types/book';
import {
  applyWordHarvestLearningDecisions,
  markWordHarvestNoteLearning,
  upgradeLegacyWordHarvestColors,
  WORDHARVEST_KEPT_COLOR,
  WORDHARVEST_LEARNING_COLOR,
  WORDHARVEST_SUGGESTED_COLOR,
} from '@/services/wordharvestHighlights';

const note = (
  id: string,
  status: 'suggested' | 'learning' | 'kept',
  color = '#80CBC4',
): BookNote => ({
  id,
  type: 'annotation',
  cfi: `epubcfi(/6/2!/${id})`,
  text: 'gave up',
  note: '**Definition:** stop trying',
  style: 'highlight',
  color,
  wordHarvest: { term: 'give up', context: 'She gave up.', status },
  createdAt: 1,
  updatedAt: 1,
});

describe('WordHarvest scan highlight colors', () => {
  it('upgrades existing pending and learned scan notes while preserving custom colors', () => {
    const pending = note('1', 'suggested');
    const learned = note('2', 'learning');
    const custom = note('3', 'suggested', '#CBA6F7');
    const { notes, changed } = upgradeLegacyWordHarvestColors([pending, learned, custom], 5);

    expect(notes.map((item) => item.color)).toEqual([
      WORDHARVEST_SUGGESTED_COLOR,
      WORDHARVEST_LEARNING_COLOR,
      '#CBA6F7',
    ]);
    expect(notes.map((item) => item.updatedAt)).toEqual([5, 5, 1]);
    expect(changed).toHaveLength(2);
    expect(notes[0]?.note).toBe(pending.note);
    expect(notes[0]?.wordHarvest?.context).toBe(pending.wordHarvest?.context);
  });

  it('uses the grey-beige for kept words and a separate color for suggestions', () => {
    expect(WORDHARVEST_KEPT_COLOR).toBe('#C9B5A7');
    expect(WORDHARVEST_SUGGESTED_COLOR).toBe('#E5C07B');
  });

  it('moves highlights from the previous suggested and kept colors by status', () => {
    const suggested = note('1', 'suggested', '#C9B5A7');
    const kept = note('2', 'kept', '#B9B4CF');
    const plainKept = { ...note('3', 'kept', '#B9B4CF'), wordHarvest: undefined };
    const alreadyKept = note('4', 'kept', '#C9B5A7');
    const custom = note('5', 'suggested', '#CBA6F7');
    const { notes, changed } = upgradeLegacyWordHarvestColors(
      [suggested, kept, plainKept, alreadyKept, custom],
      7,
    );

    expect(notes.map((item) => item.color)).toEqual([
      WORDHARVEST_SUGGESTED_COLOR,
      WORDHARVEST_KEPT_COLOR,
      WORDHARVEST_KEPT_COLOR,
      WORDHARVEST_KEPT_COLOR,
      '#CBA6F7',
    ]);
    expect(changed.map(({ after }) => after.id)).toEqual(['1', '2', '3']);
    expect(upgradeLegacyWordHarvestColors(notes, 8).changed).toHaveLength(0);
  });

  it('sets the learning color and status without replacing note content or its anchor', () => {
    const pending = note('1', 'suggested', WORDHARVEST_SUGGESTED_COLOR);
    const learned = markWordHarvestNoteLearning(pending, 10);

    expect(learned.color).toBe(WORDHARVEST_LEARNING_COLOR);
    expect(learned.wordHarvest?.status).toBe('learning');
    expect(learned.updatedAt).toBe(10);
    expect(learned.id).toBe(pending.id);
    expect(learned.cfi).toBe(pending.cfi);
    expect(learned.note).toBe(pending.note);
  });

  it('applies an Inbox Learn to every matching book highlight and keeps other senses intact', () => {
    const first = {
      ...note('1', 'suggested'),
      wordHarvest: {
        term: 'give up',
        context: 'She gave up.',
        senseKey: 'sense-a',
        status: 'suggested' as const,
      },
    };
    const second = { ...first, id: '2', cfi: 'epubcfi(/6/4)' };
    const otherSense = {
      ...first,
      id: '3',
      wordHarvest: { ...first.wordHarvest, senseKey: 'sense-b' },
    };
    const { notes, changed } = applyWordHarvestLearningDecisions(
      [first, second, otherSense],
      [{ term: 'give up', context: 'She gave up.', senseKey: 'sense-a', decision: 'learning' }],
      10,
    );
    expect(changed).toHaveLength(2);
    expect(notes.map((item) => item.wordHarvest?.status)).toEqual([
      'learning',
      'learning',
      'suggested',
    ]);
    expect(notes[0]?.color).toBe(WORDHARVEST_LEARNING_COLOR);
    expect(notes[0]?.note).toBe(first.note);
    expect(notes[1]?.cfi).toBe(second.cfi);
  });
});
