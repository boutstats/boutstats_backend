import { crawlWithCrawleeCheerio } from '../ingestion/crawlee.adapter.js';
import { SyntheticService } from './synthetic.service.js';

vi.mock('../ingestion/crawlee.adapter.js', () => ({
  crawlWithCrawleeCheerio: vi.fn(async () => {
    throw new Error('Crawlee must not run in the standard synthetic scenario');
  }),
}));

describe('SyntheticService', () => {
  it('completes the Cheerio + Fetch scenario without calling Crawlee', async () => {
    const service = new SyntheticService();
    const snapshot = await service.runScenario();

    expect(crawlWithCrawleeCheerio).not.toHaveBeenCalled();
    expect(snapshot.status).toBe('stopped');
    expect(snapshot.library).toBe('cheerio-fetch');
    expect(snapshot.storedCount).toBe(3);
    expect(snapshot.inserted).toBe(3);
    expect(snapshot.duplicates).toBe(3);
    expect(snapshot.corrections).toBe(1);
    expect(snapshot.incomplete).toHaveLength(1);
    expect(snapshot.ambiguous).toHaveLength(2);
    expect(snapshot.comparison).toBeNull();
    expect(
      snapshot.errors.some((error) => error.kind === 'access-restricted'),
    ).toBe(true);
    expect(snapshot.errors.some((error) => error.kind === 'network')).toBe(true);
    expect(
      snapshot.errors.some((error) =>
        error.message.includes('Library comparison failed'),
      ),
    ).toBe(false);
    expect(snapshot.records).toHaveLength(3);
  });
});
