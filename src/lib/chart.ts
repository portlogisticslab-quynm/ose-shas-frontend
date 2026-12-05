// Hàm thuần cho biểu đồ SVG: thang đo, vạch chia "đẹp", định dạng số kiểu Việt Nam.

export interface Range {
  min: number;
  max: number;
}

/** Khoảng bao của các mảng số (bỏ qua NaN/null); khoảng rỗng trả [0, 1]. */
export function extent(...arrays: ReadonlyArray<ReadonlyArray<number | null>>): Range {
  let min = Infinity;
  let max = -Infinity;
  for (const a of arrays)
    for (const v of a) {
      if (v === null || !Number.isFinite(v)) continue;
      if (v < min) min = v;
      if (v > max) max = v;
    }
  if (!Number.isFinite(min)) return { min: 0, max: 1 };
  if (min === max) return { min: min - 1, max: max + 1 };
  return { min, max };
}

/** Bước chia 1, 2, 5 × 10^k cho khoảng [min, max] với khoảng `count` vạch. */
export function niceStep(span: number, count = 5): number {
  if (!(span > 0)) return 1;
  const raw = span / Math.max(1, count);
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / p;
  const m = f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10;
  return m * p;
}

/** Vạch chia và khoảng đã mở rộng tới bội số của bước. */
export function niceTicks(r: Range, count = 5): { ticks: number[]; range: Range } {
  const step = niceStep(r.max - r.min, count);
  const lo = Math.floor(r.min / step) * step;
  const hi = Math.ceil(r.max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step * 1e-9; v += step) ticks.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return { ticks, range: { min: lo, max: hi } };
}

/** Ánh xạ tuyến tính từ miền dữ liệu sang pixel. */
export function scale(domain: Range, px0: number, px1: number): (v: number) => number {
  const k = (px1 - px0) / (domain.max - domain.min || 1);
  return (v) => px0 + (v - domain.min) * k;
}

/** Mở rộng hai khoảng để tỷ lệ trục bằng nhau trong khung w × h pixel. */
export function equalAspect(rx: Range, ry: Range, w: number, h: number): [Range, Range] {
  const sx = (rx.max - rx.min) / w;
  const sy = (ry.max - ry.min) / h;
  const s = Math.max(sx, sy);
  const cx = (rx.max + rx.min) / 2;
  const cy = (ry.max + ry.min) / 2;
  return [
    { min: cx - (s * w) / 2, max: cx + (s * w) / 2 },
    { min: cy - (s * h) / 2, max: cy + (s * h) / 2 },
  ];
}

/** Số theo kiểu Việt Nam: dấu phẩy thập phân, dấu chấm phân nghìn. */
export function fmt(v: number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "–";
  if (Math.abs(v) < 0.5 * Math.pow(10, -digits)) v = 0; // tránh "-0"
  return v.toLocaleString("vi-VN", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** Đường gấp khúc SVG; điểm không hữu hạn ngắt đoạn. */
export function pathD(xs: readonly number[], ys: readonly number[], fx: (v: number) => number, fy: (v: number) => number): string {
  let d = "";
  let pen = false;
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    const y = ys[i];
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      pen = false;
      continue;
    }
    d += `${pen ? "L" : "M"}${fx(x).toFixed(1)},${fy(y).toFixed(1)}`;
    pen = true;
  }
  return d;
}

/** Đường bao thân tàu (mũi nhọn) ở vị trí (x Bắc, y Đông), hướng psi [độ]; trả về các điểm (Đông, Bắc). */
export function hullOutline(x: number, y: number, psiDeg: number, L: number, B: number): [number, number][] {
  const p = (psiDeg * Math.PI) / 180;
  const c = Math.cos(p);
  const s = Math.sin(p);
  const local: [number, number][] = [
    [L / 2, 0],
    [0.3 * L, B / 2],
    [-L / 2, B / 2],
    [-L / 2, -B / 2],
    [0.3 * L, -B / 2],
  ];
  // điểm thân tàu (dọc +mũi, ngang +mạn phải) → (Bắc, Đông)
  return local.map(([a, b]) => [y + a * s + b * c, x + a * c - b * s]);
}
