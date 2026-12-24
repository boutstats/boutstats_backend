import { CheerioCrawler } from '@crawlee/cheerio';
import { MemoryStorageBackend } from '@crawlee/core';
import {
  bodyLooksRestricted,
  describeAccessStop,
  isAccessRestrictedStatus,
} from './access-policy.js';
import { extractResultsPage } from './html-extractor.js';
import type { CrawlError, CrawlResult, ExtractedPage } from './types.js';
import type { CrawlOptions } from './cheerio-fetch.adapter.js';

function statusFromError(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  if ('statusCode' in error && typeof error.statusCode === 'number') {
    return error.statusCode;
  }
  const message = error instanceof Error ? error.message : '';
  const match = message.match(/\b(401|403|429)\b/);
  return match ? Number(match[1]) : undefined;
}

export async function crawlWithCrawleeCheerio(
  options: CrawlOptions,
): Promise<CrawlResult> {
  const maxPages = options.maxPages ?? 10;
  const pagesVisited: string[] = [];
  const extracted: ExtractedPage[] = [];
  const errors: CrawlError[] = [];
  let stoppedForAccessRestriction = false;

  const crawler = new CheerioCrawler({
    storageBackend: new MemoryStorageBackend(),
    maxConcurrency: 1,
    maxRequestRetries: 0,
    maxRequestsPerCrawl: maxPages,
    ignoreHttpErrorStatusCodes: [401, 403, 429],
    blockedStatusCodes: [],
    retryOnBlocked: false,
    requestHandler: async ({
      request,
      response,
      body,
      addRequests,
    }) => {
      pagesVisited.push(request.url);
      const html = typeof body === 'string' ? body : Buffer.from(body).toString('utf8');
      const statusCode = response.status;

      if (isAccessRestrictedStatus(statusCode) || bodyLooksRestricted(html)) {
        stoppedForAccessRestriction = true;
        errors.push({
          url: request.url,
          kind: 'access-restricted',
          statusCode,
          message: describeAccessStop(statusCode, request.url),
        });
        crawler.stop('access-restricted');
        return;
      }

      const page = extractResultsPage(html, request.loadedUrl ?? request.url);
      extracted.push(page);
      if (page.nextUrl) {
        await addRequests([{ url: page.nextUrl }]);
      }
    },
    failedRequestHandler: async ({ request }, error) => {
      const statusCode = statusFromError(error);
      if (
        (statusCode && isAccessRestrictedStatus(statusCode)) ||
        /blocked|too many requests|forbidden/i.test(error.message)
      ) {
        stoppedForAccessRestriction = true;
        errors.push({
          url: request.url,
          kind: 'access-restricted',
          statusCode,
          message: describeAccessStop(statusCode ?? 429, request.url),
        });
        crawler.stop('access-restricted');
        return;
      }

      errors.push({
        url: request.url,
        kind: 'network',
        message: error instanceof Error ? error.message : 'Crawlee request failed',
      });
    },
  });

  await crawler.run([options.startUrl]);

  return {
    library: 'crawlee-cheerio',
    pagesVisited,
    extracted,
    errors,
    stoppedForAccessRestriction,
  };
}
