import type {
  RatingEngineInput,
  RatingEngineOutput,
  RatingEngineOutputValidationContext,
} from './types.js';
import { validateRatingEngineInput } from './validate-input.js';
import { validateRatingEngineOutput } from './validate-output.js';

export function serializeRatingEngineInput(value: unknown): string {
  const validated = validateRatingEngineInput(value);
  if (!validated.ok) {
    throw new Error(
      `Cannot serialize invalid rating engine input: ${validated.reasons.join(',')}`,
    );
  }
  return `${JSON.stringify(validated.value, null, 2)}\n`;
}

export function serializeRatingEngineOutput(
  value: unknown,
  context: RatingEngineOutputValidationContext,
): string {
  const validated = validateRatingEngineOutput(value, context);
  if (!validated.ok) {
    throw new Error(
      `Cannot serialize invalid rating engine output: ${validated.reasons.join(',')}`,
    );
  }
  return `${JSON.stringify(validated.value, null, 2)}\n`;
}

export function parseSerializedRatingEngineInput(
  payload: string,
): RatingEngineInput {
  const validated = validateRatingEngineInput(JSON.parse(payload) as unknown);
  if (!validated.ok) {
    throw new Error(
      `Serialized rating engine input is invalid: ${validated.reasons.join(',')}`,
    );
  }
  return validated.value;
}

export function parseSerializedRatingEngineOutput(
  payload: string,
  context: RatingEngineOutputValidationContext,
): RatingEngineOutput {
  const validated = validateRatingEngineOutput(
    JSON.parse(payload) as unknown,
    context,
  );
  if (!validated.ok) {
    throw new Error(
      `Serialized rating engine output is invalid: ${validated.reasons.join(',')}`,
    );
  }
  return validated.value;
}
