import type { ReactElement } from "react";
import { equalAspect, extent, fmt, hullOutline, niceTicks, pathD, scale } from "../lib/chart";
import type { Track } from "../lib/api";

export interface PlanTrack {
  track: Track;
  L: number;
  B: number;
  label: string;
  color: string;
}

interface Props {
  tracks: PlanTrack[];
  /** Vẽ đường bao thân tàu mỗi `hullEvery` giây (0 = không vẽ). */
  hullEvery?: number;
  /** Chia tọa độ cho L (không thứ nguyên) thay vì mét. */
  perLength?: boolean;
  height?: number;
}

const W = 520;
const M = { l: 48, r: 12, t: 10, b: 36 };

/** Mặt bằng quỹ đạo: Bắc lên trên, Đông sang phải, tỷ lệ hai trục bằng nhau. */
export function PlanView({ tracks, hullEvery = 60, perLength = true, height = 400 }: Props) {
  const H = height;
  const k = (L: number) => (perLength ? 1 / L : 1);
  const east = tracks.map((t) => t.track.y.map((v) => v * k(t.L)));
  const north = tracks.map((t) => t.track.x.map((v) => v * k(t.L)));
  const [rx, ry] = equalAspect(extent(...east), extent(...north), W - M.l - M.r, H - M.t - M.b);
  const pad = (r: { min: number; max: number }) => ({ min: r.min - 0.04 * (r.max - r.min), max: r.max + 0.04 * (r.max - r.min) });
  const ex = pad(rx);
  const ny = pad(ry);
  const fx = scale(ex, M.l, W - M.r);
  const fy = scale(ny, H - M.b, M.t);
  const xt = niceTicks(ex, 6).ticks.filter((v) => v >= ex.min && v <= ex.max);
  const yt = niceTicks(ny, 6).ticks.filter((v) => v >= ny.min && v <= ny.max);
  const unit = perLength ? "/L" : " [m]";
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Mặt bằng quỹ đạo tàu">
        {yt.map((v) => (
          <g key={`y${v}`}>
            <line x1={M.l} x2={W - M.r} y1={fy(v)} y2={fy(v)} className="grid" />
            <text x={M.l - 6} y={fy(v) + 4} textAnchor="end" className="tick">{fmt(v, perLength ? 1 : 0)}</text>
          </g>
        ))}
        {xt.map((v) => (
          <g key={`x${v}`}>
            <line x1={fx(v)} x2={fx(v)} y1={M.t} y2={H - M.b} className="grid" />
            <text x={fx(v)} y={H - M.b + 16} textAnchor="middle" className="tick">{fmt(v, perLength ? 1 : 0)}</text>
          </g>
        ))}
        {tracks.map((t, i) => {
          const s = k(t.L);
          const hulls: ReactElement[] = [];
          if (hullEvery > 0) {
            let next = 0;
            t.track.t.forEach((time, j) => {
              if (time + 1e-9 < next) return;
              next = time + hullEvery;
              const pts = hullOutline(t.track.x[j], t.track.y[j], t.track.psi_deg[j], t.L, t.B)
                .map(([e, n]) => `${fx(e * s).toFixed(1)},${fy(n * s).toFixed(1)}`)
                .join(" ");
              hulls.push(<polygon key={j} points={pts} className="hull" style={{ stroke: t.color }} />);
            });
          }
          return (
            <g key={i}>
              {hulls}
              <path d={pathD(east[i], north[i], fx, fy)} fill="none" stroke={t.color} strokeWidth={1.8} />
            </g>
          );
        })}
        <g transform={`translate(${W - M.r - 18} ${M.t + 22})`} className="north">
          <path d="M0,-14 L6,6 L0,2 L-6,6 Z" />
          <text y={-17} textAnchor="middle">B</text>
        </g>
        <text x={(M.l + W - M.r) / 2} y={H - 4} textAnchor="middle" className="label">y{unit} (Đông)</text>
        <text transform={`translate(13 ${(M.t + H - M.b) / 2}) rotate(-90)`} textAnchor="middle" className="label">x{unit} (Bắc)</text>
      </svg>
      {tracks.length > 1 && (
        <figcaption className="legend">
          {tracks.map((t, i) => (
            <span key={i}><i style={{ background: t.color }} />{t.label}</span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}
