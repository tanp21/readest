import { invoke } from '@tauri-apps/api/core';
import { isTauriAppPlatform } from '@/services/environment';
import { getOSPlatform } from '@/utils/misc';

export const wordHarvestAvailable = () =>
  isTauriAppPlatform() &&
  typeof navigator !== 'undefined' &&
  ['windows', 'linux'].includes(getOSPlatform());

export interface WordHarvestSource {
  bookKey: string;
  title: string;
  author: string;
  locator: string;
}

export interface WordHarvestLookupRequest {
  selection: string;
  sentence: string;
  occurrenceIndex?: number;
  before: string[];
  after: string[];
  source: WordHarvestSource;
}

export interface WordHarvestLookupResult {
  lookupId: string;
  surfaceForm: string;
  canonicalTerm: string;
  termKind: string;
  partOfSpeech: string;
  definitionEn: string;
  meaningVi: string;
  examples: string[];
  /** Suggested learning use; preselects one Learn action. */
  use?: 'productive' | 'receptive' | '';
}

export interface WordHarvestLearnResult {
  candidateId?: number;
  vocabularyId?: number;
  ankiState?: 'pending' | 'synced' | 'error';
  status?: 'kept' | 'known';
}

/** The four lookup actions; a lookup stores nothing until one is chosen. */
export type WordHarvestLookupAction =
  | { action: 'keep' }
  | { action: 'learn'; cardType: 'receptive' | 'productive' }
  | { action: 'known' };

export interface WordHarvestChapterSentence {
  id: string;
  text: string;
}

export interface WordHarvestChapterScanRequest {
  source: WordHarvestSource;
  chapterLabel: string;
  sentences: WordHarvestChapterSentence[];
}

export interface WordHarvestChapterOccurrence {
  sentenceId: string;
  surfaceForm: string;
  occurrenceIndex: number;
  context: string;
}

export interface WordHarvestChapterSuggestion {
  candidateId: number;
  senseKey: string;
  term: string;
  kind: string;
  partOfSpeech: string;
  definition: string;
  meaningVi: string;
  examples: string[];
  cefr: string;
  context: string;
  occurrences: WordHarvestChapterOccurrence[];
  /** kept suggestions are looked-up words shown with their own highlight. */
  decision?: string;
  use?: string;
  reason?: string;
}

export interface WordHarvestChapterScanSnapshot {
  scanId: string;
  status: 'queued' | 'scanning' | 'enriching' | 'done' | 'partial' | 'cancelled' | 'error';
  completed: number;
  total: number;
  error: string | null;
  suggestions: WordHarvestChapterSuggestion[];
  /** Device whose scan of the same chapter this one waits for. */
  waitingFor?: string;
}

async function request<T>(operation: string, body: object = {}): Promise<T> {
  if (!wordHarvestAvailable())
    throw new Error('WordHarvest integration requires Readest on Windows or Linux.');
  return invoke<T>('wordharvest_request', { operation, body });
}

export async function setWordHarvestToken(token: string): Promise<void> {
  if (!wordHarvestAvailable())
    throw new Error('WordHarvest integration requires Readest on Windows or Linux.');
  await invoke('wordharvest_set_token', { token });
}

export const pingWordHarvest = () => request<{ protocolVersion: number }>('ping');
export const lookupWordHarvest = (body: WordHarvestLookupRequest) =>
  request<WordHarvestLookupResult>('lookup', body);
export const learnWordHarvest = (
  lookupId: string,
  choice: WordHarvestLookupAction = { action: 'learn', cardType: 'receptive' },
) => request<WordHarvestLearnResult>('learn', { lookupId, ...choice });
export const startWordHarvestChapterScan = (body: WordHarvestChapterScanRequest) =>
  request<WordHarvestChapterScanSnapshot>('scan_start', body);
export const getWordHarvestChapterScan = (scanId: string) =>
  request<WordHarvestChapterScanSnapshot>('scan_status', { scanId });
export const cancelWordHarvestChapterScan = (scanId: string) =>
  request<{ status: string }>('scan_cancel', { scanId });
export const scanWordHarvestChapterAnyway = (scanId: string) =>
  request<{ status: string }>('scan_anyway', { scanId });
export const decideWordHarvestChapterCandidate = (
  term: string,
  context: string,
  action: 'learn' | 'ignore',
  senseKey?: string,
) =>
  request<{ status: string; ankiState: string }>('candidate_feedback', {
    term,
    context,
    senseKey,
    action,
  });
export const getWordHarvestCandidateStatus = (bookKey: string) =>
  request<{
    decisions: Array<{ term: string; context: string; senseKey: string; decision: string }>;
  }>('candidate_status', { bookKey });
export interface WordHarvestTranslationContext {
  sentence: string;
  before: string[];
  after: string[];
  occurrenceIndex?: number;
}

export const translateDetailedWithWordHarvest = (
  text: string,
  context?: WordHarvestTranslationContext,
) => request<{ translation: string; definitionEn?: string }>('translate', { text, ...context });

export const translateWithWordHarvest = async (text: string) => {
  const result = await translateDetailedWithWordHarvest(text);
  return result.translation;
};
