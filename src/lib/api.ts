// Kiểu dữ liệu và lời gọi API demo (ose_shas.api, ADR-0007). Giao diện không tự soạn nhãn:
// nhãn định vị, nhãn HBA và nguồn đều lấy từ /api/meta.

export interface Meta {
  version: string;
  positioning: string;
  hba_label: string;
  sources: { r6: string; rts: string };
  ships: string[];
  ose_sb40_case: boolean;
  limits: Record<string, [number, number]>;
}

export interface Ship {
  id: string;
  name: string;
  status: string;
  source: string;
  L_pp: number;
  B: number;
  d: number;
  C_b: number;
  displacement_volume: number;
  x_G: number;
  U0_kn: number;
  delta_max_deg: number;
  delta_rate_deg_s: number;
  D_P: number;
  A_R: number;
  has_windage: boolean;
  validated_domain: { water: string; beta_max_deg: number | null; r_nd_max: number | null };
}

export interface Forces {
  ship: string;
  n_P_rpm: number;
  units: { force: string; moment: string };
  forces: Record<string, number>;
  rudder: { alpha_R_deg: number; U_R_m_s: number };
  propeller: { J_P: number; K_T: number; w_P: number };
  outside_validated_domain: boolean;
}

export type Kind = "turning" | "zigzag";

export interface Track {
  t: number[];
  x: number[];
  y: number[];
  psi_deg: number[];
  u: number[];
  v_m: number[];
  r_deg_s: number[];
  delta_deg: number[];
}

export interface ManoeuvreResult {
  ship: string;
  kind: Kind;
  input: { delta_deg: number; check_deg: number; speed_kn: number; duration_s: number };
  L_pp: number;
  B: number;
  n_P_rpm: number;
  stop_reason: string;
  flags: string[];
  display_until_s?: number;
  indices: Record<string, number | null>;
  reference: { source: string; values: Record<string, number | string> } | null;
  track: Track;
}

export interface ValidationRow {
  case: string;
  index: string;
  ose_shas: number | null;
  r6_simulated: number;
  r6_experiment: number | null;
  deviation: number | null;
  unit: string;
  limit: number;
  passed: boolean;
}

export interface Validation {
  criterion: string;
  rows: ValidationRow[];
  passed: boolean;
  source: string;
  note: string;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Số lần gửi lại khi máy chủ bận (429, hoặc 503 có Retry-After). */
export const BUSY_RETRIES = 3;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Thời gian chờ trước lần gửi lại [ms]: theo Retry-After, mặc định 5 s, tối đa 20 s. */
export function retryDelay(res: Response): number | null {
  const ra = res.headers.get("Retry-After");
  if (res.status === 429) return Math.min(20, Number(ra) || 5) * 1000;
  if (res.status === 503 && ra !== null) return Math.min(20, Number(ra) || 5) * 1000;
  return null;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res = await fetch(path, init);
  for (let i = 0; i < BUSY_RETRIES; i++) {
    const wait = retryDelay(res);
    if (wait === null) break;
    await sleep(wait + Math.random() * 1000); // rải đều để cả lớp không gửi lại cùng lúc
    res = await fetch(path, init);
  }
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = (await res.json()) as { detail?: unknown };
      if (typeof body.detail === "string") detail = body.detail;
    } catch {
      /* không có thân JSON */
    }
    if (res.status === 429) detail = "Quá nhiều yêu cầu từ mạng của bạn, vui lòng thử lại sau ít phút";
    throw new ApiError(res.status, detail);
  }
  return (await res.json()) as T;
}

export const api = {
  meta: () => request<Meta>("/api/meta"),
  ships: () => request<Ship[]>("/api/ships"),
  forces: (p: { ship: string; speed_kn: number; drift_deg: number; r_nd: number; delta_deg: number }) =>
    request<Forces>(
      "/api/forces?" +
        new URLSearchParams(Object.entries(p).map(([k, v]) => [k, String(v)])).toString(),
    ),
  manoeuvre: (body: {
    ship: string;
    kind: Kind;
    delta_deg: number;
    speed_kn?: number | null;
    check_deg?: number | null;
  }) =>
    request<ManoeuvreResult>("/api/manoeuvre", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  validationKvlcc2: () => request<Validation>("/api/validation/kvlcc2"),
};

// ---- OSE-SB40 (M3, M4, M5) ----

export type Pt = [number, number];

export interface Sma {
  mean_port: (number | null)[];
  mean_stbd: (number | null)[];
  sma_port: (number | null)[];
  sma_stbd: (number | null)[];
  max_port: (number | null)[];
  max_stbd: (number | null)[];
}

export interface OfficialResult {
  set: string;
  report: string;
  role: string;
  n_rts: number;
  n_hba: number;
  "G3_5_fraction_in_0.8_1.2": number;
  "G3_5b_fraction_per_side_20pct": number;
  centre_shift_median_m: number;
  width_ratio_median: number;
  G3_5_passed: boolean;
  G3_5b_passed: boolean;
}

export interface GroupEnv {
  wind_speed?: number;
  wind_from_deg?: number;
  current?: string;
}

export interface CaseSb40 {
  case: string;
  credit: string;
  hba_label: string;
  validated_domain: string;
  known_limits: string;
  channel: { centerline: Pt[]; port: Pt[]; starboard: Pt[] };
  stations: number[];
  half_width_port: number[];
  half_width_stbd: number[];
  groups: Record<string, { label: string; n_runs: number; env: GroupEnv }>;
  official: Record<string, OfficialResult>;
  bend: { s_start_m: number; s_end_m: number; angle_deg: number; radius_m: number };
  design_ship: { B: number; T: number; L_pp: number; L_oa: number | null; C_b: number };
  group?: { id: string; label: string; sma_rts: Sma; tracks_rts: [number, number, number][][] };
}

export interface HbaRun {
  hba_label: string;
  pilot: string;
  group: string;
  label: string;
  n_runs: number;
  seed: number;
  validated_domain: string;
  known_limits: string;
  metrics: { G3_5_fraction: number | null; G3_5b_fraction: number | null; width_ratio_median: number | null; sections: number };
  thresholds: { G3_5: number; G3_5b: number };
  note: string;
  official: OfficialResult | null;
  sma_rts: Sma;
  sma_hba: Sma;
  tracks_hba: [number, number, number][][];
  rudder_mean_abs_deg: number;
  wall_time_s: number;
}

export interface ChannelWidthParams {
  B: number;
  speed_kn: number;
  manoeuvrability: "good" | "moderate" | "poor";
  exposure: "outer" | "inner";
  cross_wind_kn: number;
  cross_current_kn: number;
  long_current_kn: number;
  wave_Hs_m: number;
  aids: "excellent" | "good" | "moderate";
  bottom: "smooth_soft" | "rough_hard";
  h_over_T: number;
  bank_red: "gentle" | "sloping" | "steep";
  bank_green: "gentle" | "sloping" | "steep";
  two_way: boolean;
  L_oa?: number;
  C_b?: number;
  R_c?: number;
}

export interface ChannelWidth {
  method: string;
  speed_class: string;
  B: number;
  W_BM_B: number;
  W_i_B: Record<string, number>;
  sum_W_i_B: number;
  W_BR_B: number;
  W_BG_B: number;
  W_p_B: number;
  straight_B: number;
  straight_m: number;
  warnings: string[];
  bend: { a: number; R_c: number; R_c_over_L_oa: number; dW_drift_m: number; dW_response_m: number; dW_m: number; lanes: number; total_m: number; note: string | null } | null;
  source: string;
  turning_radius_Loa_table: Record<string, number>;
}

export const sb40Api = {
  case: (group?: string) => request<CaseSb40>("/api/cases/ose-sb40" + (group ? `?group=${encodeURIComponent(group)}` : "")),
  hbaRun: (body: { group: string; n_runs: number; seed: number }) =>
    request<HbaRun>("/api/hba/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  channelWidth: (p: ChannelWidthParams) =>
    request<ChannelWidth>(
      "/api/channel-width?" +
        new URLSearchParams(Object.entries(p).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)])).toString(),
    ),
};
