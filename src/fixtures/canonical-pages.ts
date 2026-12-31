export interface CanonicalSyntheticRow {
  boutId?: string;
  tournament?: string;
  tournamentExternalId?: string;
  eventDate?: string;
  discipline?: string;
  ageDivision?: string;
  athleteA?: string;
  clubA?: string;
  athleteASourceId?: string;
  athleteB?: string;
  clubB?: string;
  athleteBSourceId?: string;
  winner?: string;
  winnerExternalId?: string;
  outcome?: string;
  method?: string;
  weightClass?: string;
}

function cell(className: string, value?: string): string {
  return `<td class="${className}">${value ?? ''}</td>`;
}

export function renderCanonicalResultsPage(options: {
  title: string;
  rows: CanonicalSyntheticRow[];
}): string {
  const rows = options.rows
    .map((row) => {
      const attrs = [
        row.boutId ? `data-bout-id="${row.boutId}"` : '',
        row.tournamentExternalId
          ? `data-tournament-id="${row.tournamentExternalId}"`
          : '',
        row.discipline ? `data-discipline="${row.discipline}"` : '',
        row.ageDivision ? `data-age-division="${row.ageDivision}"` : '',
        row.athleteASourceId ? `data-athlete-a-id="${row.athleteASourceId}"` : '',
        row.athleteBSourceId ? `data-athlete-b-id="${row.athleteBSourceId}"` : '',
        row.winnerExternalId ? `data-winner-id="${row.winnerExternalId}"` : '',
        row.outcome ? `data-outcome="${row.outcome}"` : '',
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

  return `<!DOCTYPE html>
<html lang="en">
  <head><meta charset="utf-8"><title>${options.title}</title></head>
  <body>
    <h1>${options.title}</h1>
    <p>Synthetic Test Data. Fictional athletes only. Extra attributes are synthetic contract fields, not USA Wrestling source fields.</p>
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
  </body>
</html>`;
}

const COMPLETE_ROW: CanonicalSyntheticRow = {
  boutId: 'SYN-HTML-001',
  tournament: 'Synthetic Canonical HTML Open',
  tournamentExternalId: 'SYN-TOUR-HTML-001',
  eventDate: '2026-01-10',
  discipline: 'Folkstyle',
  ageDivision: 'U16',
  athleteA: 'Alex Rivera',
  clubA: 'North Mat Club',
  athleteASourceId: 'SYN-ATH-001',
  athleteB: 'Jordan Hale',
  clubB: 'Eastfolk WC',
  athleteBSourceId: 'SYN-ATH-002',
  winner: 'Alex Rivera',
  winnerExternalId: 'SYN-ATH-001',
  outcome: 'win',
  method: 'Decision',
  weightClass: '106 lb',
};

export const CANONICAL_HTML_PAGES = {
  complete: renderCanonicalResultsPage({
    title: 'Synthetic Canonical HTML Results',
    rows: [COMPLETE_ROW],
  }),
  reimport: renderCanonicalResultsPage({
    title: 'Synthetic Canonical HTML Reimport',
    rows: [{ ...COMPLETE_ROW, weightClass: '106 lbs' }],
  }),
  corrected: renderCanonicalResultsPage({
    title: 'Synthetic Canonical HTML Correction',
    rows: [
      {
        ...COMPLETE_ROW,
        winner: 'Jordan Hale',
        winnerExternalId: 'SYN-ATH-002',
      },
    ],
  }),
  ambiguousWinner: renderCanonicalResultsPage({
    title: 'Synthetic Canonical HTML Ambiguous Winner',
    rows: [
      {
        boutId: 'SYN-HTML-AMB-001',
        tournament: 'Synthetic Canonical HTML Open',
        tournamentExternalId: 'SYN-TOUR-HTML-001',
        eventDate: '2026-01-10',
        discipline: 'Folkstyle',
        ageDivision: 'U16',
        athleteA: 'Taylor Kim',
        clubA: 'North Mat Club',
        athleteASourceId: 'SYN-ATH-101',
        athleteB: 'Taylor Kim',
        clubB: 'Eastfolk WC',
        athleteBSourceId: 'SYN-ATH-201',
        winner: 'Taylor Kim',
        outcome: 'win',
        method: 'Decision',
        weightClass: '113 lb',
      },
    ],
  }),
};
