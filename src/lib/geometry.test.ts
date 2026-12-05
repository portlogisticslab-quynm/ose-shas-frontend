import { describe, expect, it } from "vitest";
import { envelope, nums, Polyline } from "./geometry";

describe("Polyline", () => {
  // north 100 m, then east 100 m
  const pl = new Polyline([[0, 0], [100, 0], [100, 100]]);
  it("arc length and points", () => {
    expect(pl.length).toBe(200);
    expect(pl.pointAt(50)).toEqual([50, 0]);
    expect(pl.pointAt(150)).toEqual([100, 50]);
    expect(pl.pointAt(-5)).toEqual([0, 0]);
  });
  it("starboard of a northbound line is east", () => {
    expect(pl.starboardNormal(10)).toEqual([-0, 1]);
    expect(pl.offsetAt(50, 10)).toEqual([50, 10]);
    // eastbound: starboard is south
    expect(pl.offsetAt(150, 10)).toEqual([90, 50]);
  });
  it("envelope puts port on the left and breaks at missing data", () => {
    const e = envelope(pl, [50, 60], [20, null], [10, 10]);
    expect(e.port[0]).toEqual([50, -20]);
    expect(Number.isNaN(e.port[1][0])).toBe(true);
    expect(e.stbd[1]).toEqual([60, 10]);
    expect(nums([1, null])[1]).toBeNaN();
  });
});
