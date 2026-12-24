export interface SyntheticRow {
  boutId?: string;
  tournament?: string;
  eventDate?: string;
  athleteA?: string;
  clubA?: string;
  athleteASourceId?: string;
  athleteB?: string;
  clubB?: string;
  athleteBSourceId?: string;
  winner?: string;
  method?: string;
  weightClass?: string;
}

function cell(className: string, value?: string): string {
  return `<td class="${className}">${value ?? ''}</td>`;
}

export function renderResultsPage(options: {
  title: string;
  rows: SyntheticRow[];
  nextPath?: string;
}): string {
  const rows = options.rows
    .map((row) => {
      const attrs = [
        row.boutId ? `data-bout-id="${row.boutId}"` : '',
        row.athleteASourceId ? `data-athlete-a-id="${row.athleteASourceId}"` : '',
        row.athleteBSourceId ? `data-athlete-b-id="${row.athleteBSourceId}"` : '',
      ]
        .filter(Boolean)
        .join(' ');
      return `<tr ${attrs}>
        ${cell('tournament', row.tournament)}
        ${cell('event-date', row.eventDate)}
        ${cell('athlete-a', row.athleteA)}
        ${cell('club-a', row.clubA)}
        ${cell('athlete-b', row.athleteB)}
        ${cell('club-b', row.clubB)}
        ${cell('winner', row.winner)}
        ${cell('method', row.method)}
        ${cell('weight', row.weightClass)}
      </tr>`;
    })
    .join('\n');

  const nextLink = options.nextPath
    ? `<a rel="next" href="${options.nextPath}">Next</a>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
  <head><meta charset="utf-8"><title>${options.title}</title></head>
  <body>
    <h1>${options.title}</h1>
    <p>Synthetic Test Data. Fictional athletes only.</p>
    <table id="results">
      <thead>
        <tr>
          <th>Tournament</th><th>Date</th><th>Athlete A</th><th>Club A</th>
          <th>Athlete B</th><th>Club B</th><th>Winner</th><th>Method</th><th>Weight</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
    ${nextLink}
  </body>
</html>`;
}

export const SYNTHETIC_PAGES = {
  page1: renderResultsPage({
    title: 'Synthetic Results Page 1',
    nextPath: '/results?page=2',
    rows: [
      {
        boutId: 'SYN-BOUT-001',
        tournament: 'Synthetic Open 2026',
        eventDate: '2026-01-10',
        athleteA: 'Alex Rivera',
        clubA: 'North Mat Club',
        athleteASourceId: 'SYN-ATH-001',
        athleteB: 'Jordan Hale',
        clubB: 'Eastfolk WC',
        athleteBSourceId: 'SYN-ATH-002',
        winner: 'Alex Rivera',
        method: 'Decision',
        weightClass: '106',
      },
      {
        boutId: 'SYN-BOUT-002',
        tournament: 'Synthetic Open 2026',
        eventDate: '2026-01-10',
        athleteA: 'Sam Patel',
        clubA: 'Lakeside Youth',
        athleteASourceId: 'SYN-ATH-003',
        athleteB: 'Casey Nguyen',
        clubB: 'North Mat Club',
        athleteBSourceId: 'SYN-ATH-004',
        winner: 'Casey Nguyen',
        method: 'Fall',
        weightClass: '113',
      },
    ],
  }),
  page2: renderResultsPage({
    title: 'Synthetic Results Page 2',
    rows: [
      {
        boutId: 'SYN-BOUT-003',
        tournament: 'Synthetic Open 2026',
        eventDate: '2026-01-11',
        athleteA: 'Riley Brooks',
        clubA: 'Eastfolk WC',
        athleteASourceId: 'SYN-ATH-005',
        athleteB: 'Morgan Ellis',
        clubB: 'Lakeside Youth',
        athleteBSourceId: 'SYN-ATH-006',
        winner: 'Riley Brooks',
        method: 'Tech Fall',
        weightClass: '120',
      },
      {
        boutId: 'SYN-BOUT-004',
        tournament: 'Synthetic Open 2026',
        eventDate: '2026-01-11',
        athleteA: 'Quinn Adler',
        clubA: 'North Mat Club',
        athleteASourceId: 'SYN-ATH-007',
        athleteB: 'Jamie Cole',
        clubB: 'Eastfolk WC',
        athleteBSourceId: 'SYN-ATH-008',
        method: 'Decision',
        weightClass: '126',
      },
    ],
  }),
  correctedPage1: renderResultsPage({
    title: 'Synthetic Results Page 1 Corrected',
    rows: [
      {
        boutId: 'SYN-BOUT-001',
        tournament: 'Synthetic Open 2026',
        eventDate: '2026-01-10',
        athleteA: 'Alex Rivera',
        clubA: 'North Mat Club',
        athleteASourceId: 'SYN-ATH-001',
        athleteB: 'Jordan Hale',
        clubB: 'Eastfolk WC',
        athleteBSourceId: 'SYN-ATH-002',
        winner: 'Jordan Hale',
        method: 'Decision',
        weightClass: '106',
      },
    ],
  }),
  ambiguous: renderResultsPage({
    title: 'Synthetic Ambiguous Identities',
    rows: [
      {
        boutId: 'SYN-BOUT-010',
        tournament: 'Synthetic Duals',
        eventDate: '2026-02-01',
        athleteA: 'Taylor Kim',
        clubA: 'North Mat Club',
        athleteB: 'Drew Shaw',
        clubB: 'Lakeside Youth',
        athleteBSourceId: 'SYN-ATH-020',
        winner: 'Taylor Kim',
        method: 'Decision',
        weightClass: '132',
      },
      {
        boutId: 'SYN-BOUT-011',
        tournament: 'Synthetic Duals',
        eventDate: '2026-02-01',
        athleteA: 'Taylor Kim',
        clubA: 'Eastfolk WC',
        athleteB: 'Avery Moss',
        clubB: 'North Mat Club',
        athleteBSourceId: 'SYN-ATH-021',
        winner: 'Avery Moss',
        method: 'Fall',
        weightClass: '132',
      },
    ],
  }),
  forbidden: `<!DOCTYPE html><html lang="en"><body><h1>Access denied</h1><p>Synthetic restriction page.</p></body></html>`,
  rateLimited: `<!DOCTYPE html><html lang="en"><body><h1>Rate limit</h1><p>Too many requests.</p></body></html>`,
};
