import type {
  CandidateRatingRun,
  PublishedRatingPointer,
  RatingEngineAdapter,
  RatingEngineCallOptions,
} from './types.js';
import { validateRatingEngineInput } from './validate-input.js';
import { validateRatingEngineOutput } from './validate-output.js';

export class InMemoryPublicationHold {
  private published: PublishedRatingPointer | null = null;
  private readonly candidates: CandidateRatingRun[] = [];

  getPublished(): PublishedRatingPointer | null {
    return this.published;
  }

  getCandidates(): CandidateRatingRun[] {
    return [...this.candidates];
  }

  seedPublished(pointer: PublishedRatingPointer): void {
    this.published = pointer;
  }

  rememberCandidate(candidate: CandidateRatingRun): void {
    this.candidates.push(candidate);
  }
}

function timeoutError(): Error {
  const error = new Error('rating_engine_timeout');
  error.name = 'RatingEngineTimeoutError';
  return error;
}

async function executeWithTimeout(
  adapter: RatingEngineAdapter,
  input: Parameters<RatingEngineAdapter['execute']>[0],
  options: RatingEngineCallOptions,
): Promise<unknown> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      adapter.execute(input, options),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(timeoutError()), options.timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function runRatingEngineContract(params: {
  input: unknown;
  adapter: RatingEngineAdapter;
  timeoutMs: number;
  hold: InMemoryPublicationHold;
}): Promise<CandidateRatingRun> {
  const previousPublished = params.hold.getPublished();
  const validatedInput = validateRatingEngineInput(params.input);

  if (!validatedInput.ok) {
    const rejected: CandidateRatingRun = {
      runId: 'unassigned',
      snapshotId:
        typeof params.input === 'object' &&
        params.input !== null &&
        'snapshotId' in params.input &&
        typeof params.input.snapshotId === 'string'
          ? params.input.snapshotId
          : 'unknown',
      accepted: false,
      output: null,
      reasons: validatedInput.reasons,
    };
    params.hold.rememberCandidate(rejected);
    return rejected;
  }

  let rawOutput: unknown;
  try {
    rawOutput = await executeWithTimeout(params.adapter, validatedInput.value, {
      timeoutMs: params.timeoutMs,
    });
  } catch (error) {
    const timedOut =
      error instanceof Error && error.name === 'RatingEngineTimeoutError';
    const failed: CandidateRatingRun = {
      runId: 'unassigned',
      snapshotId: validatedInput.value.snapshotId,
      accepted: false,
      output: null,
      reasons: [timedOut ? 'engine_timeout' : 'engine_failure'],
    };
    params.hold.rememberCandidate(failed);
    if (previousPublished) {
      params.hold.seedPublished(previousPublished);
    }
    return failed;
  }

  const validatedOutput = validateRatingEngineOutput(
    rawOutput,
    validatedInput.value.snapshotId,
  );
  if (!validatedOutput.ok || validatedOutput.value.status !== 'succeeded') {
    const failed: CandidateRatingRun = {
      runId:
        validatedOutput.ok && validatedOutput.value.runId
          ? validatedOutput.value.runId
          : 'unassigned',
      snapshotId: validatedInput.value.snapshotId,
      accepted: false,
      output: validatedOutput.ok ? validatedOutput.value : null,
      reasons: validatedOutput.ok
        ? [`engine_status_${validatedOutput.value.status}`]
        : validatedOutput.reasons,
    };
    params.hold.rememberCandidate(failed);
    if (previousPublished) {
      params.hold.seedPublished(previousPublished);
    }
    return failed;
  }

  const accepted: CandidateRatingRun = {
    runId: validatedOutput.value.runId,
    snapshotId: validatedOutput.value.snapshotId,
    accepted: true,
    output: validatedOutput.value,
    reasons: [],
  };
  params.hold.rememberCandidate(accepted);
  return accepted;
}
