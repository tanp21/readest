import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { WordHarvestLookupRequest } from '@/services/wordharvest';

const h = vi.hoisted(() => ({
  lookup: vi.fn(),
  learn: vi.fn(),
  addNote: vi.fn(),
}));

vi.mock('@/services/wordharvest', () => ({
  lookupWordHarvest: h.lookup,
  learnWordHarvest: h.learn,
}));

vi.mock('@/components/Popup', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import WordHarvestPopup from '@/app/reader/components/annotator/WordHarvestPopup';

const request: WordHarvestLookupRequest = {
  selection: 'gave up',
  sentence: 'She gave up after a week.',
  before: [],
  after: [],
  source: { bookKey: 'book-1', title: 'A Book', author: 'An Author', locator: 'chapter.xhtml' },
};

const renderPopup = () =>
  render(
    <WordHarvestPopup
      request={request}
      position={{ point: { x: 0, y: 0 } }}
      trianglePosition={{ point: { x: 0, y: 0 } }}
      width={320}
      height={180}
      onDismiss={() => {}}
      onAddNote={h.addNote}
    />,
  );

beforeEach(() => {
  vi.clearAllMocks();
  h.lookup.mockResolvedValue({
    lookupId: 'lookup-1',
    surfaceForm: 'gave up',
    canonicalTerm: 'give up',
    termKind: 'phrase',
    partOfSpeech: 'verb',
    definitionEn: 'stop trying',
    meaningVi: 'từ bỏ',
    examples: ['She gave up.', 'Do not give up.'],
  });
  h.learn.mockResolvedValue({ candidateId: 1, vocabularyId: 2, ankiState: 'pending' });
});

afterEach(cleanup);

describe('WordHarvest lookup actions', () => {
  it('offers four actions, preselects the suggested use and stores nothing on lookup', async () => {
    h.lookup.mockResolvedValueOnce({
      lookupId: 'lookup-1',
      surfaceForm: 'gave up',
      canonicalTerm: 'give up',
      termKind: 'phrase',
      partOfSpeech: 'verb',
      definitionEn: 'stop trying',
      meaningVi: 'từ bỏ',
      examples: [],
      use: 'productive',
    });
    renderPopup();
    const productive = await screen.findByRole('button', { name: 'Learn · speaking/writing' });
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Keep highlight',
      'Learn · recognition',
      'Learn · speaking/writing',
      'Known',
    ]);
    expect(productive.className).toContain('btn-contrast');
    expect(screen.getByRole('button', { name: 'Learn · recognition' }).className).not.toContain(
      'btn-contrast',
    );
    expect(h.learn).not.toHaveBeenCalled();
  });

  it('learns before opening the highlight note editor', async () => {
    const order: string[] = [];
    h.learn.mockImplementation(async () => {
      order.push('learn');
      return { candidateId: 1, vocabularyId: 2, ankiState: 'pending' };
    });
    h.addNote.mockImplementation(() => order.push('note'));
    renderPopup();

    fireEvent.click(await screen.findByRole('button', { name: 'Learn · recognition' }));

    await waitFor(() => expect(h.addNote).toHaveBeenCalledOnce());
    expect(h.learn).toHaveBeenCalledExactlyOnceWith('lookup-1', {
      action: 'learn',
      cardType: 'receptive',
    });
    expect(order).toEqual(['learn', 'note']);
    expect(h.addNote.mock.calls[0]?.[0]).toContain('**Definition:** stop trying');
    expect(h.addNote.mock.calls[0]?.[1]).toBe(false);
  });

  it('Learn for speaking/writing sends the productive card type', async () => {
    renderPopup();
    fireEvent.click(await screen.findByRole('button', { name: 'Learn · speaking/writing' }));
    await waitFor(() =>
      expect(h.learn).toHaveBeenCalledExactlyOnceWith('lookup-1', {
        action: 'learn',
        cardType: 'productive',
      }),
    );
  });

  it('Keep highlight keeps the word without a card and highlights it as kept', async () => {
    h.learn.mockResolvedValueOnce({ candidateId: 1, status: 'kept' });
    renderPopup();
    fireEvent.click(await screen.findByRole('button', { name: 'Keep highlight' }));
    await waitFor(() => expect(h.addNote).toHaveBeenCalledOnce());
    expect(h.learn).toHaveBeenCalledExactlyOnceWith('lookup-1', { action: 'keep' });
    expect(h.addNote.mock.calls[0]?.[1]).toBe(true);
  });

  it('Known records the meaning without opening the note editor', async () => {
    h.learn.mockResolvedValueOnce({ status: 'known' });
    renderPopup();
    fireEvent.click(await screen.findByRole('button', { name: 'Known' }));
    await screen.findByText('Marked this meaning as known.');
    expect(h.learn).toHaveBeenCalledExactlyOnceWith('lookup-1', { action: 'known' });
    expect(h.addNote).not.toHaveBeenCalled();
  });

  it('keeps the lookup open when learning fails so the user can retry', async () => {
    h.learn.mockRejectedValueOnce(new Error('WordHarvest is unavailable'));
    renderPopup();

    fireEvent.click(await screen.findByRole('button', { name: 'Learn · recognition' }));

    expect((await screen.findByRole('alert')).textContent).toContain('WordHarvest is unavailable');
    expect(h.addNote).not.toHaveBeenCalled();
    expect(
      (screen.getByRole('button', { name: 'Learn · recognition' }) as HTMLButtonElement).disabled,
    ).toBe(false);
  });
});
