import type { Actor } from "../components/Animation";

/** Bước tái lấy mẫu của vệt OSE-SB40 trong gói dữ liệu demo [s]. */
export const TRACK_DT = 5;

/** Đạo hàm sai phân trung tâm (một phía ở hai đầu) theo bước dt. */
function diff(v: readonly number[], dt: number): number[] {
  const n = v.length;
  if (n < 2) return v.map(() => 0);
  return v.map((_, i) => {
    const a = Math.max(0, i - 1);
    const b = Math.min(n - 1, i + 1);
    return (v[b] - v[a]) / ((b - a) * dt);
  });
}

/** Vệt [x, y, ψ] lấy mẫu đều TRACK_DT giây → đối tượng hoạt hình.
 *  Vận tốc qua đáy và tốc độ quay suy ra từ vệt (sai phân), không phải số đo. */
export function trackActor(rows: readonly [number, number, number][], label: string, color: string, L: number, B: number): Actor {
  const x = rows.map((r) => r[0]);
  const y = rows.map((r) => r[1]);
  const psi = rows.map((r) => r[2]);
  const vx = diff(x, TRACK_DT);
  const vy = diff(y, TRACK_DT);
  return {
    label,
    color,
    L,
    B,
    t: rows.map((_, i) => i * TRACK_DT),
    x,
    y,
    psi_deg: psi,
    speed_ms: vx.map((v, i) => Math.hypot(v, vy[i])),
    r_deg_s: diff(psi, TRACK_DT),
  };
}
