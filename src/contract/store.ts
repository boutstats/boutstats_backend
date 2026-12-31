import { participantIdentitySignature } from './winner.js';
import type {
  AthleteObservation,
  CanonicalImportSummary,
  CanonicalRevision,
  ImportRecordOutcome,
  ImportRunRecord,
  StoredCanonicalBout,
  ValidatedCanonicalBout,
} from './types.js';
import { CONTRACT_VERSION } from './version.js';

export class CanonicalInMemoryStore {
  private readonly records = new Map<string, StoredCanonicalBout>();
  private readonly revisions: CanonicalRevision[] = [];
  private readonly athletes = new Map<string, AthleteObservation>();
  private readonly runs = new Map<string, ImportRunRecord>();

  startRun(
    id: string,
    source: string,
    now = new Date().toISOString(),
  ): ImportRunRecord {
    const existing = this.runs.get(id);
    if (existing && existing.status === 'running') {
      return existing;
    }

    const run: ImportRunRecord = {
      id,
      source,
      contractVersion: CONTRACT_VERSION,
      status: 'running',
      startedAt: existing?.startedAt ?? now,
      finishedAt: null,
      inserted: existing?.inserted ?? 0,
      duplicates: existing?.duplicates ?? 0,
      corrections: existing?.corrections ?? 0,
      quarantined: existing?.quarantined ?? 0,
    };
    this.runs.set(id, run);
    return run;
  }

  finishRun(
    id: string,
    status: Exclude<ImportRunRecord['status'], 'running'>,
    now = new Date().toISOString(),
  ): ImportRunRecord {
    const run = this.requireRun(id);
    run.status = status;
    run.finishedAt = now;
    return run;
  }

  importValidated(
    bout: ValidatedCanonicalBout,
    now = new Date().toISOString(),
  ): ImportRecordOutcome {
    const run = this.requireActiveRun(bout.importRunId, bout.source);
    const existing = this.records.get(bout.identityKey);

    if (
      existing &&
      participantIdentitySignature(
        existing.athleteA.identityKey,
        existing.athleteB.identityKey,
      ) !==
        participantIdentitySignature(
          bout.athleteA.identityKey,
          bout.athleteB.identityKey,
        )
    ) {
      return 'identity_conflict';
    }

    this.observeAthletes(bout);

    if (!existing) {
      this.records.set(bout.identityKey, {
        ...bout,
        version: 1,
        firstSeenAt: now,
        lastSeenAt: now,
        firstImportRunId: bout.importRunId,
        lastImportRunId: bout.importRunId,
      });
      run.inserted += 1;
      return 'inserted';
    }

    if (existing.contentHash === bout.contentHash) {
      existing.lastSeenAt = now;
      existing.lastImportRunId = bout.importRunId;
      run.duplicates += 1;
      return 'duplicate';
    }

    const nextVersion = existing.version + 1;
    this.revisions.push({
      identityKey: bout.identityKey,
      previousVersion: existing.version,
      nextVersion,
      previousHash: existing.contentHash,
      nextHash: bout.contentHash,
      previousWinner: existing.winnerName,
      nextWinner: bout.winnerName,
      previousMethod: existing.method,
      nextMethod: bout.method,
      importRunId: bout.importRunId,
      detectedAt: now,
    });
    this.records.set(bout.identityKey, {
      ...bout,
      version: nextVersion,
      firstSeenAt: existing.firstSeenAt,
      lastSeenAt: now,
      firstImportRunId: existing.firstImportRunId,
      lastImportRunId: bout.importRunId,
    });
    run.corrections += 1;
    return 'corrected';
  }

  recordQuarantine(importRunId: string, source: string): void {
    const run = this.requireActiveRun(importRunId, source);
    run.quarantined += 1;
  }

  get(identityKey: string): StoredCanonicalBout | undefined {
    return this.records.get(identityKey);
  }

  list(): StoredCanonicalBout[] {
    return [...this.records.values()].sort((left, right) =>
      left.identityKey.localeCompare(right.identityKey),
    );
  }

  listRevisions(): CanonicalRevision[] {
    return [...this.revisions];
  }

  listAthletes(): AthleteObservation[] {
    return [...this.athletes.values()].sort((left, right) =>
      left.identityKey.localeCompare(right.identityKey),
    );
  }

  getRun(id: string): ImportRunRecord | undefined {
    return this.runs.get(id);
  }

  size(): number {
    return this.records.size;
  }

  summarize(): CanonicalImportSummary {
    return {
      inserted: [...this.runs.values()].reduce((sum, run) => sum + run.inserted, 0),
      duplicates: [...this.runs.values()].reduce(
        (sum, run) => sum + run.duplicates,
        0,
      ),
      corrections: [...this.runs.values()].reduce(
        (sum, run) => sum + run.corrections,
        0,
      ),
      quarantined: [...this.runs.values()].reduce(
        (sum, run) => sum + run.quarantined,
        0,
      ),
    };
  }

  summarizeRun(id: string): CanonicalImportSummary {
    const run = this.requireRun(id);
    return {
      inserted: run.inserted,
      duplicates: run.duplicates,
      corrections: run.corrections,
      quarantined: run.quarantined,
    };
  }

  private observeAthletes(bout: ValidatedCanonicalBout): void {
    for (const athlete of [bout.athleteA, bout.athleteB]) {
      const current = this.athletes.get(athlete.identityKey) ?? {
        identityKey: athlete.identityKey,
        displayName: athlete.displayName,
        clubs: [],
      };
      if (athlete.clubName && !current.clubs.includes(athlete.clubName)) {
        current.clubs.push(athlete.clubName);
      }
      this.athletes.set(athlete.identityKey, current);
    }
  }

  private requireRun(id: string): ImportRunRecord {
    const run = this.runs.get(id);
    if (!run) {
      throw new Error(`Unknown import run ${id}`);
    }
    return run;
  }

  private requireActiveRun(id: string, source: string): ImportRunRecord {
    const run = this.runs.get(id);
    if (!run) {
      throw new Error(`Import run ${id} does not exist`);
    }
    if (run.status !== 'running') {
      throw new Error(`Import run ${id} is not active`);
    }
    if (run.source !== source) {
      throw new Error(
        `Import run ${id} source ${run.source} does not match record source ${source}`,
      );
    }
    return run;
  }
}
