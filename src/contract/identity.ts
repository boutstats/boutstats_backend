export function boutIdentityKey(
  source: string,
  externalBoutId: string,
): string {
  return `${source}::bout::${externalBoutId}`;
}

export function athleteIdentityKey(
  source: string,
  externalAthleteId: string,
): string {
  return `${source}::athlete::${externalAthleteId}`;
}

export function tournamentIdentityKey(
  source: string,
  externalTournamentId: string,
): string {
  return `${source}::tournament::${externalTournamentId}`;
}

export function namesEqual(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}
