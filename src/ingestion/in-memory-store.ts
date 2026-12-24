import type {
  ImportOutcome,
  ImportSummary,
  NormalizedBout,
  RevisionRecord,
  StoredBout,
} from './types.js';

export class InMemoryBoutStore {
  private readonly records = new Map<string, StoredBout>();
  private readonly revisions: RevisionRecord[] = [];

  importBout(bout: NormalizedBout, now = new Date().toISOString()): ImportOutcome {
    const existing = this.records.get(bout.boutId);
    if (!existing) {
      this.records.set(bout.boutId, {
        ...bout,
        version: 1,
        firstSeenAt: now,
        lastSeenAt: now,
      });
      return 'inserted';
    }

    if (existing.contentHash === bout.contentHash) {
      existing.lastSeenAt = now;
      return 'duplicate';
    }

    this.revisions.push({
      boutId: bout.boutId,
      previousHash: existing.contentHash,
      nextHash: bout.contentHash,
      previousWinner: existing.winner,
      nextWinner: bout.winner,
      detectedAt: now,
    });

    this.records.set(bout.boutId, {
      ...bout,
      version: existing.version + 1,
      firstSeenAt: existing.firstSeenAt,
      lastSeenAt: now,
    });
    return 'corrected';
  }

  importMany(bouts: NormalizedBout[]): ImportSummary {
    const summary: ImportSummary = {
      inserted: 0,
      duplicates: 0,
      corrections: 0,
      incomplete: 0,
      ambiguous: 0,
    };

    for (const bout of bouts) {
      const outcome = this.importBout(bout);
      if (outcome === 'inserted') summary.inserted += 1;
      if (outcome === 'duplicate') summary.duplicates += 1;
      if (outcome === 'corrected') summary.corrections += 1;
    }

    return summary;
  }

  list(): StoredBout[] {
    return [...this.records.values()].sort((a, b) => a.boutId.localeCompare(b.boutId));
  }

  listRevisions(): RevisionRecord[] {
    return [...this.revisions];
  }

  size(): number {
    return this.records.size;
  }

  clear(): void {
    this.records.clear();
    this.revisions.length = 0;
  }
}
