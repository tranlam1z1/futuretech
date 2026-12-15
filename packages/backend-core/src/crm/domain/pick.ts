export interface Candidate {
  id: string;
  lastAssignedAt: Date | null;
}

/** Round-robin: the person who has waited longest; someone never assigned goes first. */
export function pickNext(candidates: readonly Candidate[]): string | null {
  const sorted = [...candidates].sort((a, b) => {
    const x = a.lastAssignedAt?.getTime() ?? -Infinity;
    const y = b.lastAssignedAt?.getTime() ?? -Infinity;
    return x === y ? a.id.localeCompare(b.id) : x < y ? -1 : 1;
  });
  return sorted[0]?.id ?? null;
}
