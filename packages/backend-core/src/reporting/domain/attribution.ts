/**
 * B3 (D-065): a contract's money goes to whoever owned the lead that most recently enrolled the
 * student before the contract was made; failing that, the student's first lead. `undefined`
 * when the student never came through a lead.
 */
export function ownerAt(
  leads: readonly { assigneeId: string | null; at: number }[],
  contractAt: number,
): string | null | undefined {
  if (!leads.length) return undefined;
  const sorted = [...leads].sort((a, b) => a.at - b.at);
  const before = sorted.filter((l) => l.at <= contractAt);
  return (before.length ? before[before.length - 1]! : sorted[0]!).assigneeId;
}
