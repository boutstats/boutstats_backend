import {
  bodyLooksRestricted,
  describeAccessStop,
  isAccessRestrictedStatus,
} from './access-policy.js';
import { extractResultsPage } from './html-extractor.js';
import type { CrawlError, CrawlResult, ExtractedPage } from './types.js';

export interface CrawlOptions {
  startUrl: string;
  fetchImpl?: typeof fetch;
  maxPages?: number;
}

export async function crawlWithCheerioFetch(
  options: CrawlOptions,
): Promise<CrawlResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const maxPages = options.maxPages ?? 10;
  const pagesVisited: string[] = [];
  const extracted: ExtractedPage[] = [];
  const errors: CrawlError[] = [];
  let nextUrl: string | null = options.startUrl;
  let stoppedForAccessRestriction = false;

  while (nextUrl && pagesVisited.length < maxPages) {
    const currentUrl = nextUrl;
    pagesVisited.push(currentUrl);

    let response: Response;
    try {
      response = await fetchImpl(currentUrl, {
        redirect: 'manual',
        headers: { accept: 'text/html' },
      });
    } catch (error) {
      errors.push({
        url: currentUrl,
        kind: 'network',
        message: error instanceof Error ? error.message : 'Network request failed',
      });
      break;
    }

    const body = await response.text();

    if (
      isAccessRestrictedStatus(response.status) ||
      bodyLooksRestricted(body)
    ) {
      stoppedForAccessRestriction = true;
      errors.push({
        url: currentUrl,
        kind: 'access-restricted',
        statusCode: response.status,
        message: describeAccessStop(response.status, currentUrl),
      });
      break;
    }

    if (!response.ok) {
      errors.push({
        url: currentUrl,
        kind: 'http',
        statusCode: response.status,
        message: `Unexpected HTTP ${response.status} at ${currentUrl}`,
      });
      break;
    }

    try {
      const page = extractResultsPage(body, currentUrl);
      extracted.push(page);
      nextUrl = page.nextUrl;
    } catch (error) {
      errors.push({
        url: currentUrl,
        kind: 'parse',
        message: error instanceof Error ? error.message : 'HTML parse failed',
      });
      break;
    }
  }

  return {
    library: 'cheerio-fetch',
    pagesVisited,
    extracted,
    errors,
    stoppedForAccessRestriction,
  };
}
