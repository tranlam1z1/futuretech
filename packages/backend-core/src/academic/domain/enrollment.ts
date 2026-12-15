export type Warning = 'AGE' | 'PREREQUISITE';

/** Completed years on `at`; a 29 February birthday counts from 1 March. */
export function ageOn(birthDate: string, at: Date): number {
  const [year, month, day] = birthDate.split('-').map(Number) as [number, number, number];
  let age = at.getUTCFullYear() - year;
  const before =
    at.getUTCMonth() + 1 < month || (at.getUTCMonth() + 1 === month && at.getUTCDate() < day);
  if (before) age -= 1;
  return age;
}

/** Soft checks: they inform the person enrolling and are recorded when overridden. */
export function enrollmentWarnings(
  input: {
    birthDate: string;
    ageMin: number;
    ageMax: number;
    prerequisiteId: string | null;
    /** Courses the student has finished. */
    finished: ReadonlySet<string>;
  },
  at: Date,
): Warning[] {
  const warnings: Warning[] = [];
  const age = ageOn(input.birthDate, at);
  if (age < input.ageMin || age > input.ageMax) warnings.push('AGE');
  if (input.prerequisiteId && !input.finished.has(input.prerequisiteId)) {
    warnings.push('PREREQUISITE');
  }
  return warnings;
}
