/**
 * Proposed technical dictionaries for synthetic checks only.
 * These aliases are not confirmed USA Wrestling source values (D-001, D-006 OPEN).
 */

function aliasDictionary(
  entries: Record<string, string>,
): Readonly<Record<string, string>> {
  return Object.freeze(Object.assign(Object.create(null), entries));
}

export const PROPOSED_DISCIPLINE_ALIASES = aliasDictionary({
  folkstyle: 'folkstyle',
  freestyle: 'freestyle',
  'greco-roman': 'greco-roman',
  'greco roman': 'greco-roman',
  greco: 'greco-roman',
});

export const PROPOSED_AGE_DIVISION_ALIASES = aliasDictionary({
  u12: 'u12',
  '12u': 'u12',
  u14: 'u14',
  '14u': 'u14',
  u16: 'u16',
  '16u': 'u16',
});

export const PROPOSED_METHOD_ALIASES = aliasDictionary({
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
});

export const PROPOSED_OUTCOME_ALIASES = aliasDictionary({
  win: 'win',
  loss: 'loss',
  forfeit: 'forfeit',
  bye: 'bye',
  'no contest': 'no-contest',
  'no-contest': 'no-contest',
});

export function lookupAlias(
  dictionary: Readonly<Record<string, string>>,
  raw: string | null,
): string | null {
  if (!raw) return null;
  if (!Object.hasOwn(dictionary, raw)) return null;
  const value = dictionary[raw];
  return typeof value === 'string' ? value : null;
}
