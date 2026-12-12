import { expect, it } from "vitest";
import { sliderMaximum, sliderPosition, sliderSize, sliderTrackMaximum } from "./slider-range";

it.each([
  [0, 8], [1, 8], [8, 8], [8.25, 12], [12, 12], [12.25, 16],
  [999_999.75, 1_000_000],
  [2_251_799_813_685_247.5, 2_251_799_813_685_247.75],
  [2_251_799_813_685_247.75, 2_251_799_813_685_247.75],
])("shows size %d inside the tick-aligned range 0–%d", (size, expectedMaximum) => {
  const maximum = sliderMaximum(size);
  expect(maximum).toBe(expectedMaximum);
  expect(maximum).toBeGreaterThanOrEqual(size);
  expect(Number.isSafeInteger(maximum / 0.25)).toBe(true);
});

it("projects extreme native track positions to safe ticks with exact endpoints", () => {
  const maximum = Number.MAX_SAFE_INTEGER / 4;
  const trackMaximum = sliderTrackMaximum(maximum);
  expect(sliderTrackMaximum(12)).toBe(12);
  expect(sliderPosition(8.25, 12)).toBe(8.25);
  expect(sliderSize(8.25, 12)).toBe(8.25);
  expect(sliderPosition(0, maximum)).toBe(0);
  expect(sliderPosition(maximum, maximum)).toBe(trackMaximum);
  expect(sliderSize(0, maximum)).toBe(0);
  expect(sliderSize(trackMaximum, maximum)).toBe(maximum);
  const middle = sliderSize(trackMaximum / 2, maximum);
  expect(middle).toBe(1_125_899_906_842_624);
  expect(sliderPosition(middle, maximum)).toBe(trackMaximum / 2);
});
