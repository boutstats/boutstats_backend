export interface DatabaseHealth {
  configured: boolean;
  reachable: boolean;
  schemaReady: boolean;
  tableCount: number;
  tables: string[];
  message: string;
}

export interface AthleteListItem {
  id: string;
  givenName: string | null;
  familyName: string | null;
}

export interface MatchListItem {
  id: string;
  eventDate: string | null;
  status: string;
  outcome: string | null;
  method: string | null;
  athleteAId: string;
  athleteBId: string;
  winnerAthleteId: string | null;
}

export interface CatalogSnapshot {
  schemaReady: boolean;
  athletes: AthleteListItem[];
  matches: MatchListItem[];
  athleteCount: number;
  matchCount: number;
  message: string;
}
