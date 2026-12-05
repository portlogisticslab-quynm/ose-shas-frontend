import { useEffect, useMemo, useState } from "react";
import { sb40Api, type CaseSb40, type ChannelWidth, type ChannelWidthParams, type HbaRun, type Meta, type Pt, type Sma } from "../lib/api";
import { fmt } from "../lib/chart";
import { envelope, nums, Polyline } from "../lib/geometry";
import { trackActor } from "../lib/tracks";
import { useAsync } from "../lib/useApi";
import { Animation, type Actor } from "../components/Animation";
import { ChannelView, type Layer } from "../components/ChannelView";
import { Explain, Formula } from "../components/Explain";
import { LineChart } from "../components/LineChart";
import { Badge, ErrorBox, Loading } from "../components/Status";

const KN_PER_MS = 1 / 0.5144;
const C_RTS = "#1c2730";
const C_HBA = "var(--c-run1)";
const C_PIANC = "#d17a00";
const C_CHANNEL = "#7b8a96";
const C_TRIAL_RTS = "#d1495b";
const C_TRIAL_HBA = "#0b3d5c";

/** Giá trị PIANC mặc định theo nhóm điều kiện RTS (tàu bắt đầu ở 12 kn). */
function defaults(c: CaseSb40, group: string): ChannelWidthParams {
  const env = c.groups[group]?.env ?? {};
  return {
    B: c.design_ship.B,
    speed_kn: 12,
    manoeuvrability: "poor",
    exposure: "inner",
    cross_wind_kn: env.wind_speed ? Math.round(env.wind_speed * KN_PER_MS) : 0,
    cross_current_kn: 0,
    long_current_kn: env.current ? 2 : 0,
    wave_Hs_m: 0,
    aids: "excellent",
    bottom: "smooth_soft",
    h_over_T: 1.2,
    bank_red: "sloping",
    bank_green: "sloping",
    two_way: false,
    L_oa: c.design_ship.L_oa ?? undefined,
    C_b: c.design_ship.C_b,
    R_c: c.bend.radius_m,
  };
}

const width = (s: Sma) => s.sma_port.map((p, i) => (p === null || s.sma_stbd[i] === null ? NaN : p + (s.sma_stbd[i] as number)));

function median(a: number[]): number {
  const v = a.filter(Number.isFinite).sort((x, y) => x - y);
  if (v.length === 0) return NaN;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

export function M4Bend({ meta }: { meta: Meta }) {
  const [group, setGroup] = useState("100");
  const [nRuns, setNRuns] = useState(30);
  const [seed, setSeed] = useState(1);
  const cs = useAsync(() => sb40Api.case(group), [group]);
  const [hba, setHba] = useState<HbaRun | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [pp, setPp] = useState<ChannelWidthParams | null>(null);
  const [pianc, setPianc] = useState<ChannelWidth | null>(null);
  const [piancErr, setPiancErr] = useState<unknown>(null);

  const [trial, setTrial] = useState(0);
  const [animActors, setAnimActors] = useState<Actor[] | null>(null);
  useEffect(() => {
    setHba(null);
    setTrial(0);
    setAnimActors(null);
  }, [group]);
  useEffect(() => {
    if (cs.data) setPp(defaults(cs.data, group));
  }, [cs.data, group]);
  useEffect(() => {
    if (!pp) return;
    let live = true;
    const t = window.setTimeout(() => {
      sb40Api.channelWidth(pp).then(
        (r) => live && (setPianc(r), setPiancErr(null)),
        (e: unknown) => live && (setPianc(null), setPiancErr(e)),
      );
    }, 200);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [pp]);

  const runHba = async () => {
    setBusy(true);
    setError(null);
    setAnimActors(null);
    try {
      setHba(await sb40Api.hbaRun({ group, n_runs: nRuns, seed }));
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const c = cs.data;
  const geo = useMemo(() => (c ? new Polyline(c.channel.centerline) : null), [c]);

  if (!meta.ose_sb40_case) return <section className="card muted">Dữ liệu OSE-SB40 chưa được cài trên máy chủ này.</section>;
  if (cs.error) return <ErrorBox error={cs.error} />;
  if (!c || !geo || !c.group) return <Loading text="Đang tải khu nước và 30 lượt RTS…" />;

  const st = c.stations;
  const rtsSma = c.group.sma_rts;
  const bendMask = st.map((s) => s >= c.bend.s_start_m && s <= c.bend.s_end_m);
  const piancLine = pianc ? st.map((_, i) => (bendMask[i] && pianc.bend ? pianc.bend.total_m : pianc.straight_m)) : null;

  const envR = envelope(geo, st, rtsSma.sma_port, rtsSma.sma_stbd);
  const layers: Layer[] = [
    { lines: [c.channel.port, c.channel.starboard], color: C_CHANNEL, width: 1.6, label: "Biên khu nước" },
    { lines: [c.channel.centerline], color: "#b3bec7", dash: "8 6", width: 1 },
    { lines: c.group.tracks_rts.map((tr) => tr.map((r) => [r[0], r[1]] as Pt)), color: "#8794a0", width: 0.8, opacity: 0.45, label: "Vệt RTS (giữa tàu)" },
  ];
  if (hba) layers.push({ lines: hba.tracks_hba.map((tr) => tr.map((r) => [r[0], r[1]] as Pt)), color: C_HBA, width: 0.8, opacity: 0.5, label: "Vệt HBA" });
  const nTrials = c.group.tracks_rts.length;
  const sel = Math.min(trial, nTrials - 1);
  const toPts = (tr: [number, number, number][]) => tr.map((r) => [r[0], r[1]] as Pt);
  layers.push({ lines: [toPts(c.group.tracks_rts[sel])], color: C_TRIAL_RTS, width: 2.4, label: `RTS lượt ${sel + 1}` });
  const hbaSel = hba ? hba.tracks_hba.findIndex((_, i) => i % nTrials === sel) : -1;
  if (hba && hbaSel >= 0) layers.push({ lines: [toPts(hba.tracks_hba[hbaSel])], color: C_TRIAL_HBA, width: 2.4, label: `HBA cùng điều kiện đầu` });
  layers.push({ lines: [envR.port, envR.stbd], color: C_RTS, width: 2, label: "SMA95 RTS" });
  if (hba) {
    const envH = envelope(geo, st, hba.sma_hba.sma_port, hba.sma_hba.sma_stbd);
    layers.push({ lines: [envH.port, envH.stbd], color: C_HBA, width: 2, dash: "6 4", label: "SMA95 HBA" });
  }
  if (piancLine) {
    const half = piancLine.map((w) => w / 2);
    const e = envelope(geo, st, half, half);
    layers.push({ lines: [e.port, e.stbd], color: C_PIANC, width: 1.6, dash: "2 3", label: "PIANC (đặt giữa trục)" });
  }

  const wRts = width(rtsSma);
  const ok = wRts.map(Number.isFinite);
  const i0 = ok.indexOf(true);
  const i1 = ok.lastIndexOf(true) + 1;
  const cut = <T,>(a: readonly T[]) => a.slice(i0, i1);
  const wHba = hba ? width(hba.sma_hba) : null;
  const wChan = st.map((_, i) => c.half_width_port[i] + c.half_width_stbd[i]);
  const inBend = (a: number[]) => median(a.filter((_, i) => bendMask[i]));
  const outBend = (a: number[]) => median(a.filter((_, i) => !bendMask[i]));
  const official = c.official[group];

  return (
    <div className="screen">
      <section className="card notice">
        <p>
          <Badge tone="research">HBA: {meta.hba_label}</Badge> <b>Miền đã kiểm định:</b> {c.validated_domain}.
        </p>
        <p className="muted"><b>Giới hạn đã biết:</b> {c.known_limits}.</p>
      </section>

      <section className="card form-row">
        <label>
          Nhóm điều kiện RTS
          <select value={group} onChange={(e) => setGroup(e.target.value)}>
            {Object.entries(c.groups).map(([g, v]) => <option key={g} value={g}>{g} — {v.label}</option>)}
          </select>
        </label>
        <label>
          Số lượt HBA: {nRuns}
          <input type="range" min={3} max={30} value={nRuns} onChange={(e) => setNRuns(Number(e.target.value))} />
        </label>
        <label>
          Seed
          <input type="number" min={0} value={seed} onChange={(e) => setSeed(Number(e.target.value))} />
        </label>
        <div className="buttons">
          <button className="primary" disabled={busy} onClick={runHba}>{busy ? "HBA đang lái…" : "Chạy HBA"}</button>
        </div>
        <p className="hint" style={{ flexBasis: "100%" }}>
          Mỗi lượt HBA xuất phát từ điều kiện đầu của một lượt RTS. Khu nước: {c.case}; khúc cong đổi hướng {fmt(c.bend.angle_deg, 0)}°, bán kính R<sub>C</sub> ≈ {fmt(c.bend.radius_m, 0)} m. Dữ liệu RTS: {c.credit}.
        </p>
      </section>
      {error ? <ErrorBox error={error} /> : null}

      <div className="two-col">
        <section className="card">
          <h2>Mặt bằng: vệt tàu và vùng điều động an toàn</h2>
          <ChannelView layers={layers} fitTo={[c.channel.port, c.channel.starboard]} />
        </section>
        <section className="card">
          <h2>So sánh với RTS</h2>
          {!hba ? (
            <p className="muted">Bấm “Chạy HBA” để so vùng điều động của người lái mô phỏng với {c.groups[group].n_runs} lượt RTS.</p>
          ) : (
            <table className="data">
              <thead><tr><th>Tiêu chí</th><th>Lượt demo</th><th>Ngưỡng</th><th>Chính thức ({official?.report ?? "–"})</th></tr></thead>
              <tbody>
                <tr>
                  <td>G3-5: tỷ lệ mặt cắt có SMA95<sub>HBA</sub>/SMA95<sub>RTS</sub> trong 0,8–1,2</td>
                  <td><Pass v={hba.metrics.G3_5_fraction} th={hba.thresholds.G3_5} /></td>
                  <td>≥ {fmt(100 * hba.thresholds.G3_5, 0)}%</td>
                  <td>{official ? <Pass v={official["G3_5_fraction_in_0.8_1.2"]} th={hba.thresholds.G3_5} /> : "–"}</td>
                </tr>
                <tr>
                  <td>G3-5b: cả hai biên lệch ≤ 20% bề rộng RTS</td>
                  <td><Pass v={hba.metrics.G3_5b_fraction} th={hba.thresholds.G3_5b} /></td>
                  <td>≥ {fmt(100 * hba.thresholds.G3_5b, 0)}%</td>
                  <td>{official ? <Pass v={official["G3_5b_fraction_per_side_20pct"]} th={hba.thresholds.G3_5b} /> : "–"}</td>
                </tr>
                <tr>
                  <td>Tỷ số bề rộng (trung vị)</td>
                  <td className="num">{fmt(hba.metrics.width_ratio_median, 2)}</td>
                  <td>1,0</td>
                  <td className="num">{official ? fmt(official.width_ratio_median, 2) : "–"}</td>
                </tr>
              </tbody>
            </table>
          )}
          {hba && (
            <p className="hint">
              Lượt demo: {hba.n_runs} lượt HBA, mỗi điều kiện đầu RTS một lần (seed {hba.seed}); tính trong {fmt(hba.wall_time_s, 1)} s.
              {official ? ` Số liệu chính thức: tập ${official.set} (${official.role}), ${official.n_hba} lượt HBA = 10 lần lặp cho mỗi điều kiện đầu.` : ""} Ít lượt thì SMA95 ước lượng kém ổn định hơn, nên kết quả demo dao động theo seed.
            </p>
          )}
          <h3>Bề rộng theo lý trình</h3>
          {/* chỉ vẽ đoạn có số liệu RTS */}
          <LineChart
            xLabel="Lý trình s [m]"
            yLabel="Bề rộng [m]"
            height={210}
            series={[
              { x: cut(st), y: cut(wChan), label: "Khu nước hiện có", color: C_CHANNEL },
              { x: cut(st), y: cut(wRts), label: "SMA95 RTS", color: C_RTS },
              ...(wHba ? [{ x: cut(st), y: cut(wHba), label: "SMA95 HBA", color: C_HBA, dash: "6 4" }] : []),
              ...(piancLine ? [{ x: cut(st), y: cut(piancLine), label: "PIANC", color: C_PIANC, dash: "2 3" }] : []),
            ]}
          />
          <h3>Biên vùng điều động (âm = mạn trái, dương = mạn phải)</h3>
          <LineChart
            xLabel="Lý trình s [m]"
            yLabel="Khoảng cách tới trục [m]"
            height={210}
            series={[
              { x: cut(st), y: cut(c.half_width_stbd), label: "Biên khu nước", color: C_CHANNEL },
              { x: cut(st), y: cut(c.half_width_port.map((v) => -v)), label: "", color: C_CHANNEL },
              { x: cut(st), y: cut(nums(rtsSma.sma_stbd)), label: "SMA95 RTS", color: C_RTS },
              { x: cut(st), y: cut(nums(rtsSma.sma_port).map((v) => -v)), label: "", color: C_RTS },
              ...(hba
                ? [
                    { x: cut(st), y: cut(nums(hba.sma_hba.sma_stbd)), label: "SMA95 HBA", color: C_HBA, dash: "6 4" },
                    { x: cut(st), y: cut(nums(hba.sma_hba.sma_port).map((v) => -v)), label: "", color: C_HBA, dash: "6 4" },
                  ]
                : []),
            ]}
          />
        </section>
      </div>


      <section className="card">
        <h2>Hoạt hình một lượt</h2>
        <div className="form-row">
          <label>
            Lượt (điều kiện đầu RTS)
            <select value={sel} onChange={(e) => { setTrial(Number(e.target.value)); setAnimActors(null); }}>
              {c.group.tracks_rts.map((_, i) => <option key={i} value={i}>Lượt {i + 1}</option>)}
            </select>
          </label>
          <div className="buttons">
            <button
              className="primary"
              onClick={() => {
                const L = c.design_ship.L_pp;
                const B = c.design_ship.B;
                const actors: Actor[] = [];
                if (hba && hbaSel >= 0) actors.push(trackActor(hba.tracks_hba[hbaSel], `HBA (${meta.hba_label.toLowerCase()})`, "var(--c-run1)", L, B));
                actors.push(trackActor(c.group!.tracks_rts[sel], `RTS lượt ${sel + 1}`, "var(--c-run2)", L, B));
                setAnimActors(actors);
              }}
            >
              ▶ Xem hoạt hình lượt {sel + 1}
            </button>
          </div>
          <p className="hint" style={{ flexBasis: "100%" }}>
            {hba && hbaSel < 0 ? `Lượt này chưa có HBA (đã chạy ${hba.n_runs} lượt); tăng số lượt HBA rồi chạy lại.` : hba ? "Tàu xanh: HBA xuất phát từ cùng điều kiện đầu với lượt RTS đã chọn (tàu đỏ)." : "Chưa chạy HBA: chỉ có lượt RTS. Bấm “Chạy HBA” ở trên để xem thêm tàu HBA cùng điều kiện đầu."} Lượt đang chọn được tô đậm trên mặt bằng. V và r trên bảng số được suy ra từ vệt (5 s một điểm), không phải số đo.
          </p>
        </div>
        {animActors && (
          <Animation
            actors={animActors}
            initialFollow
            background={[
              { lines: [c.channel.port, c.channel.starboard], color: "#5d6b76" },
              { lines: [c.channel.centerline], color: "#9aa7b1", dash: [8, 6] },
            ]}
          />
        )}
      </section>

      <section className="card">
        <h2>Chiều rộng luồng theo PIANC (2014), phương pháp thiết kế sơ bộ</h2>
        {pp && <PiancForm p={pp} onChange={setPp} />}
        {piancErr ? <ErrorBox error={piancErr} /> : null}
        {pianc && (
          <div className="two-col">
            <PiancTable r={pianc} />
            <table className="data">
              <thead><tr><th>Bề rộng (trung vị) [m]</th><th>Đoạn thẳng</th><th>Đoạn cong</th></tr></thead>
              <tbody>
                <tr><td>Khu nước hiện có</td><td className="num">{fmt(outBend(wChan), 0)}</td><td className="num">{fmt(inBend(wChan), 0)}</td></tr>
                <tr><td>SMA95 của {c.groups[group].n_runs} lượt RTS</td><td className="num">{fmt(outBend(wRts), 0)}</td><td className="num">{fmt(inBend(wRts), 0)}</td></tr>
                {wHba && <tr><td>SMA95 của {hba!.n_runs} lượt HBA</td><td className="num">{fmt(outBend(wHba), 0)}</td><td className="num">{fmt(inBend(wHba), 0)}</td></tr>}
                <tr><td>PIANC</td><td className="num">{fmt(pianc.straight_m, 0)}</td><td className="num">{fmt(pianc.bend?.total_m ?? null, 0)}</td></tr>
              </tbody>
            </table>
          </div>
        )}
        {pianc && pianc.bend && (
          <p className="hint">
            R<sub>C</sub>/L<sub>oa</sub> = {fmt(pianc.bend.R_c_over_L_oa, 1)}; PIANC Bảng 3.8 gợi ý R<sub>C</sub> ≈ {pianc.turning_radius_Loa_table.small_tanker} L<sub>oa</sub> cho tàu dầu cỡ nhỏ (h/T = 1,2, δ = 20°). Đoạn thẳng gồm cả hai đoạn vào và ra khúc cong.
          </p>
        )}
        {pianc && pianc.warnings.length > 0 && <p className="hint">⚠ {pianc.warnings.join("; ")}</p>}
        {pianc && <p className="hint">Nguồn: {pianc.source}</p>}
      </section>

      <Explain>
        <p><b>Vùng điều động an toàn SMA95.</b> Tại mỗi mặt cắt, đo khoảng cách từ trục tới mép thân tàu xa nhất ở mỗi bên cho từng lượt, rồi lấy:</p>
        <Formula>d = m + k·σ, k = 1,96 (độ tin cậy 95%)</Formula>
        <p>trong đó m, σ là trung bình và độ lệch chuẩn qua các lượt (Łazuga, Quý &amp; Gucma, 2021).</p>
        <p><b>Kiểm định HBA.</b> G3-5 so bề rộng; G3-5b so vị trí (cả hai biên). Một mô hình có thể cho bề rộng đúng nhưng vùng lệch sang một bên; vì vậy cần cả hai tiêu chí.</p>
        <p><b>PIANC, phương pháp thiết kế sơ bộ.</b></p>
        <Formula>W = W_BM + ΣW_i + W_BR + W_BG &nbsp; (luồng một chiều, (3-3))</Formula>
        <Formula>ΔW = L_oa² / (a·R_C) + 0,4 B, a = 4,5 khi C_B ≥ 0,8 &nbsp; (đoạn cong, (3-5), (3-6))</Formula>
        <p>
          Câu hỏi thảo luận: vì sao bề rộng tính theo hệ số khác bề rộng đo từ mô phỏng ở đoạn cong? Gợi ý: R<sub>C</sub> của Zakole nhỏ hơn nhiều so với gợi ý của Bảng 3.8; người lái phải bẻ lái lớn, ít dự trữ, nên phân tán giữa các lượt lớn.
        </p>
        <p className="muted">Mô tả case RTS không ghi độ sâu luồng; giá trị mặc định h/T = 1,2 do chủ nhiệm dự án chọn. Hãy thử thay đổi để thấy ảnh hưởng của độ sâu (Bảng 3.5 g, h).</p>
      </Explain>
    </div>
  );
}

function Pass({ v, th }: { v: number | null; th: number }) {
  if (v === null) return <>–</>;
  return <Badge tone={v >= th ? "ok" : "warn"}>{fmt(100 * v, 1)}%</Badge>;
}

const W_I_LABEL: Record<string, string> = {
  vessel_speed: "(a) Vận tốc tàu",
  cross_wind: "(b) Gió ngang",
  cross_current: "(c) Dòng ngang",
  long_current: "(d) Dòng dọc",
  waves: "(e) Sóng",
  aids: "(f) Báo hiệu",
  bottom: "(g) Đáy luồng",
  depth: "(h) Độ sâu",
};

function PiancTable({ r }: { r: ChannelWidth }) {
  const row = (name: string, b: number) => (
    <tr key={name}><td>{name}</td><td className="num">{fmt(b, 2)} B</td><td className="num">{fmt(b * r.B, 1)}</td></tr>
  );
  return (
    <table className="data">
      <thead><tr><th>Thành phần (hạng vận tốc: {r.speed_class})</th><th>× B</th><th>[m]</th></tr></thead>
      <tbody>
        {row("W_BM làn cơ bản (Bảng 3.4)", r.W_BM_B)}
        {Object.entries(r.W_i_B).filter(([, v]) => v > 0).map(([k, v]) => row(`${W_I_LABEL[k] ?? k} (Bảng 3.5)`, v))}
        {row("W_BR + W_BG khoảng cách bờ (Bảng 3.6)", r.W_BR_B + r.W_BG_B)}
        {r.W_p_B > 0 && row("W_p tránh nhau (Bảng 3.7)", r.W_p_B)}
        <tr className="total"><td>Đoạn thẳng</td><td className="num">{fmt(r.straight_B, 2)} B</td><td className="num">{fmt(r.straight_m, 1)}</td></tr>
        {r.bend && (
          <>
            <tr><td>ΔW góc trôi L<sub>oa</sub>²/(a R<sub>C</sub>), a = {fmt(r.bend.a, 1)}</td><td></td><td className="num">{fmt(r.bend.dW_drift_m, 1)}</td></tr>
            <tr><td>ΔW thời gian phản ứng 0,4 B</td><td></td><td className="num">{fmt(r.bend.dW_response_m, 1)}</td></tr>
            <tr className="total"><td>Đoạn cong</td><td></td><td className="num">{fmt(r.bend.total_m, 1)}</td></tr>
          </>
        )}
      </tbody>
    </table>
  );
}

function PiancForm({ p, onChange }: { p: ChannelWidthParams; onChange: (p: ChannelWidthParams) => void }) {
  const num = (k: keyof ChannelWidthParams, label: string, step: number, min: number, max: number) => (
    <label>
      {label}
      <input type="number" step={step} min={min} max={max} value={p[k] as number} onChange={(e) => onChange({ ...p, [k]: Number(e.target.value) })} />
    </label>
  );
  const sel = <K extends keyof ChannelWidthParams>(k: K, label: string, opts: [string, string][]) => (
    <label>
      {label}
      <select value={String(p[k])} onChange={(e) => onChange({ ...p, [k]: e.target.value as ChannelWidthParams[K] })}>
        {opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  );
  return (
    <div className="form-row compact">
      {num("speed_kn", "Vận tốc [kn]", 0.5, 1, 25)}
      {sel("manoeuvrability", "Khả năng điều động", [["poor", "kém (tàu dầu)"], ["moderate", "trung bình"], ["good", "tốt"]])}
      {sel("exposure", "Vùng nước", [["inner", "luồng trong (kín)"], ["outer", "luồng ngoài (hở)"]])}
      {num("cross_wind_kn", "Gió ngang [kn]", 1, 0, 47)}
      {num("cross_current_kn", "Dòng ngang [kn]", 0.1, 0, 1.9)}
      {num("long_current_kn", "Dòng dọc [kn]", 0.1, 0, 5)}
      {num("h_over_T", "h/T", 0.05, 1.05, 3)}
      {sel("bank_red", "Bờ trái", [["gentle", "thoải ≤ 1:10"], ["sloping", "mái dốc, bãi cạn"], ["steep", "dốc cứng, công trình"]])}
      {sel("bank_green", "Bờ phải", [["gentle", "thoải ≤ 1:10"], ["sloping", "mái dốc, bãi cạn"], ["steep", "dốc cứng, công trình"]])}
      {sel("aids", "Báo hiệu", [["excellent", "rất tốt"], ["good", "tốt"], ["moderate", "trung bình"]])}
    </div>
  );
}
