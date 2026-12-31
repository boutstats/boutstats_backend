// Invented tournament names and IDs. Only the column and link patterns
// are observations documented in BOUT-003; no source HTML is reproduced.
export function syntheticCatalogRow(
  id: string,
  name = `Synthetic Tournament ${id}`,
  date = '12/29/2026',
): string {
  return `<tr><td>${name}</td><td>${date}</td><td>
    <a href="/usaw_results/${id}/results">Results</a>
    <a href="/usaw_results/${id}/placements">Placements</a>
  </td></tr>`;
}

export function syntheticCatalogPage(rows: string[]): string {
  return `<!doctype html><html><head><title>Synthetic Test Data</title></head>
  <body><h1>Current Event Results</h1>
    <table><thead><tr><th>Event</th><th>Date</th><th>Actions</th></tr></thead>
      <tbody>${rows.join('')}</tbody>
    </table>
    <a rel="next" href="/usaw_results?page=2">Next</a>
  </body></html>`;
}

export const SYNTHETIC_USAW_CATALOG = syntheticCatalogPage([
  syntheticCatalogRow('900000001', 'Synthetic &amp; Invitational'),
  syntheticCatalogRow('900000002', 'Synthetic Open', '02/29/2024'),
]);
