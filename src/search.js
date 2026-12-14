// Rows: [emoji, groupIndex, nameEn, nameEs, searchText]
// searchText is "|term|term|...|", every term already normalized at build time.
export const MIN_QUERY_LENGTH = 3;
const TEXT = 4;

export function normalize(s) {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

// Lower is better; Infinity means no match.
function scoreTerm(text, q) {
  if (text.includes('|' + q + '|')) return 0;
  if (text.includes('|' + q)) return 1;
  if (text.includes(' ' + q)) return 2;
  if (text.includes(q)) return 3;
  return Infinity;
}

export function search(rows, query) {
  const q = normalize(query);
  if (q.length < MIN_QUERY_LENGTH) return [];
  const terms = q.split(/\s+/);
  const hits = [];
  for (let i = 0; i < rows.length; i++) {
    const text = rows[i][TEXT];
    let score = 0;
    for (const t of terms) {
      score += scoreTerm(text, t);
      if (score === Infinity) break;
    }
    if (score !== Infinity) hits.push({ score, i });
  }
  hits.sort((a, b) => a.score - b.score || a.i - b.i);
  return hits.map((h) => rows[h.i]);
}
