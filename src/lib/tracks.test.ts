import { describe, expect, it } from "vitest";
import { trackActor, TRACK_DT } from "./tracks";

describe("trackActor", () => {
  it("builds the time axis and derives speed and rate of turn", () => {
    // 5 m/s north, heading increasing 1° per sample
    const rows: [number, number, number][] = [0, 1, 2, 3].map((i) => [i * 5 * TRACK_DT, 0, 10 + i]);
    const a = trackActor(rows, "x", "red", 185, 28);
    expect(a.t).toEqual([0, 5, 10, 15]);
    expect(a.speed_ms!.every((v) => Math.abs(v - 5) < 1e-9)).toBe(true);
    expect(a.r_deg_s![1]).toBeCloseTo(1 / TRACK_DT);
  });
});
