import { describe, expect, it, vi } from 'vitest';

const invoke = vi.hoisted(() => vi.fn().mockResolvedValue({ status: 'scanning' }));
vi.mock('@tauri-apps/api/core', () => ({ invoke }));
vi.mock('@/services/environment', async (original) => ({
  ...(await original<typeof import('@/services/environment')>()),
  isTauriAppPlatform: () => true,
}));
vi.mock('@/utils/misc', async (original) => ({
  ...(await original<typeof import('@/utils/misc')>()),
  getOSPlatform: () => 'windows',
}));

import { scanWordHarvestChapterAnyway } from '@/services/wordharvest';

describe('scanWordHarvestChapterAnyway', () => {
  it('asks the desktop app to stop waiting for this scan', async () => {
    await scanWordHarvestChapterAnyway('scan-1');
    expect(JSON.stringify(invoke.mock.calls[0])).toContain('scan_anyway');
    expect(JSON.stringify(invoke.mock.calls[0])).toContain('scan-1');
  });
});
