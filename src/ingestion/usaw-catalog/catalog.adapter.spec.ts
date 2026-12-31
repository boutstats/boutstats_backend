import { describe, expect, it, vi } from 'vitest';
import {
  MockAgent,
  getGlobalDispatcher,
  setGlobalDispatcher,
} from 'undici';
import {
  SYNTHETIC_USAW_CATALOG,
  syntheticCatalogPage,
  syntheticCatalogRow,
} from '../../fixtures/usaw-catalog-pages.js';
import {
  fetchUsawCatalog,
  normalizeUsawCatalogDate,
  type UsawCatalogOptions,
} from './catalog.adapter.js';
import {
  USAW_CATALOG_URL,
  type UsawTournamentCatalogDto,
} from './catalog.dto.js';
import { UsawCatalogIndex } from './catalog-index.js';

function htmlResponse(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
}

function fakeFetch(html: string) {
  return vi
    .fn<typeof fetch>()
    .mockImplementation(async () => htmlResponse(html));
}

describe('USA Wrestling catalog adapter — synthetic only', () => {
  it('extracts only catalog metadata and resolves both action URLs without opening them', async () => {
    const fetchImpl = fakeFetch(SYNTHETIC_USAW_CATALOG);
    const result = await fetchUsawCatalog({ mode: 'synthetic', fetchImpl });
    expect(fetchImpl).toHaveBeenCalledExactlyOnceWith(
      USAW_CATALOG_URL,
      expect.objectContaining({
        method: 'GET',
        redirect: 'manual',
        credentials: 'omit',
        signal: expect.any(AbortSignal),
      }),
    );
    expect(result).toMatchObject({
      status: 'ok',
      dataKind: 'synthetic-test-data',
      pagesRequested: 1,
      rowsScanned: 2,
      truncated: false,
      duplicates: 0,
      issues: [],
    });
    expect(result.records).toHaveLength(2);
    expect(result.records[0]).toEqual({
      dataKind: 'synthetic-test-data',
      source: 'usaw-results',
      tournamentExternalId: '900000001',
      tournamentName: 'Synthetic & Invitational',
      eventDate: '2026-12-29',
      resultsUrl: `${USAW_CATALOG_URL}/900000001/results`,
      placementsUrl: `${USAW_CATALOG_URL}/900000001/placements`,
      catalogUrl: USAW_CATALOG_URL,
      retrievedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
    });
    expect(result.records[1].eventDate).toBe('2024-02-29');
  });

  it.each([
    ['02/29/2024', '2024-02-29'],
    ['02/29/2026', null],
    ['02/30/2024', null],
    ['02/29/1900', null],
    ['02/29/2000', '2000-02-29'],
    ['13/01/2026', null],
    ['00/01/2026', null],
    ['01/00/2026', null],
    ['01/01/0000', null],
    ['2026-12-29', null],
    ['12/29/2026 10:30', null],
  ])('normalizes date %s to %s', (raw, expected) => {
    expect(normalizeUsawCatalogDate(raw)).toBe(expected);
  });

  it('handles missing fields, invalid dates, mismatched IDs and untrusted action links', async () => {
    const example = syntheticCatalogRow('100');
    const invalidRows = [
      syntheticCatalogRow('101', ''),
      syntheticCatalogRow('102', 'Synthetic Invalid Date', '02/31/2026'),
      example.replace(
        '<a href="/usaw_results/100/placements">Placements</a>',
        '',
      ),
      example.replace('/100/placements', '/999/placements'),
      example.replace(
        '/usaw_results/100/results',
        'https://example.invalid/usaw_results/100/results',
      ),
      example.replace(
        '/usaw_results/100/results',
        'https://www.usawmembership.com.evil.invalid/usaw_results/100/results',
      ),
      example.replace(
        '/usaw_results/100/results',
        'http://www.usawmembership.com/usaw_results/100/results',
      ),
      example.replace(
        '/usaw_results/100/results',
        'https://evil@www.usawmembership.com/usaw_results/100/results',
      ),
      example.replace('/100/results', '/100/results?page=2'),
      example.replace('/100/results', '/100/results#fragment'),
      example.replace('/100/results', '/100/dummy/../results'),
      example.replace('/100/results', '/100/placements'),
      '<tr><td>Synthetic Missing Cells</td></tr>',
    ];
    const fetchImpl = fakeFetch(
      syntheticCatalogPage([
        ...invalidRows,
        syntheticCatalogRow('00123').replace(
          '/usaw_results/00123/results',
          `${USAW_CATALOG_URL}/00123/results`,
        ),
      ]),
    );
    const result = await fetchUsawCatalog({ mode: 'synthetic', fetchImpl });
    expect(result.status).toBe('ok');
    expect(result.records.map((record) => record.tournamentExternalId)).toEqual(
      ['00123'],
    );
    expect(result.issues).toEqual(
      invalidRows.map((_, i) => ({
        code: 'invalid-row',
        row: i + 1,
      })),
    );
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('deduplicates same candidate, quarantines conflicting name or date rather than merging', async () => {
    const same = syntheticCatalogRow('100');
    const fetchImpl = fakeFetch(
      syntheticCatalogPage([
        same,
        same,
        syntheticCatalogRow('101'),
        syntheticCatalogRow('100', 'Synthetic Conflict'),
        same,
      ]),
    );
    const result = await fetchUsawCatalog({ mode: 'synthetic', fetchImpl });
    expect(result.status).toBe('ok');
    expect(result.duplicates).toBe(1);
    expect(result.records.map((record) => record.tournamentExternalId)).toEqual(
      ['101'],
    );
    expect(result.issues).toEqual([
      { code: 'identity-conflict', row: 4 },
      { code: 'identity-conflict', row: 5 },
    ]);
  });

  it('repeat imports in an isolated temporary observation index do not duplicate', async () => {
    const fetchImpl = fakeFetch(SYNTHETIC_USAW_CATALOG);
    const first = await fetchUsawCatalog({ mode: 'synthetic', fetchImpl });
    const second = await fetchUsawCatalog({ mode: 'synthetic', fetchImpl });
    const index = new UsawCatalogIndex();
    for (const record of first.records)
      expect(index.observe(record)).toBe('inserted');
    for (const record of second.records) {
      expect(
        index.observe({ ...record, retrievedAt: '2027-01-01T00:00:00.000Z' }),
      ).toBe('duplicate');
    }
    expect(index.records()).toHaveLength(2);
    expect(
      index.observe({ ...first.records[0], eventDate: '2025-01-01' }),
    ).toBe('conflict');
    expect(index.records()).toHaveLength(1);
    expect(index.observe(first.records[0])).toBe('conflict');
    // Synthetic and source observations cannot share the index key.
    const sourceRecord: UsawTournamentCatalogDto = {
      ...first.records[1],
      dataKind: 'source-observation',
    };
    expect(index.observe(sourceRecord)).toBe('inserted');
    expect(index.records()).toHaveLength(2);
  });

  it('caps both scanned rows and requests, even with a next link', async () => {
    const html = syntheticCatalogPage(
      Array.from({ length: 40 }, (_, i) => syntheticCatalogRow(String(i + 1))),
    );
    const fetchImpl = fakeFetch(html);
    const result = await fetchUsawCatalog({ mode: 'synthetic', fetchImpl });
    expect(result.rowsScanned).toBe(25);
    expect(result.records).toHaveLength(25);
    expect(result.truncated).toBe(true);
    expect(result.pagesRequested).toBe(1);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const smaller = await fetchUsawCatalog({
      mode: 'synthetic',
      fetchImpl,
      maxPages: 1,
      maxRecords: 2,
    });
    expect(smaller.records).toHaveLength(2);
    expect(smaller.rowsScanned).toBe(2);
  });

  it.each([
    { maxPages: 2 },
    { maxRecords: 26 },
    { maxRecords: 0 },
    { maxRecords: 1.5 },
    { timeoutMs: Infinity },
  ])('rejects unsafe limits before any request: %o', async (limits) => {
    const fetchImpl = fakeFetch(SYNTHETIC_USAW_CATALOG);
    await expect(
      fetchUsawCatalog({ mode: 'synthetic', fetchImpl, ...limits }),
    ).rejects.toThrow(RangeError);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each([401, 403, 429, 451])(
    'stops without retry on HTTP %i',
    async (status) => {
      const fetchImpl = vi
        .fn<typeof fetch>()
        .mockResolvedValue(htmlResponse(SYNTHETIC_USAW_CATALOG, status));
      const result = await fetchUsawCatalog({ mode: 'synthetic', fetchImpl });
      expect(result.status).toBe('blocked');
      expect(result.issues).toEqual([
        { code: 'access-restricted', statusCode: status },
      ]);
      expect(result.records).toEqual([]);
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    '<h1>CAPTCHA</h1>',
    '<form><input type="password"></form>',
    '<h1>Verify you are human</h1>',
    '<div id="challenge-form"></div>',
    '<h1>Too many requests</h1>',
  ])(
    'fails closed when HTML contains an access restriction: %s',
    async (restriction) => {
      const fetchImpl = fakeFetch(restriction + SYNTHETIC_USAW_CATALOG);
      const result = await fetchUsawCatalog({ mode: 'synthetic', fetchImpl });
      expect(result.status).toBe('blocked');
      expect(result.records).toEqual([]);
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    '/usaw_results?page=2',
    '/usaw_results/100/results',
    'https://example.invalid/',
  ])('never follows even same-origin redirects: %s', async (location) => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(null, { status: 302, headers: { location } }),
      );
    const result = await fetchUsawCatalog({ mode: 'synthetic', fetchImpl });
    expect(result.status).toBe('blocked');
    expect(result.issues).toEqual([{ code: 'redirect', statusCode: 302 }]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('returns errors for bad HTML, invalid rows, network, HTTP and non-HTML without retry', async () => {
    const cases = [
      {
        response: htmlResponse('<table><tr><td>Unknown page</td></tr></table>'),
        code: 'invalid-catalog',
      },
      {
        response: htmlResponse(
          syntheticCatalogPage(['<tr><td>Incomplete</td></tr>']),
        ),
        code: 'no-valid-records',
      },
      { response: htmlResponse(SYNTHETIC_USAW_CATALOG, 503), code: 'http' },
      {
        response: new Response('{}', {
          headers: { 'content-type': 'application/json' },
        }),
        code: 'unexpected-content',
      },
      {
        response: htmlResponse('x'.repeat(1024 * 1024 + 1)),
        code: 'body-too-large',
      },
    ];
    for (const { response, code } of cases) {
      const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(response);
      const result = await fetchUsawCatalog({ mode: 'synthetic', fetchImpl });
      expect(result.status).toBe('error');
      expect(result.records).toEqual([]);
      expect(result.issues.at(-1)?.code).toBe(code);
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new Error('offline'));
    const result = await fetchUsawCatalog({ mode: 'synthetic', fetchImpl });
    expect(result.issues).toEqual([{ code: 'network' }]);
    expect(result.records).toEqual([]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('aborts a stalled request even if a mock fails to respect the signal', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockImplementation(() => new Promise(() => undefined));
    const result = await fetchUsawCatalog({
      mode: 'synthetic',
      fetchImpl,
      timeoutMs: 20,
    });
    expect(result.issues).toEqual([{ code: 'timeout' }]);
    expect(result.records).toEqual([]);
    expect(fetchImpl.mock.calls[0][1]?.signal?.aborted).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it('recognizes an HTML challenge even on HTTP 503', async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValue(htmlResponse('<h1>Verify you are human</h1>', 503));
    const result = await fetchUsawCatalog({ mode: 'synthetic', fetchImpl });
    expect(result.status).toBe('blocked');
    expect(result.issues).toEqual([
      { code: 'access-restricted', statusCode: 503 },
    ]);
    expect(result.records).toEqual([]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('stops a body stream that stalls after response headers', async () => {
    const cancel = vi.fn();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('<html>'));
      },
      cancel,
    });
    const response = new Response(stream, {
      headers: { 'content-type': 'text/html' },
    });
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(response);
    const result = await fetchUsawCatalog({
      mode: 'synthetic',
      fetchImpl,
      timeoutMs: 20,
    });
    expect(result.status).toBe('error');
    expect(result.issues).toEqual([{ code: 'timeout' }]);
    expect(result.records).toEqual([]);
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it('rejects an ambiguous catalog instead of extracting other tables', async () => {
    const duplicateTables = SYNTHETIC_USAW_CATALOG + SYNTHETIC_USAW_CATALOG;
    const result = await fetchUsawCatalog({
      mode: 'synthetic',
      fetchImpl: fakeFetch(duplicateTables),
    });
    expect(result.status).toBe('error');
    expect(result.issues).toEqual([{ code: 'invalid-catalog' }]);
    expect(result.records).toEqual([]);
  });

  it.each([
    ['fetch', () => fetch],
    ['globalThis.fetch', () => globalThis.fetch],
  ] as const)(
    'rejects direct global Native Fetch via %s before any request',
    async (_label, getNativeFetch) => {
      const nativeFetch = getNativeFetch();
      const mockAgent = new MockAgent();
      mockAgent.disableNetConnect();
      const previousDispatcher = getGlobalDispatcher();
      setGlobalDispatcher(mockAgent);
      let intercepted = 0;
      mockAgent
        .get('https://www.usawmembership.com')
        .intercept({ path: '/usaw_results', method: 'GET' })
        .reply(() => {
          intercepted += 1;
          return {
            statusCode: 200,
            data: SYNTHETIC_USAW_CATALOG,
            responseOptions: { headers: { 'content-type': 'text/html' } },
          };
        })
        .persist();

      try {
        await expect(
          fetchUsawCatalog({ mode: 'synthetic', fetchImpl: nativeFetch }),
        ).rejects.toThrow(
          'Synthetic mode rejects global Native Fetch; inject a mock fetch',
        );
        expect(intercepted).toBe(0);
      } finally {
        setGlobalDispatcher(previousDispatcher);
        await mockAgent.close();
      }
    },
  );

  it('keeps an injected mock fetch usable in synthetic mode', async () => {
    const fetchImpl: typeof fetch = async () =>
      htmlResponse(SYNTHETIC_USAW_CATALOG);
    const result = await fetchUsawCatalog({ mode: 'synthetic', fetchImpl });
    expect(result.status).toBe('ok');
    expect(result.dataKind).toBe('synthetic-test-data');
    expect(result.records).toHaveLength(2);
  });

  it.each([
    { mode: 'live' },
    { mode: 'live', sourceAccessConfirmed: false },
  ])(
    'rejects live mode without sourceAccessConfirmed before I/O: %o',
    async (liveOptions) => {
      const fetchSpy = vi
        .spyOn(globalThis, 'fetch')
        .mockRejectedValue(new Error('live fetch must not run'));
      try {
        await expect(
          fetchUsawCatalog(liveOptions as unknown as UsawCatalogOptions),
        ).rejects.toThrow(
          'Explicit synthetic fetch or confirmed live access required',
        );
        expect(fetchSpy).not.toHaveBeenCalled();
      } finally {
        fetchSpy.mockRestore();
      }
    },
  );
});
