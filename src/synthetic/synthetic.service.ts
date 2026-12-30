import { Injectable } from '@nestjs/common';
import { startFixtureServer } from '../fixtures/fixture-server.js';
import { crawlWithCheerioFetch } from '../ingestion/cheerio-fetch.adapter.js';
import { InMemoryBoutStore } from '../ingestion/in-memory-store.js';
import { compareLibrariesIsolated } from '../ingestion/library-compare.js';
import type {
  AmbiguousRecord,
  CrawlError,
  ExtractedPage,
  IncompleteRecord,
} from '../ingestion/types.js';
import {
  emptySnapshot,
  type SyntheticRunSnapshot,
} from './synthetic.types.js';

@Injectable()
export class SyntheticService {
  private snapshot: SyntheticRunSnapshot = emptySnapshot();
  private readonly store = new InMemoryBoutStore();

  getLatest(): SyntheticRunSnapshot {
    return this.snapshot;
  }

  async runScenario(): Promise<SyntheticRunSnapshot> {
    this.store.clear();
    this.snapshot = {
      ...emptySnapshot(),
      status: 'running',
      startedAt: new Date().toISOString(),
    };

    const fixture = await startFixtureServer();
    const incomplete: IncompleteRecord[] = [];
    const ambiguous: AmbiguousRecord[] = [];
    const errors: CrawlError[] = [];
    const notes = [...this.snapshot.notes];

    try {
      const firstPass = await crawlWithCheerioFetch({
        startUrl: `${fixture.baseUrl}/results`,
      });
      this.collectPages(firstPass.extracted, incomplete, ambiguous);
      errors.push(...firstPass.errors);
      const firstImport = this.store.importMany(
        firstPass.extracted.flatMap((page) => page.complete),
      );

      const secondPass = await crawlWithCheerioFetch({
        startUrl: `${fixture.baseUrl}/results`,
      });
      const reimport = this.store.importMany(
        secondPass.extracted.flatMap((page) => page.complete),
      );

      const correctionPass = await crawlWithCheerioFetch({
        startUrl: `${fixture.baseUrl}/results-corrected`,
      });
      const correctionImport = this.store.importMany(
        correctionPass.extracted.flatMap((page) => page.complete),
      );

      const ambiguousPass = await crawlWithCheerioFetch({
        startUrl: `${fixture.baseUrl}/ambiguous`,
      });
      this.collectPages(ambiguousPass.extracted, incomplete, ambiguous);

      const restrictedPass = await crawlWithCheerioFetch({
        startUrl: `${fixture.baseUrl}/forbidden`,
      });
      errors.push(...restrictedPass.errors);

      const networkPass = await crawlWithCheerioFetch({
        startUrl: `${fixture.baseUrl}/network-drop`,
      });
      errors.push(...networkPass.errors);

      const isolatedComparison = await compareLibrariesIsolated(
        `${fixture.baseUrl}/results`,
      );
      if (isolatedComparison.errorMessage) {
        errors.push({
          url: 'local-library-comparison',
          kind: 'parse',
          message: `Library comparison failed: ${isolatedComparison.errorMessage}`,
        });
        notes.push(
          'Optional Crawlee comparison did not complete; the Cheerio + Fetch scenario continued.',
        );
      }

      notes.push(
        'Demo import uses Cheerio + Fetch against a local synthetic fixture server.',
        isolatedComparison.comparison
          ? 'Crawlee CheerioCrawler was executed on the same paginated fixtures as an isolated comparison.'
          : 'Crawlee comparison is optional and is not required for the Cheerio + Fetch scenario.',
        'Playwright was not used: synthetic pages are static HTML and do not require JavaScript.',
        'No request was sent to https://www.usawmembership.com/usaw_results.',
      );

      const comparison = isolatedComparison.comparison;
      this.snapshot = {
        dataKind: 'synthetic-test-data',
        label: 'Synthetic Test Data',
        status: restrictedPass.stoppedForAccessRestriction ? 'stopped' : 'completed',
        library: 'cheerio-fetch',
        processedCount:
          firstImport.inserted +
          firstImport.duplicates +
          incomplete.length +
          ambiguous.length,
        storedCount: this.store.size(),
        inserted: firstImport.inserted,
        duplicates: reimport.duplicates,
        corrections: correctionImport.corrections,
        records: this.store.list(),
        incomplete,
        ambiguous,
        errors,
        revisions: this.store.listRevisions(),
        comparison: comparison
          ? {
              sameCompleteBoutIds: comparison.sameCompleteBoutIds,
              sameIncompleteCount: comparison.sameIncompleteCount,
              sameAmbiguousCount: comparison.sameAmbiguousCount,
              cheerioFetchPages: comparison.cheerioFetch.pagesVisited.length,
              crawleeCheerioPages: comparison.crawleeCheerio.pagesVisited.length,
            }
          : null,
        startedAt: this.snapshot.startedAt,
        finishedAt: new Date().toISOString(),
        notes,
      };
      return this.snapshot;
    } catch (error) {
      this.snapshot = {
        ...this.snapshot,
        status: 'failed',
        errors: [
          ...errors,
          {
            url: 'local-synthetic-scenario',
            kind: 'parse',
            message:
              error instanceof Error ? error.message : 'Synthetic scenario failed',
          },
        ],
        finishedAt: new Date().toISOString(),
      };
      return this.snapshot;
    } finally {
      await fixture.close();
    }
  }

  private collectPages(
    pages: ExtractedPage[],
    incomplete: IncompleteRecord[],
    ambiguous: AmbiguousRecord[],
  ): void {
    for (const page of pages) {
      incomplete.push(...page.incomplete);
      ambiguous.push(...page.ambiguous);
    }
  }
}
