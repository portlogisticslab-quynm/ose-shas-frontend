import { describe, expect, it } from "vitest";
import { firstOvershootLimit10, imoCheck, secondOvershootLimit10 } from "./imo";
import type { ManoeuvreResult } from "./api";

describe("IMO MSC.137(76)", () => {
  it("10/10 limits depend on L/V", () => {
    expect(firstOvershootLimit10(5)).toBe(10);
    expect(firstOvershootLimit10(20)).toBe(15);
    expect(firstOvershootLimit10(40)).toBe(20);
    expect(secondOvershootLimit10(20)).toBe(32.5);
  });
  it("checks only the standard manoeuvres", () => {
    const base = { L_pp: 320, B: 58, n_P_rpm: 0, stop_reason: "", flags: [], reference: null, track: {} as ManoeuvreResult["track"], ship: "kvlcc2" };
    const turn = { ...base, kind: "turning", input: { delta_deg: -35, check_deg: 35, speed_kn: 15.5, duration_s: 2000 }, indices: { A_D: 3.6, D_T: 5.2 } } as ManoeuvreResult;
    expect(imoCheck(turn)).toEqual({ A_D: { limit: 4.5, ok: true }, D_T: { limit: 5, ok: false } });
    const zz = { ...base, kind: "zigzag", input: { delta_deg: 10, check_deg: 20, speed_kn: 15.5, duration_s: 2000 }, indices: { osa1_deg: 6 } } as ManoeuvreResult;
    expect(imoCheck(zz)).toEqual({});
  });
});
