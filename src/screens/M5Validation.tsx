import { api, type Meta } from "../lib/api";
import { fmt } from "../lib/chart";
import { useAsync } from "../lib/useApi";
import { Explain } from "../components/Explain";
import { Badge, ErrorBox, Loading } from "../components/Status";

interface Official {
  set: string;
  report: string;
  role: string;
  n_rts: number;
  n_hba: number;
  "G3_5_fraction_in_0.8_1.2": number;
  "G3_5b_fraction_per_side_20pct": number;
  G3_5_passed: boolean;
  G3_5b_passed: boolean;
}

interface CaseSummary {
  validated_domain: string;
  known_limits: string;
  credit: string;
  groups: Record<string, { label: string }>;
  official: Record<string, Official>;
}

const INDEX_NAME: Record<string, string> = { A_D: "A′_D", D_T: "D′_T", osa1_deg: "Góc vượt 1", osa2_deg: "Góc vượt 2" };

export function M5Validation({ meta }: { meta: Meta }) {
  const val = useAsync(api.validationKvlcc2, []);
  const hba = useAsync(
    () => (meta.ose_sb40_case ? fetch("/api/cases/ose-sb40").then((r) => (r.ok ? (r.json() as Promise<CaseSummary>) : null)) : Promise.resolve(null)),
    [meta.ose_sb40_case],
  );
  return (
    <div className="screen">
      <section className="card">
        <h2>
          Mô hình MMG — tàu KVLCC2 {val.data && <Badge tone={val.data.passed ? "ok" : "warn"}>G1-4 {val.data.passed ? "ĐẠT" : "CHƯA ĐẠT"}</Badge>}
        </h2>
        {val.error ? <ErrorBox error={val.error} /> : !val.data ? <Loading text="Đang chạy 6 bài thử chuẩn…" /> : (
          <>
            <p className="hint">{val.data.criterion}</p>
            <table className="data">
              <thead>
                <tr><th>Bài thử</th><th>Chỉ số</th><th>ose-shas</th><th>[R6] mô phỏng</th><th>Sai khác</th><th>Ngưỡng</th><th>Thí nghiệm L7</th><th></th></tr>
              </thead>
              <tbody>
                {val.data.rows.map((r, i) => (
                  <tr key={i}>
                    <td>{r.case}</td>
                    <td>{INDEX_NAME[r.index] ?? r.index}</td>
                    <td className="num">{fmt(r.ose_shas, 2)}</td>
                    <td className="num">{fmt(r.r6_simulated, 2)}</td>
                    <td className="num">{r.deviation !== null && r.deviation >= 0 ? "+" : ""}{fmt(r.deviation, 1)}{r.unit}</td>
                    <td className="num">±{fmt(r.limit, 1)}{r.unit}</td>
                    <td className="num">{fmt(r.r6_experiment, 2)}</td>
                    <td>{r.passed ? <Badge tone="ok">đạt</Badge> : <Badge tone="warn">chưa đạt</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="hint">{val.data.note}</p>
          </>
        )}
      </section>

      <section className="card">
        <h2>
          Người lái mô phỏng HBA — tàu OSE-SB40 <Badge tone="research">{meta.hba_label}</Badge>
        </h2>
        {!meta.ose_sb40_case ? (
          <p className="muted">Dữ liệu OSE-SB40 chưa được cài trên máy chủ này.</p>
        ) : hba.error ? <ErrorBox error={hba.error} /> : !hba.data ? <Loading /> : (
          <>
            <p><b>Miền đã kiểm định:</b> {hba.data.validated_domain}.</p>
            <p><b>Giới hạn đã biết:</b> {hba.data.known_limits}.</p>
            <table className="data">
              <thead>
                <tr><th>Tập dữ liệu</th><th>Điều kiện</th><th>Vai trò</th><th>G3-5 (bề rộng, ≥ 90%)</th><th>G3-5b (vị trí, ≥ 80%)</th><th>Báo cáo</th></tr>
              </thead>
              <tbody>
                {Object.entries(hba.data.official).map(([g, o]) => (
                  <tr key={g}>
                    <td>{o.set}</td>
                    <td>{hba.data!.groups[g]?.label}</td>
                    <td>{o.role}</td>
                    <td><Badge tone={o.G3_5_passed ? "ok" : "warn"}>{fmt(100 * o["G3_5_fraction_in_0.8_1.2"], 1)}%</Badge></td>
                    <td><Badge tone={o.G3_5b_passed ? "ok" : "warn"}>{fmt(100 * o["G3_5b_fraction_per_side_20pct"], 1)}%</Badge></td>
                    <td>{o.report}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="hint">Mỗi điều kiện đầu RTS chạy HBA 10 lần (Monte Carlo). Nguồn RTS: {hba.data.credit}.</p>
          </>
        )}
      </section>

      <Explain title="Kiểm định là gì?">
        <p>
          Kiểm định là so kết quả mô hình với một nguồn độc lập, theo tiêu chí đã đặt trước khi chạy. Không được chỉnh tiêu chí sau khi xem kết quả.
        </p>
        <ul>
          <li><b>So mã với mã</b> (cột [R6] mô phỏng): kiểm tra phần mềm cài đặt đúng phương pháp MMG.</li>
          <li><b>So với thí nghiệm</b> (cột L7): đo sai số của chính phương pháp, thuộc bước đánh giá sau (Gate G2).</li>
          <li><b>Kiểm định HBA</b>: hiệu chỉnh trên một nhóm dữ liệu, kiểm định trên các nhóm chưa dùng. Kết quả chưa đạt cũng được công bố.</li>
        </ul>
      </Explain>
    </div>
  );
}
