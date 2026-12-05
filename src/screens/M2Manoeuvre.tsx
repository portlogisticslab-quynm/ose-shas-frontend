import { useState } from "react";
import { api, type Kind, type ManoeuvreResult } from "../lib/api";
import { fmt } from "../lib/chart";
import { imoCheck } from "../lib/imo";
import { useAsync } from "../lib/useApi";
import { Explain, Formula } from "../components/Explain";
import { LineChart } from "../components/LineChart";
import { PlanView } from "../components/PlanView";
import { Badge, ErrorBox, Loading } from "../components/Status";

const COLORS = ["var(--c-run1)", "var(--c-run2)", "var(--c-run3)"];
const MAX_RUNS = 3;

const INDEX_LABEL: Record<string, string> = {
  A_D: "Độ tiến A′_D = A_D/L",
  T_R: "Độ dịch ngang T′_R = T_R/L",
  D_T: "Đường kính quay trở chiến thuật D′_T",
  D_S: "Đường kính quay ổn định D′_S",
  t90_s: "Thời gian quay 90° [s]",
  t180_s: "Thời gian quay 180° [s]",
  osa1_deg: "Góc vượt thứ nhất [°]",
  osa2_deg: "Góc vượt thứ hai [°]",
};

const FLAG_TEXT: Record<string, string> = {
  r_nd_outside_validated_domain: "tốc độ quay không thứ nguyên r′ vượt miền có số liệu thí nghiệm của hệ số (xem M1)",
  beta_outside_validated_domain: "góc trôi β vượt miền có số liệu thí nghiệm của hệ số (xem M1)",
};

interface Run {
  res: ManoeuvreResult;
  label: string;
}

export function M2Manoeuvre() {
  const ships = useAsync(api.ships, []);
  const [ship, setShip] = useState("kvlcc2");
  const [kind, setKind] = useState<Kind>("turning");
  const [delta, setDelta] = useState(35);
  const [check, setCheck] = useState(10);
  const [speed, setSpeed] = useState<number | null>(null);
  const [runs, setRuns] = useState<Run[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const shipInfo = ships.data?.find((s) => s.id === ship);
  const v = speed ?? shipInfo?.U0_kn ?? 0;

  const run = async (keep: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.manoeuvre({
        ship,
        kind,
        delta_deg: delta,
        speed_kn: speed,
        check_deg: kind === "zigzag" ? check : null,
      });
      const label = `${shipInfo?.name.split(",")[0] ?? ship} · ${kind === "turning" ? "quay vòng" : "zigzag"} δ = ${fmt(delta, 0)}°${kind === "zigzag" ? `/${fmt(check, 0)}°` : ""} · ${fmt(res.input.speed_kn, 1)} kn`;
      setRuns((prev) => (keep ? [...prev, { res, label }].slice(-MAX_RUNS) : [{ res, label }]));
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  if (ships.error) return <ErrorBox error={ships.error} />;
  if (!ships.data) return <Loading />;
  const last = runs.at(-1)?.res ?? null;

  return (
    <div className="screen">
      <section className="card form-row">
        <label>
          Tàu
          <select value={ship} onChange={(e) => { setShip(e.target.value); setSpeed(null); }}>
            {ships.data.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <fieldset>
          <legend>Bài thử</legend>
          <label><input type="radio" checked={kind === "turning"} onChange={() => { setKind("turning"); setDelta(35); }} /> Quay vòng</label>
          <label><input type="radio" checked={kind === "zigzag"} onChange={() => { setKind("zigzag"); setDelta(10); setCheck(10); }} /> Zigzag</label>
        </fieldset>
        <label>
          Góc lái δ [°]
          <input type="number" min={-35} max={35} step={1} value={delta} onChange={(e) => { setDelta(Number(e.target.value)); if (kind === "zigzag") setCheck(Math.abs(Number(e.target.value))); }} />
        </label>
        {kind === "zigzag" && (
          <label>
            Góc kiểm tra ψ [°]
            <input type="number" min={5} max={35} step={1} value={check} onChange={(e) => setCheck(Number(e.target.value))} />
          </label>
        )}
        <label>
          Vận tốc [kn]
          <input type="number" min={2} max={18} step={0.5} value={v} onChange={(e) => setSpeed(Number(e.target.value))} />
        </label>
        <div className="buttons">
          <button className="primary" disabled={busy} onClick={() => run(false)}>{busy ? "Đang chạy…" : "Chạy"}</button>
          <button disabled={busy || runs.length === 0} onClick={() => run(true)} title="Chồng lên các lượt trước (tối đa 3)">Chạy và so sánh</button>
          {runs.length > 0 && <button className="ghost" onClick={() => setRuns([])}>Xóa</button>}
        </div>
      </section>
      {error ? <ErrorBox error={error} /> : null}

      {runs.length === 0 ? (
        <section className="card muted">Chọn tàu, bài thử và bấm “Chạy”. Với KVLCC2, quay vòng ±35° và zigzag ±10/10, ±20/20 có số liệu [R6] để so sánh.</section>
      ) : (
        <>
          <div className="two-col">
            <section className="card">
              <h2>Quỹ đạo</h2>
              <PlanView
                tracks={runs.map((r, i) => ({ track: r.res.track, L: r.res.L_pp, B: r.res.B, label: r.label, color: COLORS[i] }))}
                hullEvery={runs.length > 1 ? 0 : r0Interval(runs[0].res)}
              />
            </section>
            <section className="card">
              <h2>Hướng mũi, góc lái và tốc độ quay</h2>
              <LineChart
                xLabel="t [s]"
                yLabel="[°]"
                series={runs.flatMap((r, i) => [
                  { x: r.res.track.t, y: r.res.track.psi_deg, label: `ψ · ${r.label}`, color: COLORS[i] },
                  { x: r.res.track.t, y: r.res.track.delta_deg, label: `δ · ${r.label}`, color: COLORS[i], dash: "4 3" },
                ])}
              />
              <LineChart
                height={170}
                xLabel="t [s]"
                yLabel="r [°/s]"
                series={runs.map((r, i) => ({ x: r.res.track.t, y: r.res.track.r_deg_s, label: r.label, color: COLORS[i] }))}
              />
            </section>
          </div>
          {last && <IndexTable res={last} />}
        </>
      )}

      <Explain>
        {kind === "turning" ? (
          <>
            <p>Thử quay vòng: tàu chạy thẳng ở vận tốc tiếp cận, bánh lái bẻ hết lái và giữ nguyên. Các chỉ số đo từ vị trí bắt đầu bẻ lái:</p>
            <Formula>A_D: quãng tiến theo hướng ban đầu khi hướng mũi đổi 90°; D_T: dịch ngang khi đổi 180°</Formula>
            <p>Tiêu chuẩn IMO MSC.137(76): A_D ≤ 4,5 L và D_T ≤ 5 L.</p>
          </>
        ) : (
          <>
            <p>Thử zigzag δ/ψ: bẻ lái δ, khi hướng mũi lệch ψ thì bẻ lái ngược. Góc vượt là phần hướng mũi tiếp tục lệch thêm sau khi đã bẻ lái ngược; nó cho biết tàu “bám” lái nhanh hay chậm.</p>
            <Formula>IMO 10/10, góc vượt thứ nhất ≤ 10° nếu L/V &lt; 10 s; ≤ 20° nếu L/V ≥ 30 s; ≤ 5 + ½(L/V) ở giữa</Formula>
            <Formula>IMO 20/20, góc vượt thứ nhất ≤ 25°</Formula>
          </>
        )}
        <p>
          Tiêu chuẩn IMO áp cho tàu đầy tải, nước sâu, vận tốc thử ≥ 90% vận tốc khai thác. Ở đây so sánh chỉ để tham khảo.
        </p>
        <p className="muted">Đọc thêm: IMO MSC.137(76) Standards for ship manoeuvrability; [R6] mục 5.</p>
      </Explain>
    </div>
  );
}

function r0Interval(res: ManoeuvreResult): number {
  return res.kind === "turning" ? 90 : 120;
}

function IndexTable({ res }: { res: ManoeuvreResult }) {
  const ref = res.reference?.values ?? {};
  const imo = imoCheck(res);
  const keys = Object.keys(res.indices);
  return (
    <section className="card">
      <h2>Chỉ số điều động</h2>
      <table className="data">
        <thead>
          <tr>
            <th>Chỉ số</th>
            <th>ose-shas</th>
            <th>[R6] mô phỏng</th>
            <th>Sai khác</th>
            <th>IMO (tham khảo)</th>
          </tr>
        </thead>
        <tbody>
          {keys.map((k) => {
            const v = res.indices[k];
            const r = typeof ref[k] === "number" ? (ref[k] as number) : null;
            const isAngle = k.startsWith("osa");
            const dev = v !== null && r !== null ? (isAngle ? `${v - r >= 0 ? "+" : ""}${fmt(v - r, 1)}°` : `${v >= r ? "+" : ""}${fmt((100 * (v - r)) / r, 1)}%`) : "–";
            const c = imo[k];
            return (
              <tr key={k}>
                <td>{INDEX_LABEL[k] ?? k}</td>
                <td className="num">{fmt(v, k.startsWith("t") ? 0 : 2)}</td>
                <td className="num">{fmt(r, 2)}</td>
                <td className="num">{dev}</td>
                <td>{c ? <Badge tone={c.ok ? "ok" : "warn"}>{c.ok ? "đạt" : "không đạt"} ≤ {fmt(c.limit, 1)}</Badge> : "–"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {res.reference ? <p className="hint">Số liệu so sánh: {res.reference.source}. Ngưỡng G1-4: quay vòng ±5%, góc vượt ±2,5° (xem M5).</p> : <p className="hint">Không có số liệu [R6] cho bài thử này.</p>}
      {res.flags.length > 0 && <p className="hint">Lưu ý: {res.flags.map((f) => FLAG_TEXT[f] ?? f).join("; ")}.</p>}
    </section>
  );
}
