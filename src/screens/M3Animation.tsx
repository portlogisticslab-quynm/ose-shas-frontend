import { useState } from "react";
import { api, sb40Api, type Kind, type Meta } from "../lib/api";
import { useAsync } from "../lib/useApi";
import { Animation, type Actor } from "../components/Animation";
import { Explain } from "../components/Explain";
import { Badge, ErrorBox, Loading } from "../components/Status";
import type { Pt } from "../lib/api";

type Source = "manoeuvre" | "bend";
const TRACK_DT = 5; // s, bước tái lấy mẫu của vệt OSE-SB40

function trackActor(rows: [number, number, number][], label: string, color: string, L: number, B: number): Actor {
  return {
    label, color, L, B,
    t: rows.map((_, i) => i * TRACK_DT),
    x: rows.map((r) => r[0]),
    y: rows.map((r) => r[1]),
    psi_deg: rows.map((r) => r[2]),
  };
}

export function M3Animation({ meta }: { meta: Meta }) {
  const ships = useAsync(api.ships, []);
  const [source, setSource] = useState<Source>("manoeuvre");
  const [ship, setShip] = useState("kvlcc2");
  const [kind, setKind] = useState<Kind>("turning");
  const [delta, setDelta] = useState(35);
  const [group, setGroup] = useState("100");
  const [seed, setSeed] = useState(1);
  const [actors, setActors] = useState<Actor[] | null>(null);
  const [background, setBackground] = useState<{ lines: Pt[][]; color: string; dash?: number[] }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const load = async () => {
    setBusy(true);
    setError(null);
    try {
      if (source === "manoeuvre") {
        const r = await api.manoeuvre({ ship, kind, delta_deg: delta });
        const tr = r.track;
        const name = ships.data?.find((s) => s.id === ship)?.name.split(",")[0] ?? ship;
        setActors([{
          label: `${name} · ${kind === "turning" ? "quay vòng" : "zigzag"} ${delta}°`,
          color: "var(--c-run1)", L: r.L_pp, B: r.B,
          t: tr.t, x: tr.x, y: tr.y, psi_deg: tr.psi_deg, delta_deg: tr.delta_deg, r_deg_s: tr.r_deg_s,
          speed_ms: tr.u.map((u, i) => Math.hypot(u, tr.v_m[i])),
        }]);
        setBackground([]);
      } else {
        const [c, h] = await Promise.all([sb40Api.case(group), sb40Api.hbaRun({ group, n_runs: 3, seed })]);
        const L = c.design_ship.L_pp;
        const B = c.design_ship.B;
        const rts = c.group!.tracks_rts[0];
        setActors([
          trackActor(h.tracks_hba[0], `HBA (${h.hba_label.toLowerCase()})`, "var(--c-run1)", L, B),
          trackActor(rts, "RTS, cùng điều kiện đầu", "var(--c-run2)", L, B),
        ]);
        setBackground([
          { lines: [c.channel.port, c.channel.starboard], color: "#5d6b76" },
          { lines: [c.channel.centerline], color: "#9aa7b1", dash: [8, 6] },
        ]);
      }
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  if (ships.error) return <ErrorBox error={ships.error} />;
  if (!ships.data) return <Loading />;

  return (
    <div className="screen">
      <section className="card form-row">
        <fieldset>
          <legend>Nguồn</legend>
          <label><input type="radio" checked={source === "manoeuvre"} onChange={() => setSource("manoeuvre")} /> Thử điều động</label>
          <label>
            <input type="radio" checked={source === "bend"} disabled={!meta.ose_sb40_case} onChange={() => setSource("bend")} /> Qua khúc cong OSE-SB40
          </label>
        </fieldset>
        {source === "manoeuvre" ? (
          <>
            <label>
              Tàu
              <select value={ship} onChange={(e) => setShip(e.target.value)}>
                {ships.data.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <label>
              Bài thử
              <select value={kind} onChange={(e) => { const k = e.target.value as Kind; setKind(k); setDelta(k === "turning" ? 35 : 10); }}>
                <option value="turning">Quay vòng</option>
                <option value="zigzag">Zigzag</option>
              </select>
            </label>
            <label>
              Góc lái δ [°]
              <input type="number" min={-35} max={35} value={delta} onChange={(e) => setDelta(Number(e.target.value))} />
            </label>
          </>
        ) : (
          <>
            <label>
              Nhóm điều kiện RTS
              <select value={group} onChange={(e) => setGroup(e.target.value)}>
                {["100", "200", "300", "400", "500"].map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </label>
            <label>
              Seed
              <input type="number" min={0} value={seed} onChange={(e) => setSeed(Number(e.target.value))} />
            </label>
            <Badge tone="research">HBA: {meta.hba_label}</Badge>
          </>
        )}
        <div className="buttons">
          <button className="primary" disabled={busy} onClick={load}>{busy ? "Đang tính…" : "Tải hoạt hình"}</button>
        </div>
      </section>
      {error ? <ErrorBox error={error} /> : null}
      <section className="card">
        {actors ? <Animation actors={actors} background={background} initialFollow={background.length > 0} /> : <p className="muted">Chọn nguồn và bấm “Tải hoạt hình”.</p>}
      </section>
      <Explain>
        <ul>
          <li>
            <b>Hướng mũi khác hướng đi.</b> Khi quay, mũi tàu chĩa vào phía trong vòng quay, còn tàu trượt ngang ra ngoài. Góc giữa hai hướng là góc trôi β. Đường nét đứt trước mũi cho thấy hướng mũi.
          </li>
          <li>
            <b>Vệt quét rộng hơn B.</b> Do có góc trôi, đuôi tàu văng ra ngoài vòng quay, nên dải nước tàu chiếm rộng hơn bề rộng tàu. Đây là lý do luồng phải mở rộng ở đoạn cong (xem M4).
          </li>
          <li>
            <b>Tàu đáp ứng chậm.</b> Sau khi bẻ lái, tàu cần vài chục giây mới bắt đầu quay rõ, vì quán tính của khối nước kèm theo thân tàu. Hãy so thời điểm δ thay đổi với thời điểm r thay đổi trên bảng số.
          </li>
          <li>
            <b>Qua khúc cong.</b> Tàu xanh do người lái mô phỏng (HBA) điều khiển. Tàu đỏ là một lượt do người điều khiển trên simulator thời gian thực (RTS), xuất phát cùng điều kiện đầu. Hai tàu không đi trùng nhau: mỗi lượt là một cách lái, và vùng điều động an toàn được tính trên nhiều lượt (M4).
          </li>
        </ul>
      </Explain>
    </div>
  );
}
