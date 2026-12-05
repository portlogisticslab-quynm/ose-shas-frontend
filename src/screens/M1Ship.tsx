import { useEffect, useMemo, useState } from "react";
import { api, type Forces, type Ship } from "../lib/api";
import { fmt } from "../lib/chart";
import { useAsync } from "../lib/useApi";
import { Explain, Formula } from "../components/Explain";
import { Badge, ErrorBox, Loading } from "../components/Status";

interface Params {
  speed_kn: number;
  drift_deg: number;
  r_nd: number;
  delta_deg: number;
}

const COMPONENTS = [
  { key: "H", label: "Thân tàu", color: "var(--c-hull)" },
  { key: "P", label: "Chân vịt", color: "var(--c-prop)" },
  { key: "R", label: "Bánh lái", color: "var(--c-rudder)" },
] as const;

export function M1Ship() {
  const ships = useAsync(api.ships, []);
  const [shipId, setShipId] = useState("kvlcc2");
  const ship = ships.data?.find((s) => s.id === shipId) ?? null;
  const [p, setP] = useState<Params>({ speed_kn: 15.5, drift_deg: 0, r_nd: 0, delta_deg: 0 });
  useEffect(() => {
    if (ship) setP({ speed_kn: Math.round(ship.U0_kn * 2) / 2, drift_deg: 0, r_nd: 0, delta_deg: 0 });
  }, [ship]);

  const [forces, setForces] = useState<Forces | null>(null);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    let live = true;
    const t = window.setTimeout(() => {
      api.forces({ ship: shipId, ...p }).then(
        (f) => live && (setForces(f), setError(null)),
        (e: unknown) => live && setError(e),
      );
    }, 150);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [shipId, p]);

  if (ships.error) return <ErrorBox error={ships.error} />;
  if (!ships.data) return <Loading />;

  return (
    <div className="screen">
      <section className="card">
        <div className="ship-tabs" role="radiogroup" aria-label="Chọn tàu">
          {ships.data.map((s) => (
            <button key={s.id} role="radio" aria-checked={s.id === shipId} className={s.id === shipId ? "on" : ""} onClick={() => setShipId(s.id)}>
              {s.name}
            </button>
          ))}
        </div>
        {ship && <ShipFacts ship={ship} />}
      </section>

      <div className="two-col">
        <section className="card">
          <h2>Trạng thái tức thời</h2>
          <Slider label="Vận tốc V" unit="kn" min={2} max={18} step={0.5} value={p.speed_kn} onChange={(v) => setP({ ...p, speed_kn: v })} />
          <Slider label="Góc trôi β" unit="°" min={-30} max={30} step={1} value={p.drift_deg} onChange={(v) => setP({ ...p, drift_deg: v })} />
          <Slider label="Tốc độ quay r′ = rL/U" unit="" min={-1} max={1} step={0.05} value={p.r_nd} onChange={(v) => setP({ ...p, r_nd: v })} />
          <Slider label="Góc lái δ" unit="°" min={-35} max={35} step={1} value={p.delta_deg} onChange={(v) => setP({ ...p, delta_deg: v })} />
          <p className="hint">Chân vịt quay ở vòng quay tự hành ứng với V khi chạy thẳng{forces ? `: ${fmt(forces.n_P_rpm, 1)} vòng/phút` : ""}.</p>
          {forces?.outside_validated_domain && (
            <p>
              <Badge tone="warn">Ngoài miền kiểm định</Badge> Hệ số được hỗ trợ bởi thí nghiệm đến |β| ≤ {fmt(ship?.validated_domain.beta_max_deg ?? null, 0)}°, |r′| ≤ {fmt(ship?.validated_domain.r_nd_max ?? null, 1)}. Kết quả ngoài miền này chỉ để minh họa xu hướng.
            </p>
          )}
        </section>
        <section className="card">
          <h2>Lực và mômen</h2>
          {error ? <ErrorBox error={error} /> : !forces ? <Loading /> : <ForceBars f={forces} />}
        </section>
      </div>

      <Explain>
        <p>
          Mô hình MMG tách lực tác dụng lên tàu thành ba thành phần: thân tàu (H), chân vịt (P) và bánh lái (R). Mỗi thành phần được mô tả bằng hệ số rút ra từ thí nghiệm mô hình.
        </p>
        <Formula>X = X_H + X_P + X_R &nbsp;&nbsp; Y = Y_H + Y_R &nbsp;&nbsp; N = N_H + N_R</Formula>
        <Formula>β = atan(−v_m / u) &nbsp;&nbsp; r′ = r·L / U &nbsp;&nbsp; v′_m = −sin β</Formula>
        <Formula>Y′_H = Y_v v′ + Y_r r′ + Y_vvv v′³ + Y_vvr v′²r′ + Y_vrr v′r′² + Y_rrr r′³</Formula>
        <p>Thử các bước sau:</p>
        <ol>
          <li>Khi β = 0, r′ = 0, δ = 0, tổng X ≈ 0: lực đẩy chân vịt cân bằng lực cản thân tàu (điểm tự hành).</li>
          <li>Tăng δ: lực ngang bánh lái Y_R nhỏ, nhưng do bánh lái nằm ở đuôi tàu nên mômen N_R lớn, làm tàu quay.</li>
          <li>Khi tàu quay ổn định (β &gt; 0, r′ &gt; 0), mômen thân tàu N_H cân bằng với N_R.</li>
        </ol>
        <p className="muted">
          Đọc thêm: Yasukawa &amp; Yoshimura (2015), mục 2–3 [R6].
        </p>
      </Explain>
    </div>
  );
}

function ShipFacts({ ship }: { ship: Ship }) {
  return (
    <>
      <dl className="facts">
        <div><dt>L<sub>pp</sub></dt><dd>{fmt(ship.L_pp, 0)} m</dd></div>
        <div><dt>B</dt><dd>{fmt(ship.B, 1)} m</dd></div>
        <div><dt>d</dt><dd>{fmt(ship.d, 1)} m</dd></div>
        <div><dt>C<sub>b</sub></dt><dd>{fmt(ship.C_b, 3)}</dd></div>
        <div><dt>∇</dt><dd>{fmt(ship.displacement_volume, 0)} m³</dd></div>
        <div><dt>U<sub>0</sub></dt><dd>{fmt(ship.U0_kn, 1)} kn</dd></div>
        <div><dt>D<sub>P</sub></dt><dd>{fmt(ship.D_P, 2)} m</dd></div>
        <div><dt>A<sub>R</sub></dt><dd>{fmt(ship.A_R, 1)} m²</dd></div>
        <div><dt>δ<sub>max</sub></dt><dd>{fmt(ship.delta_max_deg, 0)}° · {fmt(ship.delta_rate_deg_s, 2)}°/s</dd></div>
      </dl>
      <p className="ship-status">
        <Badge tone="info">{ship.status}</Badge> <span className="muted">Nguồn: {ship.source}</span>
      </p>
    </>
  );
}

function Slider(props: { label: string; unit: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void }) {
  const id = useMemo(() => `s-${props.label.replace(/\W+/g, "")}-${Math.random().toString(36).slice(2, 6)}`, [props.label]);
  const digits = props.step < 0.1 ? 2 : props.step < 1 ? 1 : 0;
  return (
    <div className="slider">
      <label htmlFor={id}>{props.label}</label>
      <input id={id} type="range" min={props.min} max={props.max} step={props.step} value={props.value} onChange={(e) => props.onChange(Number(e.target.value))} />
      <output htmlFor={id}>
        {fmt(props.value, digits)}
        {props.unit && ` ${props.unit}`}
      </output>
    </div>
  );
}

function ForceBars({ f }: { f: Forces }) {
  const rows = [
    { name: "X (dọc)", unit: f.units.force, parts: { H: f.forces.X_H, P: f.forces.X_P, R: f.forces.X_R }, total: f.forces.X },
    { name: "Y (ngang)", unit: f.units.force, parts: { H: f.forces.Y_H, P: 0, R: f.forces.Y_R }, total: f.forces.Y },
    { name: "N (mômen quay)", unit: f.units.moment, parts: { H: f.forces.N_H, P: 0, R: f.forces.N_R }, total: f.forces.N },
  ];
  return (
    <div className="force-bars">
      {rows.map((row) => {
        const vals = [...Object.values(row.parts), row.total].map((v) => Math.abs(v ?? 0));
        const maxAbs = Math.max(...vals, 1e-9);
        return (
          <div key={row.name} className="force-group">
            <h3>
              {row.name} <small>[{row.unit}]</small>
            </h3>
            {COMPONENTS.map((c) => (
              <Bar key={c.key} label={c.label} value={row.parts[c.key]} maxAbs={maxAbs} color={c.color} />
            ))}
            <Bar label="Tổng" value={row.total} maxAbs={maxAbs} color="var(--c-total)" strong />
          </div>
        );
      })}
      <p className="hint">
        Góc tới bánh lái α<sub>R</sub> = {fmt(f.rudder.alpha_R_deg, 1)}°, vận tốc dòng tới U<sub>R</sub> = {fmt(f.rudder.U_R_m_s, 2)} m/s; hệ số tiến J<sub>P</sub> = {fmt(f.propeller.J_P, 3)}, K<sub>T</sub> = {fmt(f.propeller.K_T, 3)}.
      </p>
    </div>
  );
}

function Bar({ label, value, maxAbs, color, strong }: { label: string; value: number; maxAbs: number; color: string; strong?: boolean }) {
  const frac = Math.min(1, Math.abs(value) / maxAbs) * 50;
  const style = value >= 0 ? { left: "50%", width: `${frac}%`, background: color } : { left: `${50 - frac}%`, width: `${frac}%`, background: color };
  return (
    <div className={`bar ${strong ? "strong" : ""}`}>
      <span className="bar-label">{label}</span>
      <span className="bar-track">
        <span className="bar-zero" />
        <span className="bar-fill" style={style} />
      </span>
      <span className="bar-value">{fmt(value, 0)}</span>
    </div>
  );
}
