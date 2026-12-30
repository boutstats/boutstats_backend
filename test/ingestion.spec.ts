import { startFixtureServer } from '../src/fixtures/fixture-server.js';
import { crawlWithCheerioFetch } from '../src/ingestion/cheerio-fetch.adapter.js';
import { crawlWithCrawleeCheerio } from '../src/ingestion/crawlee.adapter.js';
import { extractResultsPage } from '../src/ingestion/html-extractor.js';
import { InMemoryBoutStore } from '../src/ingestion/in-memory-store.js';
import {
  compareLibraries,
  compareLibrariesIsolated,
} from '../src/ingestion/library-compare.js';
import { SYNTHETIC_PAGES } from '../src/fixtures/synthetic-pages.js';

describe('synthetic ingestion', () => {
  it('extracts structured bouts from synthetic HTML', () => {
    const page = extractResultsPage(
      SYNTHETIC_PAGES.page1,
      'http://127.0.0.1/results',
    );

    expect(page.complete).toHaveLength(2);
    expect(page.complete[0]?.boutId).toBe('SYN-BOUT-001');
    expect(page.nextUrl).toBe('http://127.0.0.1/results?page=2');
  });

  it('records missing required fields without inventing values', () => {
    const page = extractResultsPage(
      SYNTHETIC_PAGES.page2,
      'http://127.0.0.1/results?page=2',
    );

    expect(page.complete.map((bout) => bout.boutId)).toEqual(['SYN-BOUT-003']);
    expect(page.incomplete).toHaveLength(1);
    expect(page.incomplete[0]?.boutId).toBe('SYN-BOUT-004');
    expect(page.incomplete[0]?.missingFields).toContain('winner');
  });

  it('quarantines ambiguous names instead of merging them', () => {
    const page = extractResultsPage(
      SYNTHETIC_PAGES.ambiguous,
      'http://127.0.0.1/ambiguous',
    );

    expect(page.complete).toHaveLength(0);
    expect(page.ambiguous.length).toBeGreaterThan(0);
    expect(page.ambiguous[0]?.athleteName).toBe('Taylor Kim');
  });

  it('follows pagination with Cheerio + Fetch', async () => {
    const fixture = await startFixtureServer();
    try {
      const result = await crawlWithCheerioFetch({
        startUrl: `${fixture.baseUrl}/results`,
      });
      expect(result.pagesVisited).toHaveLength(2);
      expect(result.extracted.flatMap((page) => page.complete)).toHaveLength(3);
    } finally {
      await fixture.close();
    }
  });

  it('follows pagination with Crawlee CheerioCrawler', async () => {
    const fixture = await startFixtureServer();
    try {
      const result = await crawlWithCrawleeCheerio({
        startUrl: `${fixture.baseUrl}/results`,
      });
      expect(result.pagesVisited.length).toBeGreaterThanOrEqual(2);
      expect(result.extracted.flatMap((page) => page.complete)).toHaveLength(3);
    } finally {
      await fixture.close();
    }
  });

  it('compares both libraries on the same synthetic pages', async () => {
    const fixture = await startFixtureServer();
    try {
      const comparison = await compareLibraries(`${fixture.baseUrl}/results`);
      expect(comparison.sameCompleteBoutIds).toBe(true);
      expect(comparison.sameIncompleteCount).toBe(true);
    } finally {
      await fixture.close();
    }
  });

  it('isolates a Crawlee spawn failure from the comparison helper', async () => {
    const fixture = await startFixtureServer();
    const crawlee = await import('../src/ingestion/crawlee.adapter.js');
    const spy = vi
      .spyOn(crawlee, 'crawlWithCrawleeCheerio')
      .mockRejectedValue(new Error('spawn ps ENOENT'));
    try {
      const isolated = await compareLibrariesIsolated(
        `${fixture.baseUrl}/results`,
      );
      expect(isolated.comparison).toBeNull();
      expect(isolated.errorMessage).toBe('spawn ps ENOENT');
    } finally {
      spy.mockRestore();
      await fixture.close();
    }
  });

  it('does not create duplicates on reimport and detects corrections', async () => {
    const fixture = await startFixtureServer();
    const store = new InMemoryBoutStore();
    try {
      const first = await crawlWithCheerioFetch({
        startUrl: `${fixture.baseUrl}/results`,
      });
      const firstImport = store.importMany(
        first.extracted.flatMap((page) => page.complete),
      );
      expect(firstImport.inserted).toBe(3);
      expect(store.size()).toBe(3);

      const second = await crawlWithCheerioFetch({
        startUrl: `${fixture.baseUrl}/results`,
      });
      const secondImport = store.importMany(
        second.extracted.flatMap((page) => page.complete),
      );
      expect(secondImport.duplicates).toBe(3);
      expect(store.size()).toBe(3);

      const corrected = await crawlWithCheerioFetch({
        startUrl: `${fixture.baseUrl}/results-corrected`,
      });
      const correctionImport = store.importMany(
        corrected.extracted.flatMap((page) => page.complete),
      );
      expect(correctionImport.corrections).toBe(1);
      expect(store.size()).toBe(3);
      expect(store.listRevisions()[0]?.nextWinner).toBe('Jordan Hale');
    } finally {
      await fixture.close();
    }
  });

  it('stops Cheerio + Fetch on HTTP 403 without retrying', async () => {
    const fixture = await startFixtureServer();
    try {
      const result = await crawlWithCheerioFetch({
        startUrl: `${fixture.baseUrl}/forbidden`,
      });
      expect(result.stoppedForAccessRestriction).toBe(true);
      expect(result.pagesVisited).toEqual([`${fixture.baseUrl}/forbidden`]);
      expect(result.errors[0]?.kind).toBe('access-restricted');
    } finally {
      await fixture.close();
    }
  });

  it('stops Crawlee on HTTP 429 without retrying', async () => {
    const fixture = await startFixtureServer();
    try {
      const result = await crawlWithCrawleeCheerio({
        startUrl: `${fixture.baseUrl}/rate-limited`,
      });
      expect(result.stoppedForAccessRestriction).toBe(true);
      expect(result.errors[0]?.kind).toBe('access-restricted');
    } finally {
      await fixture.close();
    }
  });

  it('records a network error for Cheerio + Fetch', async () => {
    const fixture = await startFixtureServer();
    try {
      const result = await crawlWithCheerioFetch({
        startUrl: `${fixture.baseUrl}/network-drop`,
      });
      expect(result.errors[0]?.kind).toBe('network');
    } finally {
      await fixture.close();
    }
  });

  it('records a network error for Crawlee', async () => {
    const fixture = await startFixtureServer();
    try {
      const result = await crawlWithCrawleeCheerio({
        startUrl: `${fixture.baseUrl}/network-drop`,
      });
      expect(result.errors.length).toBeGreaterThan(0);
    } finally {
      await fixture.close();
    }
  });
});
