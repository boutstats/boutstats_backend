import { startCanonicalFixtureServer } from '../src/fixtures/canonical-fixture-server.js';
import { fetchCanonicalHtmlPage } from '../src/contract/html.js';
import { boutIdentityKey } from '../src/contract/identity.js';
import { importRawBouts } from '../src/contract/pipeline.js';
import { CanonicalInMemoryStore } from '../src/contract/store.js';
import { SYNTHETIC_CONTRACT_SOURCE } from '../src/contract/version.js';

describe('canonical HTML pipeline (e2e)', () => {
  it('fetches synthetic HTML through Cheerio into the canonical store', async () => {
    const fixture = await startCanonicalFixtureServer();
    const store = new CanonicalInMemoryStore();
    const retrievedAt = '2026-01-12T10:00:00.000Z';

    try {
      store.startRun('run-html-1', SYNTHETIC_CONTRACT_SOURCE);
      const insertedRaw = await fetchCanonicalHtmlPage(
        `${fixture.baseUrl}/canonical/results`,
        { retrievedAt, importRunId: 'run-html-1' },
      );
      const inserted = importRawBouts(store, insertedRaw);
      store.finishRun('run-html-1', 'completed');

      expect(insertedRaw[0]?.rawPayload.boutId).toBe('SYN-HTML-001');
      expect(inserted.summary.inserted).toBe(1);
      expect(store.size()).toBe(1);
      expect(store.list()[0]?.identityKey).toBe(
        boutIdentityKey(SYNTHETIC_CONTRACT_SOURCE, 'SYN-HTML-001'),
      );
      expect(store.list()[0]?.weightClass.raw).toBe('106 lb');

      store.startRun('run-html-2', SYNTHETIC_CONTRACT_SOURCE);
      const reimportRaw = await fetchCanonicalHtmlPage(
        `${fixture.baseUrl}/canonical/results-reimport`,
        { retrievedAt, importRunId: 'run-html-2' },
      );
      const reimport = importRawBouts(store, reimportRaw);
      store.finishRun('run-html-2', 'completed');

      expect(reimportRaw[0]?.weightClass).toBe('106 lbs');
      expect(reimport.summary.duplicates).toBe(1);
      expect(store.size()).toBe(1);
      expect(store.list()[0]?.version).toBe(1);

      store.startRun('run-html-3', SYNTHETIC_CONTRACT_SOURCE);
      const correctedRaw = await fetchCanonicalHtmlPage(
        `${fixture.baseUrl}/canonical/results-corrected`,
        { retrievedAt, importRunId: 'run-html-3' },
      );
      const corrected = importRawBouts(store, correctedRaw);
      store.finishRun('run-html-3', 'completed');

      expect(corrected.summary.corrections).toBe(1);
      expect(store.list()[0]?.winnerExternalId).toBe('SYN-ATH-002');
      expect(store.list()[0]?.version).toBe(2);

      store.startRun('run-html-4', SYNTHETIC_CONTRACT_SOURCE);
      const ambiguousRaw = await fetchCanonicalHtmlPage(
        `${fixture.baseUrl}/canonical/ambiguous`,
        { retrievedAt, importRunId: 'run-html-4' },
      );
      const ambiguous = importRawBouts(store, ambiguousRaw);
      store.finishRun('run-html-4', 'completed');

      expect(ambiguous.records[0]?.disposition).toBe('quarantine');
      if (ambiguous.records[0]?.disposition !== 'quarantine') return;
      expect(ambiguous.records[0].reasons).toContain('ambiguous_winner');
      expect(ambiguous.summary.quarantined).toBe(1);
      expect(store.size()).toBe(1);
    } finally {
      await fixture.close();
    }
  });
});
