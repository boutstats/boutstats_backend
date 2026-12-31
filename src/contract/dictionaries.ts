/**
 * Proposed technical dictionaries for synthetic checks only.
 * These aliases are not confirmed USA Wrestling source values (D-001, D-006 OPEN).
 */

export const PROPOSED_DISCIPLINE_ALIASES: Readonly<Record<string, string>> = {
  folkstyle: 'folkstyle',
  freestyle: 'freestyle',
  'greco-roman': 'greco-roman',
  'greco roman': 'greco-roman',
  greco: 'greco-roman',
};

export const PROPOSED_AGE_DIVISION_ALIASES: Readonly<Record<string, string>> = {
  u12: 'u12',
  '12u': 'u12',
  u14: 'u14',
  '14u': 'u14',
  u16: 'u16',
  '16u': 'u16',
};

export const PROPOSED_METHOD_ALIASES: Readonly<Record<string, string>> = {
  decision: 'decision',
  dec: 'decision',
  fall: 'fall',
  pin: 'fall',
  'tech fall': 'tech-fall',
  'tech-fall': 'tech-fall',
  tf: 'tech-fall',
  'major decision': 'major-decision',
  'major-decision': 'major-decision',
  md: 'major-decision',
  forfeit: 'forfeit',
  bye: 'bye',
  'injury default': 'injury-default',
  'injury-default': 'injury-default',
  inj: 'injury-default',
  dq: 'dq',
  disqualification: 'dq',
};

export const PROPOSED_OUTCOME_ALIASES: Readonly<Record<string, string>> = {
  win: 'win',
  loss: 'loss',
  forfeit: 'forfeit',
  bye: 'bye',
  'no contest': 'no-contest',
  'no-contest': 'no-contest',
};

export function lookupAlias(
  dictionary: Readonly<Record<string, string>>,
  raw: string | null,
): string | null {
  if (!raw) return null;
  return dictionary[raw] ?? null;
}
