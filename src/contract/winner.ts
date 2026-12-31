import { namesEqual } from './identity.js';
import type { NormalizedAthlete, NormalizedCanonicalBout } from './types.js';

export interface ResolvedWinner {
  displayName: string;
  externalId: string;
  identityKey: string;
}

export type WinnerResolution =
  | { ok: true; winner: ResolvedWinner }
  | { ok: false; reason: string };

function asResolved(athlete: NormalizedAthlete): ResolvedWinner | null {
  if (!athlete.externalId || !athlete.identityKey) return null;
  return {
    displayName: athlete.displayName,
    externalId: athlete.externalId,
    identityKey: athlete.identityKey,
  };
}

function participants(
  bout: NormalizedCanonicalBout,
): NormalizedAthlete[] {
  return [bout.athleteA, bout.athleteB].filter(
    (athlete): athlete is NormalizedAthlete => athlete !== null,
  );
}

export function resolveWinner(bout: NormalizedCanonicalBout): WinnerResolution {
  const athletes = participants(bout);
  if (athletes.length < 2) {
    return { ok: false, reason: 'missing_winner' };
  }

  if (bout.winnerExternalId) {
    const matches = athletes.filter(
      (athlete) => athlete.externalId === bout.winnerExternalId,
    );
    if (matches.length !== 1) {
      return { ok: false, reason: 'winner_not_participant' };
    }

    const matched = asResolved(matches[0]!);
    if (!matched) {
      return { ok: false, reason: 'winner_not_participant' };
    }

    if (
      bout.winnerName &&
      !namesEqual(bout.winnerName, matched.displayName)
    ) {
      return { ok: false, reason: 'winner_identity_mismatch' };
    }

    return { ok: true, winner: matched };
  }

  if (!bout.winnerName) {
    return { ok: false, reason: 'missing_winner' };
  }

  const nameMatches = athletes.filter((athlete) =>
    namesEqual(bout.winnerName!, athlete.displayName),
  );
  if (nameMatches.length === 0) {
    return { ok: false, reason: 'winner_not_participant' };
  }
  if (nameMatches.length !== 1) {
    return { ok: false, reason: 'ambiguous_winner' };
  }

  const matched = asResolved(nameMatches[0]!);
  if (!matched) {
    return { ok: false, reason: 'winner_not_participant' };
  }
  return { ok: true, winner: matched };
}

export function participantIdentitySignature(
  athleteAIdentityKey: string,
  athleteBIdentityKey: string,
): string {
  return [athleteAIdentityKey, athleteBIdentityKey].sort().join('|');
}
