import * as cheerio from 'cheerio';
import type { RawCanonicalBout } from './types.js';
import { CONTRACT_VERSION, SYNTHETIC_CONTRACT_SOURCE } from './version.js';

function textOrNull(value: string | undefined): string | null {
  const trimmed = value?.replace(/\s+/g, ' ').trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

export interface CanonicalHtmlContext {
  retrievedAt: string;
  importRunId: string;
  source?: string;
}

export function extractCanonicalHtmlPage(
  html: string,
  pageUrl: string,
  context: CanonicalHtmlContext,
): RawCanonicalBout[] {
  const $ = cheerio.load(html);
  const source = context.source ?? SYNTHETIC_CONTRACT_SOURCE;
  const records: RawCanonicalBout[] = [];

  $('#results tbody tr').each((_, row) => {
    const cells = $(row);
    const rawPayload = {
      boutId: textOrNull(cells.attr('data-bout-id')),
      tournament: textOrNull(cells.find('.tournament').text()),
      tournamentExternalId: textOrNull(cells.attr('data-tournament-id')),
      eventDate: textOrNull(cells.find('.event-date').text()),
      discipline: textOrNull(cells.attr('data-discipline')),
      ageDivision: textOrNull(cells.attr('data-age-division')),
      athleteA: textOrNull(cells.find('.athlete-a').text()),
      clubA: textOrNull(cells.find('.club-a').text()),
      athleteASourceId: textOrNull(cells.attr('data-athlete-a-id')),
      athleteB: textOrNull(cells.find('.athlete-b').text()),
      clubB: textOrNull(cells.find('.club-b').text()),
      athleteBSourceId: textOrNull(cells.attr('data-athlete-b-id')),
      winner: textOrNull(cells.find('.winner').text()),
      winnerExternalId: textOrNull(cells.attr('data-winner-id')),
      outcome: textOrNull(cells.attr('data-outcome')),
      method: textOrNull(cells.find('.method').text()),
      weightClass: textOrNull(cells.find('.weight').text()),
    };

    records.push({
      contractVersion: CONTRACT_VERSION,
      source,
      externalBoutId: rawPayload.boutId,
      tournamentName: rawPayload.tournament,
      tournamentExternalId: rawPayload.tournamentExternalId,
      eventDate: rawPayload.eventDate,
      discipline: rawPayload.discipline,
      ageDivision: rawPayload.ageDivision,
      weightClass: rawPayload.weightClass,
      athleteAName: rawPayload.athleteA,
      athleteAExternalId: rawPayload.athleteASourceId,
      athleteAClub: rawPayload.clubA,
      athleteBName: rawPayload.athleteB,
      athleteBExternalId: rawPayload.athleteBSourceId,
      athleteBClub: rawPayload.clubB,
      winnerName: rawPayload.winner,
      winnerExternalId: rawPayload.winnerExternalId,
      outcome: rawPayload.outcome,
      method: rawPayload.method,
      sourceUrl: pageUrl,
      resultAvailableAt: null,
      retrievedAt: context.retrievedAt,
      importRunId: context.importRunId,
      rawPayload,
    });
  });

  return records;
}

export async function fetchCanonicalHtmlPage(
  pageUrl: string,
  context: CanonicalHtmlContext,
  fetchImpl: typeof fetch = fetch,
): Promise<RawCanonicalBout[]> {
  const response = await fetchImpl(pageUrl, {
    redirect: 'manual',
    headers: { accept: 'text/html' },
  });
  if (!response.ok) {
    throw new Error(`Unexpected HTTP ${response.status} at ${pageUrl}`);
  }
  const html = await response.text();
  return extractCanonicalHtmlPage(html, pageUrl, context);
}
