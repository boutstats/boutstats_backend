import { normalizeRawBout } from './normalize.js';
import { CanonicalInMemoryStore } from './store.js';
import type {
  CanonicalImportSummary,
  PipelineRecord,
  RawCanonicalBout,
} from './types.js';
import { validateNormalizedBout } from './validate.js';

export function processRawBout(raw: RawCanonicalBout): PipelineRecord {
  return validateNormalizedBout(normalizeRawBout(raw));
}

export function importRawBouts(
  store: CanonicalInMemoryStore,
  rawBouts: RawCanonicalBout[],
  now = new Date().toISOString(),
): { records: PipelineRecord[]; summary: CanonicalImportSummary } {
  const records: PipelineRecord[] = [];
  const summary: CanonicalImportSummary = {
    inserted: 0,
    duplicates: 0,
    corrections: 0,
    quarantined: 0,
  };

  for (const raw of rawBouts) {
    const processed = processRawBout(raw);
    records.push(processed);
    if (processed.disposition === 'quarantine') {
      summary.quarantined += 1;
      if (raw.importRunId) store.recordQuarantine(raw.importRunId);
      continue;
    }

    const outcome = store.importValidated(processed.bout, now);
    if (outcome === 'inserted') summary.inserted += 1;
    if (outcome === 'duplicate') summary.duplicates += 1;
    if (outcome === 'corrected') summary.corrections += 1;
  }

  return { records, summary };
}
