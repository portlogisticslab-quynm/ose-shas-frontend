// Tiêu chuẩn khả năng điều động IMO MSC.137(76) (2002), mục 5.3 — chỉ để tham khảo trên M2.
import type { ManoeuvreResult } from "./api";

export interface ImoItem {
  limit: number;
  ok: boolean;
}

/** Ngưỡng góc vượt thứ nhất của zigzag 10/10 theo L/V [s]. */
export function firstOvershootLimit10(lOverV: number): number {
  if (lOverV < 10) return 10;
  if (lOverV >= 30) return 20;
  return 5 + 0.5 * lOverV;
}

/** Ngưỡng góc vượt thứ hai của zigzag 10/10 theo L/V [s]. */
export function secondOvershootLimit10(lOverV: number): number {
  if (lOverV < 10) return 25;
  if (lOverV >= 30) return 40;
  return 17.5 + 0.75 * lOverV;
}

/** Kiểm tra theo IMO cho các chỉ số áp dụng được (A′_D, D′_T, góc vượt 10/10 và 20/20). */
export function imoCheck(res: ManoeuvreResult): Record<string, ImoItem> {
  const out: Record<string, ImoItem> = {};
  const idx = res.indices;
  const add = (k: string, limit: number) => {
    const v = idx[k];
    if (v !== null && v !== undefined) out[k] = { limit, ok: v <= limit };
  };
  if (res.kind === "turning" && Math.abs(res.input.delta_deg) === 35) {
    add("A_D", 4.5);
    add("D_T", 5);
  }
  if (res.kind === "zigzag") {
    const d = Math.abs(res.input.delta_deg);
    const c = res.input.check_deg;
    const lv = res.L_pp / (res.input.speed_kn * 1852 / 3600);
    if (d === 10 && c === 10) {
      add("osa1_deg", firstOvershootLimit10(lv));
      add("osa2_deg", secondOvershootLimit10(lv));
    } else if (d === 20 && c === 20) {
      add("osa1_deg", 25);
    }
  }
  return out;
}
