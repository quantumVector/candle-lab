import { describe, expect, it } from "vitest";
import { demoDistribution } from "./demo-distribution";
import { isProbabilityDistribution } from "./distribution";

describe("probability distribution", () => {
  it("validates the fixed, immutable demo data", () => {
    expect(demoDistribution).toEqual({ up: 62, down: 25, flat: 13 });
    expect(Object.isFrozen(demoDistribution)).toBe(true);
    expect(isProbabilityDistribution(demoDistribution)).toBe(true);
  });

  it.each([
    { up: 0, down: 100, flat: 0 },
    { up: 0.1 + 0.2, down: 33.3, flat: 66.4 },
    { up: 62, down: 25, flat: 13 - 1e-9 },
  ])("accepts valid percentages and rounding noise in %j", (distribution) => {
    expect(isProbabilityDistribution(distribution)).toBe(true);
  });

  it.each([
    { up: -1, down: 51, flat: 50 },
    { up: 62, down: Number.NaN, flat: 13 },
    { up: 62, down: 25, flat: Number.POSITIVE_INFINITY },
    { up: 62, down: 25, flat: Number.NEGATIVE_INFINITY },
    { up: 61, down: 25, flat: 13 },
    { up: 62, down: 25, flat: 13 + 1e-6 },
  ])("rejects invalid percentages or totals in %j", (distribution) => {
    expect(isProbabilityDistribution(distribution)).toBe(false);
  });
});
