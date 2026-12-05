import { useEffect, useMemo, useRef, useState } from "react";
import { equalAspect, extent, fmt, hullOutline } from "../lib/chart";
import type { Pt } from "../lib/api";

export interface Actor {
  label: string;
  color: string;
  L: number;
  B: number;
  t: number[];
  x: number[];
  y: number[];
  psi_deg: number[];
  /** Tùy chọn, để hiện trên bảng số: góc lái [°], tốc độ quay [°/s], vận tốc [m/s]. */
  delta_deg?: number[];
  r_deg_s?: number[];
  speed_ms?: number[];
}

interface Props {
  actors: Actor[];
  /** Đường nền (biên luồng, trục tuyến), tọa độ (x Bắc, y Đông). */
  background?: { lines: Pt[][]; color: string; dash?: number[] }[];
  /** Bắt đầu ở chế độ bám theo tàu (khu nước lớn so với tàu). */
  initialFollow?: boolean;
}

const SPEEDS = [1, 5, 20, 60];

/** Canvas không hiểu biến CSS: đổi "var(--x)" thành giá trị màu thật. */
function resolveColor(c: string): string {
  const m = /^var\((--[\w-]+)\)$/.exec(c.trim());
  if (!m) return c;
  return getComputedStyle(document.documentElement).getPropertyValue(m[1]).trim() || "#0b6fa4";
}

/** Nội suy tuyến tính giá trị tại thời điểm t. */
export function sampleAt(ts: readonly number[], vs: readonly number[], t: number): number {
  if (t <= ts[0]) return vs[0];
  const n = ts.length - 1;
  if (t >= ts[n]) return vs[n];
  let lo = 0;
  let hi = n;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (ts[mid] <= t) lo = mid;
    else hi = mid;
  }
  const w = (t - ts[lo]) / (ts[hi] - ts[lo]);
  return vs[lo] + w * (vs[hi] - vs[lo]);
}

/** Hoạt hình 2D trên Canvas: thân tàu đúng tỷ lệ, vệt đã đi, véc tơ hướng mũi. */
export function Animation({ actors, background = [], initialFollow = false }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(20);
  const [follow, setFollow] = useState(initialFollow);
  const tMax = useMemo(() => Math.max(...actors.map((a) => a.t[a.t.length - 1] ?? 0)), [actors]);

  useEffect(() => {
    setT(0);
    setPlaying(false);
    setFollow(initialFollow);
  }, [actors, initialFollow]);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const dt = ((now - last) / 1000) * speed;
      last = now;
      setT((prev) => {
        const next = prev + dt;
        if (next >= tMax) {
          setPlaying(false);
          return tMax;
        }
        return next;
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, tMax]);

  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const Wc = c.clientWidth;
    const Hc = c.clientHeight;
    c.width = Wc * dpr;
    c.height = Hc * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, Wc, Hc);
    ctx.fillStyle = "#eaf3f8";
    ctx.fillRect(0, 0, Wc, Hc);

    // khung nhìn: toàn cảnh hoặc bám theo tàu thứ nhất (cửa sổ 6 L)
    const a0 = actors[0];
    let rx;
    let ry;
    if (follow && a0) {
      const cx = sampleAt(a0.t, a0.y, t);
      const cy = sampleAt(a0.t, a0.x, t);
      [rx, ry] = equalAspect({ min: cx - 3 * a0.L, max: cx + 3 * a0.L }, { min: cy - 3 * a0.L, max: cy + 3 * a0.L }, Wc, Hc);
    } else {
      const east = [...actors.flatMap((a) => a.y), ...background.flatMap((b) => b.lines.flatMap((l) => l.map((p) => p[1])))];
      const north = [...actors.flatMap((a) => a.x), ...background.flatMap((b) => b.lines.flatMap((l) => l.map((p) => p[0])))];
      const e = extent(east);
      const n = extent(north);
      const pad = 0.06 * Math.max(e.max - e.min, n.max - n.min);
      [rx, ry] = equalAspect({ min: e.min - pad, max: e.max + pad }, { min: n.min - pad, max: n.max + pad }, Wc, Hc);
    }
    const px = (east: number) => ((east - rx.min) / (rx.max - rx.min)) * Wc;
    const py = (north: number) => Hc - ((north - ry.min) / (ry.max - ry.min)) * Hc;

    const poly = (pts: Pt[], close: boolean) => {
      ctx.beginPath();
      let pen = false;
      for (const [n, e] of pts) {
        if (!Number.isFinite(n) || !Number.isFinite(e)) {
          pen = false;
          continue;
        }
        if (pen) ctx.lineTo(px(e), py(n));
        else ctx.moveTo(px(e), py(n));
        pen = true;
      }
      if (close) ctx.closePath();
    };
    for (const b of background) {
      ctx.strokeStyle = resolveColor(b.color);
      ctx.lineWidth = 1.5;
      ctx.setLineDash(b.dash ?? []);
      for (const l of b.lines) {
        poly(l, false);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    for (const a of actors) {
      const color = resolveColor(a.color);
      // vệt đã đi
      const n = a.t.findIndex((v) => v > t);
      const upto = n < 0 ? a.t.length : n;
      const trail: Pt[] = a.x.slice(0, upto).map((x, i) => [x, a.y[i]]);
      trail.push([sampleAt(a.t, a.x, t), sampleAt(a.t, a.y, t)]);
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 1.5;
      poly(trail, false);
      ctx.stroke();
      ctx.globalAlpha = 1;
      // thân tàu
      const x = sampleAt(a.t, a.x, t);
      const y = sampleAt(a.t, a.y, t);
      const psi = sampleAt(a.t, a.psi_deg, t);
      const hull = hullOutline(x, y, psi, a.L, a.B).map(([e, nn]) => [nn, e] as Pt);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.85;
      poly(hull, true);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "#0b2a3d";
      ctx.lineWidth = 1;
      ctx.stroke();
      // hướng mũi kéo dài 0,6 L
      const p = (psi * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(px(y + 0.5 * a.L * Math.sin(p)), py(x + 0.5 * a.L * Math.cos(p)));
      ctx.lineTo(px(y + 1.1 * a.L * Math.sin(p)), py(x + 1.1 * a.L * Math.cos(p)));
      ctx.strokeStyle = color;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // thước tỷ lệ
    const m = 10 ** Math.floor(Math.log10((rx.max - rx.min) / 5));
    const bar = [1, 2, 5].map((k) => k * m).filter((v) => (v / (rx.max - rx.min)) * Wc < Wc / 4).pop() ?? m;
    const bw = (bar / (rx.max - rx.min)) * Wc;
    ctx.fillStyle = "#1c2730";
    ctx.fillRect(14, Hc - 18, bw, 3);
    ctx.font = "12px system-ui, sans-serif";
    ctx.fillText(`${fmt(bar, 0)} m`, 14, Hc - 24);
  }, [actors, background, t, follow]);

  return (
    <div className="anim">
      <canvas ref={canvas} className="anim-canvas" aria-label="Hoạt hình tàu" />
      <div className="anim-controls">
        <button className="primary" onClick={() => (t >= tMax ? (setT(0), setPlaying(true)) : setPlaying(!playing))}>
          {playing ? "⏸ Dừng" : "▶ Chạy"}
        </button>
        <span className="speeds" role="radiogroup" aria-label="Tốc độ phát">
          {SPEEDS.map((s) => (
            <button key={s} className={s === speed ? "on" : ""} role="radio" aria-checked={s === speed} onClick={() => setSpeed(s)}>
              ×{s}
            </button>
          ))}
        </span>
        <input type="range" min={0} max={tMax} step={0.5} value={t} onChange={(e) => { setPlaying(false); setT(Number(e.target.value)); }} aria-label="Thời điểm" />
        <label className="follow">
          <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} /> Bám theo tàu
        </label>
      </div>
      <table className="data hud">
        <thead>
          <tr><th></th><th>t [s]</th><th>ψ [°]</th><th>V [kn]</th><th>r [°/s]</th><th>δ [°]</th></tr>
        </thead>
        <tbody>
          {actors.map((a, i) => (
            <tr key={i}>
              <td><i className="dot" style={{ background: a.color }} />{a.label}</td>
              <td className="num">{fmt(Math.min(t, a.t[a.t.length - 1]), 0)}</td>
              <td className="num">{fmt((((sampleAt(a.t, a.psi_deg, t) % 360) + 360) % 360), 1)}</td>
              <td className="num">{a.speed_ms ? fmt(sampleAt(a.t, a.speed_ms, t) / 0.5144, 1) : "–"}</td>
              <td className="num">{a.r_deg_s ? fmt(sampleAt(a.t, a.r_deg_s, t), 2) : "–"}</td>
              <td className="num">{a.delta_deg ? fmt(sampleAt(a.t, a.delta_deg, t), 0) : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
