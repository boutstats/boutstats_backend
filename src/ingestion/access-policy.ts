const RESTRICTED_STATUS_CODES = new Set([401, 403, 429]);

const RESTRICTION_MARKERS = [
  'access denied',
  'captcha',
  'unusual traffic',
  'rate limit',
  'forbidden',
];

export function isAccessRestrictedStatus(statusCode: number): boolean {
  return RESTRICTED_STATUS_CODES.has(statusCode);
}

export function bodyLooksRestricted(body: string): boolean {
  const normalized = body.toLowerCase();
  return RESTRICTION_MARKERS.some((marker) => normalized.includes(marker));
}

export function describeAccessStop(statusCode: number, url: string): string {
  return `Stopped without retry after access restriction HTTP ${statusCode} at ${url}`;
}
