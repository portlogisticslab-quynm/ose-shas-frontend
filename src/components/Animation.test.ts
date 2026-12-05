import { describe, expect, it } from "vitest";
import { sampleAt } from "./Animation";

describe("sampleAt", () => {
  it("interpolates and clamps", () => {
    const t = [0, 10, 20];
    const v = [0, 100, 50];
    expect(sampleAt(t, v, 5)).toBe(50);
    expect(sampleAt(t, v, 15)).toBe(75);
    expect(sampleAt(t, v, -1)).toBe(0);
    expect(sampleAt(t, v, 99)).toBe(50);
  });
});
