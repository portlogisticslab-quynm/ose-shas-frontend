import { equalAspect, extent, fmt, niceTicks, pathD, scale } from "../lib/chart";
import type { Pt } from "../lib/api";

export interface Layer {
  /** Các đường, mỗi đường là dãy điểm (x Bắc, y Đông) [m]; điểm NaN ngắt đoạn. */
  lines: Pt[][];
  color: string;
  width?: number;
  dash?: string;
  opacity?: number;
  label?: string;
}

interface Props {
  layers: Layer[];
  /** Khung nhìn tính theo các lớp này (mặc định: lớp đầu tiên). */
  fitTo?: Pt[][];
  height?: number;
}

const W = 560;
const M = { l: 52, r: 10, t: 10, b: 34 };

/** Mặt bằng khu nước (Bắc lên trên, Đông sang phải), tỷ lệ hai trục bằng nhau, đơn vị mét. */
export function ChannelView({ layers, fitTo, height = 460 }: Props) {
  const H = height;
  const fit = fitTo ?? layers[0]?.lines ?? [];
  const east = fit.flatMap((l) => l.map((p) => p[1]));
  const north = fit.flatMap((l) => l.map((p) => p[0]));
  const [ex, ny] = equalAspect(extent(east), extent(north), W - M.l - M.r, H - M.t - M.b);
  const fx = scale(ex, M.l, W - M.r);
  const fy = scale(ny, H - M.b, M.t);
  const xt = niceTicks(ex, 5).ticks.filter((v) => v >= ex.min && v <= ex.max);
  const yt = niceTicks(ny, 6).ticks.filter((v) => v >= ny.min && v <= ny.max);
  const labelled = layers.filter((l) => l.label);
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Mặt bằng khu nước và quỹ đạo">
        <defs>
          <clipPath id="cv-clip">
            <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} />
          </clipPath>
        </defs>
        {yt.map((v) => (
          <g key={`y${v}`}>
            <line x1={M.l} x2={W - M.r} y1={fy(v)} y2={fy(v)} className="grid" />
            <text x={M.l - 6} y={fy(v) + 4} textAnchor="end" className="tick">{fmt(v, 0)}</text>
          </g>
        ))}
        {xt.map((v) => (
          <g key={`x${v}`}>
            <line x1={fx(v)} x2={fx(v)} y1={M.t} y2={H - M.b} className="grid" />
            <text x={fx(v)} y={H - M.b + 16} textAnchor="middle" className="tick">{fmt(v, 0)}</text>
          </g>
        ))}
        <g clipPath="url(#cv-clip)">
          {layers.map((layer, i) => (
            <g key={i} opacity={layer.opacity ?? 1}>
              {layer.lines.map((line, j) => (
                <path
                  key={j}
                  d={pathD(line.map((p) => p[1]), line.map((p) => p[0]), fx, fy)}
                  fill="none"
                  stroke={layer.color}
                  strokeWidth={layer.width ?? 1.2}
                  strokeDasharray={layer.dash}
                />
              ))}
            </g>
          ))}
        </g>
        <g transform={`translate(${W - M.r - 18} ${M.t + 22})`} className="north">
          <path d="M0,-14 L6,6 L0,2 L-6,6 Z" />
          <text y={-17} textAnchor="middle">B</text>
        </g>
        <text x={(M.l + W - M.r) / 2} y={H - 4} textAnchor="middle" className="label">y [m] (Đông)</text>
        <text transform={`translate(13 ${(M.t + H - M.b) / 2}) rotate(-90)`} textAnchor="middle" className="label">x [m] (Bắc)</text>
      </svg>
      {labelled.length > 0 && (
        <figcaption className="legend">
          {labelled.map((l, i) => (
            <span key={i}>
              <i style={l.dash ? { borderTop: `2px dashed ${l.color}`, height: 0 } : { background: l.color }} />
              {l.label}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}
