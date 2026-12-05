// Hình học trục tuyến: tọa độ (x Bắc, y Đông) [m], như API.
import type { Pt } from "./api";

export class Polyline {
  readonly s: number[];
  constructor(readonly pts: readonly Pt[]) {
    if (pts.length < 2) throw new Error("polyline needs ≥ 2 points");
    this.s = [0];
    for (let i = 1; i < pts.length; i++) this.s.push(this.s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  get length(): number {
    return this.s[this.s.length - 1];
  }
  private seg(s: number): number {
    let lo = 0;
    let hi = this.s.length - 2;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.s[mid] <= s) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }
  /** Điểm tại độ dài cung s (kẹp trong [0, L]). */
  pointAt(s: number): Pt {
    const c = Math.min(Math.max(s, 0), this.length);
    const i = this.seg(c);
    const w = (c - this.s[i]) / (this.s[i + 1] - this.s[i]);
    const a = this.pts[i];
    const b = this.pts[i + 1];
    return [a[0] + w * (b[0] - a[0]), a[1] + w * (b[1] - a[1])];
  }
  /** Véc tơ đơn vị pháp tuyến phía mạn phải của đoạn chứa s: (−t_e, t_n). */
  starboardNormal(s: number): Pt {
    const i = this.seg(Math.min(Math.max(s, 0), this.length));
    const a = this.pts[i];
    const b = this.pts[i + 1];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
  }
  /** Điểm cách trục `offset` mét (dương = mạn phải) tại s. */
  offsetAt(s: number, offset: number): Pt {
    const p = this.pointAt(s);
    const n = this.starboardNormal(s);
    return [p[0] + offset * n[0], p[1] + offset * n[1]];
  }
}

/** Biên vùng (mạn trái, mạn phải) từ khoảng cách tới trục theo từng trạm; trạm thiếu số liệu → NaN. */
export function envelope(line: Polyline, stations: readonly number[], port: readonly (number | null)[], stbd: readonly (number | null)[]): { port: Pt[]; stbd: Pt[] } {
  const nan: Pt = [NaN, NaN];
  return {
    port: stations.map((s, i) => (port[i] === null || !Number.isFinite(port[i]!) ? nan : line.offsetAt(s, -(port[i] as number)))),
    stbd: stations.map((s, i) => (stbd[i] === null || !Number.isFinite(stbd[i]!) ? nan : line.offsetAt(s, stbd[i] as number))),
  };
}

/** null → NaN để vẽ (ngắt đoạn). */
export const nums = (a: readonly (number | null)[]): number[] => a.map((v) => (v === null ? NaN : v));
