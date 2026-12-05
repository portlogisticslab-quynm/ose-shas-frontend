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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = (await res.json()) as { detail?: unknown };
      if (typeof body.detail === "string") detail = body.detail;
    } catch {
      /* không có thân JSON */
    }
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
