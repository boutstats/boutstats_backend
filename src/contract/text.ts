export function trimToNull(value: string | null | undefined): string | null {
  const trimmed = value?.replace(/\s+/g, ' ').trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizeAliasKey(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLowerCase();
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATE_TIME =
  /^(?<date>\d{4}-\d{2}-\d{2})T(?<hour>\d{2}):(?<minute>\d{2}):(?<second>\d{2})(?:\.(?<fraction>\d+))?(?<offset>Z|[+-]\d{2}:\d{2})$/;

function isValidClockTime(hour: string, minute: string, second: string): boolean {
  const hours = Number(hour);
  const minutes = Number(minute);
  const seconds = Number(second);
  return hours <= 23 && minutes <= 59 && seconds <= 59;
}

export function parseIsoDate(value: string | null): string | null {
  if (!value || !ISO_DATE.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().startsWith(value) ? value : null;
}

export function parseIsoDateTime(value: string | null): string | null {
  if (!value) return null;
  const match = ISO_DATE_TIME.exec(value);
  if (!match?.groups) return null;

  const date = parseIsoDate(match.groups.date ?? null);
  if (!date) return null;
  if (
    !isValidClockTime(
      match.groups.hour ?? '',
      match.groups.minute ?? '',
      match.groups.second ?? '',
    )
  ) {
    return null;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;

  const canonical = parsed.toISOString();
  if (match.groups.offset === 'Z') {
    const expectedPrefix = `${date}T${match.groups.hour}:${match.groups.minute}:${match.groups.second}`;
    if (!canonical.startsWith(expectedPrefix)) return null;
  }

  return canonical;
}

export function parseHttpUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}
