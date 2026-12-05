import { describe, expect, it } from "vitest";
import { equalAspect, extent, fmt, hullOutline, niceStep, niceTicks, pathD, scale } from "./chart";

describe("chart helpers", () => {
  it("extent ignores NaN/null and widens a single value", () => {
    expect(extent([1, NaN, 3], [null, -2])).toEqual({ min: -2, max: 3 });
    expect(extent([5])).toEqual({ min: 4, max: 6 });
    expect(extent([])).toEqual({ min: 0, max: 1 });
  });
  it("nice steps are 1, 2, 5 × 10^k", () => {
    expect(niceStep(10)).toBe(2);
    expect(niceStep(0.37)).toBe(0.05);
    expect(niceStep(1200)).toBe(200);
  });
  it("ticks cover the range", () => {
    const { ticks, range } = niceTicks({ min: -3.2, max: 7.9 });
    expect(range.min).toBeLessThanOrEqual(-3.2);
    expect(range.max).toBeGreaterThanOrEqual(7.9);
    expect(ticks).toContain(0);
  });
  it("scale maps linearly", () => {
    const f = scale({ min: 0, max: 10 }, 100, 0);
    expect(f(0)).toBe(100);
    expect(f(5)).toBe(50);
  });
  it("equal aspect keeps metres per pixel equal", () => {
    const [rx, ry] = equalAspect({ min: 0, max: 100 }, { min: 0, max: 10 }, 200, 100);
    expect((rx.max - rx.min) / 200).toBeCloseTo((ry.max - ry.min) / 100);
  });
  it("Vietnamese number format", () => {
    expect(fmt(1234.5, 1)).toBe("1.234,5");
    expect(fmt(null)).toBe("–");
    expect(fmt(-0.004, 2)).toBe("0,00");
    expect(fmt(-0.4, 0)).toBe("0");
  });
  it("path breaks at non-finite points", () => {
    const id = (v: number) => v;
    expect(pathD([0, 1, NaN, 3], [0, 1, 2, 3], id, id)).toBe("M0.0,0.0L1.0,1.0M3.0,3.0");
  });
  it("hull bow points along the heading (north-up, east-right)", () => {
    const north = hullOutline(0, 0, 0, 100, 20);
    expect(north[0]).toEqual([0, 50]); // bow 50 m north
    const east = hullOutline(0, 0, 90, 100, 20);
    expect(east[0][0]).toBeCloseTo(50); // bow 50 m east
    expect(east[0][1]).toBeCloseTo(0);
  });
});
