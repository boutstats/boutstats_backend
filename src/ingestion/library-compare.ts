import { crawlWithCheerioFetch } from './cheerio-fetch.adapter.js';
import { crawlWithCrawleeCheerio } from './crawlee.adapter.js';
import type { CrawlResult, NormalizedBout } from './types.js';

export interface LibraryComparison {
  cheerioFetch: CrawlResult;
  crawleeCheerio: CrawlResult;
  sameCompleteBoutIds: boolean;
  sameIncompleteCount: boolean;
  sameAmbiguousCount: boolean;
}

function completeIds(result: CrawlResult): string[] {
  return result.extracted
    .flatMap((page) => page.complete.map((bout: NormalizedBout) => bout.boutId))
    .sort();
}

export async function compareLibraries(startUrl: string): Promise<LibraryComparison> {
  const cheerioFetch = await crawlWithCheerioFetch({ startUrl });
  const crawleeCheerio = await crawlWithCrawleeCheerio({ startUrl });

  const cheerioIncomplete = cheerioFetch.extracted.reduce(
    (sum, page) => sum + page.incomplete.length,
    0,
  );
  const crawleeIncomplete = crawleeCheerio.extracted.reduce(
    (sum, page) => sum + page.incomplete.length,
    0,
  );
  const cheerioAmbiguous = cheerioFetch.extracted.reduce(
    (sum, page) => sum + page.ambiguous.length,
    0,
  );
  const crawleeAmbiguous = crawleeCheerio.extracted.reduce(
    (sum, page) => sum + page.ambiguous.length,
    0,
  );

  return {
    cheerioFetch,
    crawleeCheerio,
    sameCompleteBoutIds:
      JSON.stringify(completeIds(cheerioFetch)) ===
      JSON.stringify(completeIds(crawleeCheerio)),
    sameIncompleteCount: cheerioIncomplete === crawleeIncomplete,
    sameAmbiguousCount: cheerioAmbiguous === crawleeAmbiguous,
  };
}
