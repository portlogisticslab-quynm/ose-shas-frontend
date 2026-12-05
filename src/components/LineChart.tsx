import { extent, fmt, niceTicks, pathD, scale } from "../lib/chart";

export interface Series {
  x: readonly number[];
  y: readonly number[];
  label: string;
  color: string;
  dash?: string;
}

interface Props {
  series: Series[];
  xLabel: string;
  yLabel: string;
  height?: number;
  zeroLine?: boolean;
}

const W = 520;
const M = { l: 52, r: 12, t: 10, b: 38 };

/** Biểu đồ đường SVG co giãn theo chiều rộng khung chứa. */
export function LineChart({ series, xLabel, yLabel, height = 220, zeroLine = true }: Props) {
  const H = height;
  const xt = niceTicks(extent(...series.map((s) => s.x)), 6);
  const yt = niceTicks(extent(...series.map((s) => s.y)), 5);
  const fx = scale(xt.range, M.l, W - M.r);
  const fy = scale(yt.range, H - M.b, M.t);
  const digits = (t: number[]) => (t.length > 1 && Math.abs(t[1] - t[0]) < 1 ? 1 : 0);
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${yLabel} theo ${xLabel}`}>
        {yt.ticks.map((v) => (
          <g key={`y${v}`}>
            <line x1={M.l} x2={W - M.r} y1={fy(v)} y2={fy(v)} className={v === 0 && zeroLine ? "axis0" : "grid"} />
            <text x={M.l - 6} y={fy(v) + 4} textAnchor="end" className="tick">
              {fmt(v, digits(yt.ticks))}
            </text>
          </g>
        ))}
        {xt.ticks.map((v) => (
          <g key={`x${v}`}>
            <line x1={fx(v)} x2={fx(v)} y1={M.t} y2={H - M.b} className="grid" />
            <text x={fx(v)} y={H - M.b + 16} textAnchor="middle" className="tick">
              {fmt(v, digits(xt.ticks))}
            </text>
          </g>
        ))}
        {series.map((s, i) => (
          <path key={i} d={pathD(s.x, s.y, fx, fy)} fill="none" stroke={s.color} strokeWidth={1.8} strokeDasharray={s.dash} />
        ))}
        <text x={(M.l + W - M.r) / 2} y={H - 4} textAnchor="middle" className="label">
          {xLabel}
        </text>
        <text transform={`translate(13 ${(M.t + H - M.b) / 2}) rotate(-90)`} textAnchor="middle" className="label">
          {yLabel}
        </text>
      </svg>
      {series.filter((s) => s.label).length > 1 && (
        <figcaption className="legend">
          {series.filter((s) => s.label).map((s, i) => (
            <span key={i}>
              <i style={s.dash ? { borderTop: `2px dashed ${s.color}`, height: 0 } : { background: s.color }} />
              {s.label}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}
