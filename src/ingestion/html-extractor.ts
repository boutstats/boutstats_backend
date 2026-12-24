import { createHash } from 'node:crypto';
import * as cheerio from 'cheerio';
import type {
  AmbiguousRecord,
  ExtractedPage,
  IncompleteRecord,
  NormalizedBout,
  RawBoutFields,
} from './types.js';
import { SYNTHETIC_SOURCE } from './types.js';

function textOrNull(value: string | undefined): string | null {
  const trimmed = value?.replace(/\s+/g, ' ').trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

function hashBout(bout: Omit<NormalizedBout, 'contentHash' | 'pageUrl'>): string {
  return createHash('sha256')
    .update(
      JSON.stringify({
        boutId: bout.boutId,
        tournament: bout.tournament,
        eventDate: bout.eventDate,
        athleteA: bout.athleteA,
        clubA: bout.clubA,
        athleteASourceId: bout.athleteASourceId,
        athleteB: bout.athleteB,
        clubB: bout.clubB,
        athleteBSourceId: bout.athleteBSourceId,
        winner: bout.winner,
        method: bout.method,
        weightClass: bout.weightClass,
      }),
    )
    .digest('hex');
}

function requiredMissing(raw: RawBoutFields): string[] {
  const missing: string[] = [];
  if (!raw.boutId) missing.push('boutId');
  if (!raw.tournament) missing.push('tournament');
  if (!raw.athleteA) missing.push('athleteA');
  if (!raw.athleteB) missing.push('athleteB');
  if (!raw.winner) missing.push('winner');
  return missing;
}

export function extractResultsPage(html: string, pageUrl: string): ExtractedPage {
  const $ = cheerio.load(html);
  const nextHref = textOrNull($('a[rel="next"]').attr('href') ?? undefined);
  const nextUrl = nextHref ? new URL(nextHref, pageUrl).toString() : null;

  const complete: NormalizedBout[] = [];
  const incomplete: IncompleteRecord[] = [];
  const ambiguous: AmbiguousRecord[] = [];
  const namesToClubs = new Map<string, Set<string>>();

  $('#results tbody tr').each((_, row) => {
    const cells = $(row);
    const raw: RawBoutFields = {
      boutId: textOrNull(cells.attr('data-bout-id')),
      tournament: textOrNull(cells.find('.tournament').text()),
      eventDate: textOrNull(cells.find('.event-date').text()),
      athleteA: textOrNull(cells.find('.athlete-a').text()),
      clubA: textOrNull(cells.find('.club-a').text()),
      athleteASourceId: textOrNull(cells.attr('data-athlete-a-id')),
      athleteB: textOrNull(cells.find('.athlete-b').text()),
      clubB: textOrNull(cells.find('.club-b').text()),
      athleteBSourceId: textOrNull(cells.attr('data-athlete-b-id')),
      winner: textOrNull(cells.find('.winner').text()),
      method: textOrNull(cells.find('.method').text()),
      weightClass: textOrNull(cells.find('.weight').text()),
    };

    for (const [name, club] of [
      [raw.athleteA, raw.clubA],
      [raw.athleteB, raw.clubB],
    ] as const) {
      if (!name) continue;
      const clubs = namesToClubs.get(name) ?? new Set<string>();
      if (club) clubs.add(club);
      namesToClubs.set(name, clubs);
    }

    const missingFields = requiredMissing(raw);
    if (missingFields.length > 0) {
      incomplete.push({
        pageUrl,
        boutId: raw.boutId,
        missingFields,
        raw,
      });
      return;
    }

    const withoutHash = {
      source: SYNTHETIC_SOURCE,
      boutId: raw.boutId as string,
      tournament: raw.tournament as string,
      eventDate: raw.eventDate,
      athleteA: raw.athleteA as string,
      clubA: raw.clubA,
      athleteASourceId: raw.athleteASourceId,
      athleteB: raw.athleteB as string,
      clubB: raw.clubB,
      athleteBSourceId: raw.athleteBSourceId,
      winner: raw.winner as string,
      method: raw.method,
      weightClass: raw.weightClass,
    };

    complete.push({
      ...withoutHash,
      pageUrl,
      contentHash: hashBout(withoutHash),
    });
  });

  for (const bout of complete) {
    for (const [name, sourceId, club] of [
      [bout.athleteA, bout.athleteASourceId, bout.clubA],
      [bout.athleteB, bout.athleteBSourceId, bout.clubB],
    ] as const) {
      const clubs = [...(namesToClubs.get(name) ?? [])];
      if (!sourceId && clubs.length > 1) {
        ambiguous.push({
          pageUrl,
          boutId: bout.boutId,
          reason:
            'Same athlete name appears with different clubs and no stable source identifier',
          athleteName: name,
          clubs,
        });
      } else if (!sourceId && !club) {
        ambiguous.push({
          pageUrl,
          boutId: bout.boutId,
          reason: 'Athlete has neither a source identifier nor a club',
          athleteName: name,
          clubs: [],
        });
      }
    }
  }

  const ambiguousBoutIds = new Set(
    ambiguous.map((item) => item.boutId).filter((id): id is string => Boolean(id)),
  );

  return {
    url: pageUrl,
    nextUrl,
    complete: complete.filter((bout) => !ambiguousBoutIds.has(bout.boutId)),
    incomplete,
    ambiguous,
  };
}
