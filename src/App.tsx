import { useEffect, useState } from "react";
import { api, type Meta } from "./lib/api";
import { useAsync } from "./lib/useApi";
import { ErrorBox, Loading } from "./components/Status";
import { M1Ship } from "./screens/M1Ship";
import { M2Manoeuvre } from "./screens/M2Manoeuvre";
import { M5Validation } from "./screens/M5Validation";
import { Pending } from "./screens/Pending";

const SCREENS = [
  { id: "m1", short: "M1", title: "Tàu và mô hình" },
  { id: "m2", short: "M2", title: "Thử điều động" },
  { id: "m3", short: "M3", title: "Hoạt hình" },
  { id: "m4", short: "M4", title: "Qua khúc cong" },
  { id: "m5", short: "M5", title: "Kiểm định và giới hạn" },
] as const;
type ScreenId = (typeof SCREENS)[number]["id"];

function currentScreen(): ScreenId {
  const h = window.location.hash.replace(/^#\/?/, "");
  return (SCREENS.find((s) => s.id === h)?.id ?? "m1") as ScreenId;
}

export function App() {
  const [screen, setScreen] = useState<ScreenId>(currentScreen);
  const meta = useAsync(api.meta, []);
  useEffect(() => {
    const onHash = () => setScreen(currentScreen());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const active = SCREENS.find((s) => s.id === screen)!;
  useEffect(() => {
    document.title = `${active.short} ${active.title} · ose-shas`;
  }, [active]);

  return (
    <div className="app">
      <header className="top">
        <a className="brand" href="#/m1">
          <span className="logo" aria-hidden>◆</span>
          <span>
            <b>ose-shas</b>
            <small>Mô phỏng điều động tàu nhanh</small>
          </span>
        </a>
        <nav aria-label="Màn hình">
          {SCREENS.map((s) => (
            <a key={s.id} href={`#/${s.id}`} className={s.id === screen ? "active" : ""} aria-current={s.id === screen ? "page" : undefined}>
              <span className="short">{s.short}</span>
              <span className="long">{s.title}</span>
            </a>
          ))}
        </nav>
        {meta.data && <span className="version">v{meta.data.version}</span>}
      </header>
      <PositioningBanner meta={meta.data} />
      <main>
        <h1>
          <span className="short">{active.short}</span> {active.title}
        </h1>
        {meta.error ? <ErrorBox error={meta.error} /> : !meta.data ? <Loading text="Đang kết nối máy chủ…" /> : <Screen id={screen} meta={meta.data} />}
      </main>
      <footer>
        {meta.data && (
          <>
            <p>
              <b>Nguồn:</b> {meta.data.sources.r6}
            </p>
            <p>
              <b>Dữ liệu mô phỏng thời gian thực (RTS):</b> {meta.data.sources.rts}
            </p>
          </>
        )}
        <p className="muted">© Smart Port &amp; Logistics Solutions · Công cụ nghiên cứu, kết quả không dùng thay cho thẩm định thiết kế.</p>
      </footer>
    </div>
  );
}

function PositioningBanner({ meta }: { meta: Meta | null }) {
  return (
    <div className="banner" role="note">
      <span aria-hidden>ⓘ</span> {meta ? meta.positioning : "…"}
    </div>
  );
}

function Screen({ id, meta }: { id: ScreenId; meta: Meta }) {
  switch (id) {
    case "m1":
      return <M1Ship />;
    case "m2":
      return <M2Manoeuvre />;
    case "m5":
      return <M5Validation meta={meta} />;
    case "m3":
      return <Pending what="Hoạt hình quỹ đạo và thân tàu theo thời gian" step="D2.4" />;
    case "m4":
      return <Pending what={`Qua khúc cong OSE-SB40 với HBA (${meta.hba_label})`} step="D2.5" />;
  }
}
