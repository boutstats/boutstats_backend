import * as cheerio from 'cheerio';
import {
  bodyLooksRestricted,
  isAccessRestrictedStatus,
} from '../access-policy.js';
import {
  USAW_CATALOG_URL,
  USAW_MAX_PAGES,
  USAW_MAX_RECORDS,
  USAW_SOURCE,
  type CatalogDataKind,
  type CatalogIssueCode,
  type UsawCatalogResult,
  type UsawTournamentCatalogDto,
} from './catalog.dto.js';
import { UsawCatalogIndex } from './catalog-index.js';

interface CatalogLimits {
  maxPages?: number;
  maxRecords?: number;
  timeoutMs?: number;
}

export type UsawCatalogOptions = CatalogLimits &
  (
    | { mode: 'synthetic'; fetchImpl: typeof fetch }
    | { mode: 'live'; sourceAccessConfirmed: true }
  );

const MAX_BODY_BYTES = 1024 * 1024;
const ORIGIN = new URL(USAW_CATALOG_URL).origin;
/** Captured at module load so synthetic mode can reject the process Native Fetch. */
const GLOBAL_NATIVE_FETCH = globalThis.fetch;

function isGlobalNativeFetch(fetchImpl: typeof fetch): boolean {
  return (
    fetchImpl === GLOBAL_NATIVE_FETCH ||
    fetchImpl === globalThis.fetch ||
    fetchImpl === fetch
  );
}

function boundedInteger(
  value: number | undefined,
  fallback: number,
  maximum: number,
): number {
  const resolved = value === undefined ? fallback : value;
  if (!Number.isInteger(resolved) || resolved < 1 || resolved > maximum) {
    throw new RangeError(`Expected integer from 1 through ${maximum}`);
  }
  return resolved;
}

function cleanText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** Source format MM/DD/YYYY; validate the calendar, not a local Date parser. */
export function normalizeUsawCatalogDate(text: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(cleanText(text));
  if (!match) return null;
  const [, month, day, year] = match;
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (y < 1 || m < 1 || m > 12 || d < 1 || d > days[m - 1]) return null;
  return `${year}-${month}-${day}`;
}

function actionLink(
  href: string | undefined,
  action: 'results' | 'placements',
): { id: string; url: string } | null {
  if (
    !href ||
    href !== href.trim() ||
    Array.from(href).some((char) => {
      const code = char.charCodeAt(0);
      return code < 32 || code === 127 || char === '\\';
    })
  ) {
    return null;
  }
  try {
    const url = new URL(href, USAW_CATALOG_URL);
    const path = /^\/usaw_results\/(\d+)\/(results|placements)$/.exec(
      url.pathname,
    );
    if (
      url.origin !== ORIGIN ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !path ||
      path[2] !== action ||
      !(href === url.pathname || href === url.href)
    ) {
      return null;
    }
    return { id: path[1], url: url.href };
  } catch {
    return null;
  }
}

function blockedHtml(html: string): boolean {
  if (bodyLooksRestricted(html)) return true;
  const $ = cheerio.load(html);
  const visibleText = cleanText($('body').text()).toLowerCase();
  return (
    $('input[type="password"]').length > 0 ||
    $('#challenge-form, #cf-challenge-running, [data-sitekey]').length > 0 ||
    /verify (that )?you are (a )?human|sign in to continue|log in to continue|login required|please (log|sign) in|checking your browser|just a moment|request blocked|temporarily blocked|too many requests/.test(
      visibleText,
    )
  );
}

class CatalogFailure extends Error {
  constructor(readonly code: CatalogIssueCode) {
    super(code);
  }
}

async function boundedHtml(
  response: Response,
  signal: AbortSignal,
): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) throw new CatalogFailure('invalid-catalog');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let html = '';
  const cancelReader = () => {
    void reader.cancel().catch(() => undefined);
  };
  signal.addEventListener('abort', cancelReader, { once: true });
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (signal.aborted) throw new CatalogFailure('timeout');
      if (done) return html + decoder.decode();
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) throw new CatalogFailure('body-too-large');
      html += decoder.decode(value, { stream: true });
    }
  } catch (error) {
    // Cancel without exposing upstream data or an unbounded cleanup wait.
    cancelReader();
    throw error;
  } finally {
    signal.removeEventListener('abort', cancelReader);
    reader.releaseLock();
  }
}

function parseCatalog(
  html: string,
  maxRecords: number,
  result: UsawCatalogResult,
): void {
  const $ = cheerio.load(html);
  // Select by the confirmed column structure, not an invented id/class.
  const tables = $('table').filter((_, table) => {
    const headerRows = $(table).children('thead').children('tr');
    const candidate = headerRows.length
      ? headerRows.first()
      : $(table).children('tbody').children('tr').first();
    const labels = candidate
      .children('th')
      .map((__, th) => cleanText($(th).text()).toLowerCase())
      .get();
    return labels.join('|') === 'event|date|actions';
  });
  if (tables.length !== 1) throw new CatalogFailure('invalid-catalog');

  const rows = tables
    .first()
    .children('tbody')
    .children('tr')
    .filter((_, row) => $(row).children('th').length === 0);
  if (!rows.length) throw new CatalogFailure('invalid-catalog');

  result.truncated = rows.length > maxRecords;
  const index = new UsawCatalogIndex();
  const retrievedAt = new Date().toISOString();

  for (const [position, row] of rows.slice(0, maxRecords).toArray().entries()) {
    result.rowsScanned++;
    const cells = $(row).children('td');
    const name = cleanText(cells.eq(0).text());
    const eventDate = normalizeUsawCatalogDate(cells.eq(1).text());
    const actions = cells.eq(2).find('a');
    const results = actions.filter(
      (_, a) => cleanText($(a).text()).toLowerCase() === 'results',
    );
    const placements = actions.filter(
      (_, a) => cleanText($(a).text()).toLowerCase() === 'placements',
    );
    const resultsLink = actionLink(results.attr('href'), 'results');
    const placementsLink = actionLink(placements.attr('href'), 'placements');
    if (
      cells.length !== 3 ||
      !name ||
      !eventDate ||
      results.length !== 1 ||
      placements.length !== 1 ||
      !resultsLink ||
      !placementsLink ||
      resultsLink.id !== placementsLink.id
    ) {
      result.issues.push({ code: 'invalid-row', row: position + 1 });
      continue;
    }

    const record: UsawTournamentCatalogDto = {
      dataKind: result.dataKind,
      source: USAW_SOURCE,
      tournamentExternalId: resultsLink.id,
      tournamentName: name,
      eventDate,
      resultsUrl: resultsLink.url,
      placementsUrl: placementsLink.url,
      catalogUrl: USAW_CATALOG_URL,
      retrievedAt,
    };
    const outcome = index.observe(record);
    if (outcome === 'duplicate') result.duplicates++;
    if (outcome === 'conflict') {
      result.issues.push({ code: 'identity-conflict', row: position + 1 });
    }
  }

  result.records = index.records();
  if (!result.records.length) throw new CatalogFailure('no-valid-records');
}

/**
 * Explicit, isolated one-page adapter. No module initialization, scheduler,
 * endpoint, pagination traversal, results/placements GET, or database.
 *
 * Synthetic mode requires an injected mock `fetchImpl`. Passing the global
 * Native Fetch is rejected before I/O so a synthetic run cannot reach the live
 * source or label real observations as `synthetic-test-data`. Test mocks must
 * not delegate to global fetch.
 *
 * Live mode requires `sourceAccessConfirmed === true` and is rejected before
 * I/O otherwise. That flag is a technical gate, not a source-access grant.
 */
export async function fetchUsawCatalog(
  options: UsawCatalogOptions,
): Promise<UsawCatalogResult> {
  boundedInteger(options.maxPages, USAW_MAX_PAGES, USAW_MAX_PAGES);
  const maxRecords = boundedInteger(
    options.maxRecords,
    USAW_MAX_RECORDS,
    USAW_MAX_RECORDS,
  );
  const timeoutMs = boundedInteger(options.timeoutMs, 10_000, 30_000);
  const synthetic = options.mode === 'synthetic';
  if (!(
    (synthetic && typeof options.fetchImpl === 'function') ||
    (options.mode === 'live' && options.sourceAccessConfirmed === true)
  )) {
    throw new Error(
      'Explicit synthetic fetch or confirmed live access required',
    );
  }
  if (synthetic && isGlobalNativeFetch(options.fetchImpl)) {
    throw new Error(
      'Synthetic mode rejects global Native Fetch; inject a mock fetch',
    );
  }

  const dataKind: CatalogDataKind = synthetic
    ? 'synthetic-test-data'
    : 'source-observation';
  const result: UsawCatalogResult = {
    status: 'error',
    dataKind,
    pagesRequested: 0,
    rowsScanned: 0,
    truncated: false,
    duplicates: 0,
    records: [],
    issues: [],
  };
  const fetchImpl = options.mode === 'synthetic' ? options.fetchImpl : fetch;
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new CatalogFailure('timeout'));
    }, timeoutMs);
  });
  try {
    result.pagesRequested++;
    const response = await Promise.race([
      fetchImpl(USAW_CATALOG_URL, {
        method: 'GET',
        redirect: 'manual',
        credentials: 'omit',
        signal: controller.signal,
        headers: { accept: 'text/html' },
      }),
      deadline,
    ]);

    const rejectResponse = (code: CatalogIssueCode, blocked = false) => {
      void response.body?.cancel().catch(() => undefined);
      result.status = blocked ? 'blocked' : 'error';
      result.issues.push({ code, statusCode: response.status });
      return result;
    };

    if (isAccessRestrictedStatus(response.status) || response.status === 451) {
      return rejectResponse('access-restricted', true);
    }

    if (
      response.redirected ||
      (response.url && response.url !== USAW_CATALOG_URL) ||
      (response.status >= 300 && response.status < 400)
    ) {
      return rejectResponse('redirect', true);
    }
    const contentType = response.headers.get('content-type') ?? '';
    if (!/^text\/html(?:;|$)/i.test(contentType.trim())) {
      return rejectResponse(response.ok ? 'unexpected-content' : 'http');
    }

    const html = await Promise.race([
      boundedHtml(response, controller.signal),
      deadline,
    ]);
    if (controller.signal.aborted) throw new CatalogFailure('timeout');
    if (blockedHtml(html)) {
      result.status = 'blocked';
      result.issues.push({
        code: 'access-restricted',
        statusCode: response.status,
      });
      return result;
    }
    if (!response.ok) return rejectResponse('http');
    parseCatalog(html, maxRecords, result);
    result.status = 'ok';
    return result;
  } catch (error) {
    result.records = [];
    result.issues.push({
      code: controller.signal.aborted
        ? 'timeout'
        : error instanceof CatalogFailure
          ? error.code
          : 'network',
    });
    return result;
  } finally {
    clearTimeout(timer);
  }
}
