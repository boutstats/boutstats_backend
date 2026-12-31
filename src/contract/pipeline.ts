import { normalizeRawBout } from './normalize.js';
import { CanonicalInMemoryStore } from './store.js';
import type {
  CanonicalImportSummary,
  PipelineRecord,
  QuarantineRecord,
  RawCanonicalBout,
} from './types.js';
import { validateNormalizedBout } from './validate.js';

export function processRawBout(raw: RawCanonicalBout): PipelineRecord {
  return validateNormalizedBout(normalizeRawBout(raw));
}

function quarantineFromValidated(
  processed: Extract<PipelineRecord, { disposition: 'validated' }>,
  reasons: string[],
): QuarantineRecord {
  return {
    disposition: 'quarantine',
    reasons,
    raw: processed.bout.raw,
    normalized: processed.bout,
  };
}

function emptySummary(): CanonicalImportSummary {
  return {
    inserted: 0,
    duplicates: 0,
    corrections: 0,
    quarantined: 0,
  };
}

function addSummary(
  target: CanonicalImportSummary,
  delta: CanonicalImportSummary,
): void {
  target.inserted += delta.inserted;
  target.duplicates += delta.duplicates;
  target.corrections += delta.corrections;
  target.quarantined += delta.quarantined;
}

function runDelta(
  before: CanonicalImportSummary,
  after: CanonicalImportSummary,
): CanonicalImportSummary {
  return {
    inserted: after.inserted - before.inserted,
    duplicates: after.duplicates - before.duplicates,
    corrections: after.corrections - before.corrections,
    quarantined: after.quarantined - before.quarantined,
  };
}

export function importRawBouts(
  store: CanonicalInMemoryStore,
  rawBouts: RawCanonicalBout[],
  now = new Date().toISOString(),
): { records: PipelineRecord[]; summary: CanonicalImportSummary } {
  const records: PipelineRecord[] = [];
  const summary = emptySummary();
  const touchedRuns = new Map<string, CanonicalImportSummary>();

  for (const raw of rawBouts) {
    const processed = processRawBout(raw);
    const importRunId =
      processed.disposition === 'validated'
        ? processed.bout.importRunId
        : processed.raw.importRunId;
    const source =
      processed.disposition === 'validated'
        ? processed.bout.source
        : processed.normalized?.source || processed.raw.source || '';

    if (!importRunId) {
      throw new Error('Canonical import requires importRunId');
    }

    const run = store.getRun(importRunId);
    if (!run || run.status !== 'running') {
      throw new Error(
        `Canonical import requires an active ImportRun ${importRunId}`,
      );
    }
    if (!touchedRuns.has(importRunId)) {
      touchedRuns.set(importRunId, store.summarizeRun(importRunId));
    }

    if (source && run.source !== source) {
      const quarantined =
        processed.disposition === 'validated'
          ? quarantineFromValidated(processed, ['import_run_source_mismatch'])
          : {
              ...processed,
              reasons: [...processed.reasons, 'import_run_source_mismatch'],
            };
      records.push(quarantined);
      store.recordQuarantine(importRunId, run.source);
      summary.quarantined += 1;
      continue;
    }

    if (processed.disposition === 'quarantine') {
      records.push(processed);
      store.recordQuarantine(importRunId, run.source);
      summary.quarantined += 1;
      continue;
    }

    const outcome = store.importValidated(processed.bout, now);
    if (outcome === 'identity_conflict') {
      records.push(
        quarantineFromValidated(processed, ['bout_identity_conflict']),
      );
      store.recordQuarantine(importRunId, run.source);
      summary.quarantined += 1;
      continue;
    }

    records.push(processed);
    if (outcome === 'inserted') summary.inserted += 1;
    if (outcome === 'duplicate') summary.duplicates += 1;
    if (outcome === 'corrected') summary.corrections += 1;
  }

  const runSummary = emptySummary();
  for (const [importRunId, before] of touchedRuns) {
    addSummary(runSummary, runDelta(before, store.summarizeRun(importRunId)));
  }

  if (
    runSummary.inserted !== summary.inserted ||
    runSummary.duplicates !== summary.duplicates ||
    runSummary.corrections !== summary.corrections ||
    runSummary.quarantined !== summary.quarantined
  ) {
    throw new Error('ImportSummary diverged from ImportRun statistics');
  }

  return { records, summary: runSummary };
}
