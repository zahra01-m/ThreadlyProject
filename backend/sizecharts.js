// Standard women's size guide (sample values: change them to match your own tailoring).
// Used for every stitched product that has S, M or L sizes. Unstitched fabric and Free-size items have no chart.
const ROWS = [
  { size: 'S', chest: '86-91', hMin: 150, hMax: 160, wMin: 45, wMax: 55 },
  { size: 'M', chest: '92-97', hMin: 155, hMax: 165, wMin: 55, wMax: 65 },
  { size: 'L', chest: '98-104', hMin: 160, hMax: 170, wMin: 65, wMax: 75 },
  { size: 'XL', chest: '105-111', hMin: 165, hMax: 175, wMin: 75, wMax: 85 },
];

export function chartFor(p) {
  const sizes = (p.variants || []).map((v) => v.size);
  if (!sizes.some((s) => ROWS.some((r) => r.size === s))) return null;
  return ROWS.filter((r) => sizes.includes(r.size)).map((r) => ({ ...r, height: `${r.hMin}-${r.hMax}`, weight: `${r.wMin}-${r.wMax}` }));
}

const away = (v, min, max) => (v < min ? min - v : v > max ? v - max : 0);

export function suggest(rows, height, weight, fit) {
  const score = (r) => away(height, r.hMin, r.hMax) + 1.5 * away(weight, r.wMin, r.wMax);
  let n = 0;
  rows.forEach((r, i) => { if (score(r) < score(rows[n]) || (score(r) === score(rows[n]) && i > n)) n = i; });
  const best = rows[n];
  let pick = n;
  if (fit === 'loose' && n < rows.length - 1) pick = n + 1;
  if (fit === 'slim' && n > 0) pick = n - 1;
  const r = rows[pick];
  const outside = score(best) > 0 ? ' Your measurements are slightly outside the chart, so please check the size guide too.' : '';
  return { size: r.size, reason: `For ${height} cm and ${weight} kg, size ${best.size} matches best${pick !== n ? `; we chose ${r.size} for a ${fit} fit` : ''}.${outside}` };
}
