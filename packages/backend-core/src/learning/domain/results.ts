/** "Nguyễn Văn An" becomes "Nguyễn V. A.": published results never carry a child's full name. */
export function maskName(name: string): string {
  const [first = '', ...rest] = name.trim().split(/\s+/);
  const initial = (word: string) => `${[...word][0]!.toUpperCase()}.`;
  if (rest.length === 0) return first ? initial(first) : '—';
  return [first, ...rest.map(initial)].join(' ');
}

interface Scored {
  round: number;
  score: number | null;
  pastScores: number[];
}

/** Who went furthest comes first, then the best score of that round. Unscored work is left out. */
export function ranking<T extends Scored>(entries: readonly T[]) {
  const scored = entries
    .map((entry) => ({ entry, score: entry.score ?? null }))
    .filter((e) => e.score !== null || e.entry.pastScores.length > 0)
    .sort((a, b) => b.entry.round - a.entry.round || (b.score ?? -1) - (a.score ?? -1));
  let rank = 0;
  return scored.map((e, index) => {
    const before = scored[index - 1];
    // Equal results share a place.
    if (!before || before.entry.round !== e.entry.round || before.score !== e.score) {
      rank = index + 1;
    }
    return { ...e, rank };
  });
}
