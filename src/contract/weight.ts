import type { NormalizedWeightClass, WeightUnit } from './types.js';
import { trimToNull } from './text.js';

const POUND_PATTERN =
  /^(?<value>\d+(?:\.\d+)?)\s*(?:lb|lbs|pound|pounds|#)$/i;
const KILOGRAM_PATTERN =
  /^(?<value>\d+(?:\.\d+)?)\s*(?:kg|kgs|kilogram|kilograms)$/i;
const BARE_NUMBER_PATTERN = /^(?<value>\d+(?:\.\d+)?)$/;

export function parseWeightClass(
  rawValue: string | null,
): NormalizedWeightClass | null {
  const raw = trimToNull(rawValue);
  if (!raw) return null;

  const pound = raw.match(POUND_PATTERN);
  if (pound?.groups?.value) {
    return { raw, value: Number(pound.groups.value), unit: 'lb' };
  }

  const kilogram = raw.match(KILOGRAM_PATTERN);
  if (kilogram?.groups?.value) {
    return { raw, value: Number(kilogram.groups.value), unit: 'kg' };
  }

  const bare = raw.match(BARE_NUMBER_PATTERN);
  if (bare?.groups?.value) {
    return { raw, value: Number(bare.groups.value), unit: null };
  }

  return { raw, value: null, unit: null };
}

export function isPositiveFiniteWeight(value: number | null): value is number {
  return value !== null && Number.isFinite(value) && value > 0;
}

export function hasKnownWeightUnit(
  weight: NormalizedWeightClass | null,
): weight is NormalizedWeightClass & { value: number; unit: WeightUnit } {
  return Boolean(
    weight && isPositiveFiniteWeight(weight.value) && weight.unit,
  );
}
