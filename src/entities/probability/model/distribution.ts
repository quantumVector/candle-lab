export type ProbabilityDistribution = Readonly<{
  up: number;
  down: number;
  flat: number;
}>;

const TOTAL_TOLERANCE = 1e-8;

/** Values are percentage points. */
export function isProbabilityDistribution({ up, down, flat }: ProbabilityDistribution): boolean {
  return [up, down, flat].every((value) => Number.isFinite(value) && value >= 0) &&
    Math.abs(up + down + flat - 100) <= TOTAL_TOLERANCE;
}
