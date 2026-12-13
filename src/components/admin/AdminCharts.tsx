import React, { useState } from 'react';
import { LiveTrendPoint } from '../../types/admin';

interface LiveTrendChartProps {
  data: LiveTrendPoint[];
  isLive: boolean;
}

export const LiveTrendChart: React.FC<LiveTrendChartProps> = ({ data, isLive }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const W = 680;
  const H = 220;
  const PAD_L = 44;
  const PAD_R = 16;
  const PAD_T = 18;
  const PAD_B = 28;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const usersArr = data.map((d) => d.activeUsers);
  const sessArr = data.map((d) => d.sessions);
  const maxY = Math.max(100, ...usersArr, ...sessArr) * 1.12;
  const minY = 0;

  const xAt = (idx: number) =>
    PAD_L + (data.length <= 1 ? 0 : (idx / (data.length - 1)) * plotW);
  const yAt = (val: number) =>
    PAD_T + plotH - ((val - minY) / (maxY - minY)) * plotH;

  const buildPath = (vals: number[]) =>
    vals.map((v, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`).join(' ');

  const buildArea = (vals: number[]) => {
    if (vals.length === 0) return '';
    const line = buildPath(vals);
    return `${line} L ${xAt(vals.length - 1).toFixed(1)} ${(PAD_T + plotH).toFixed(1)} L ${xAt(0).toFixed(1)} ${(PAD_T + plotH).toFixed(1)} Z`;
  };

  const activePoint = hoverIdx !== null && data[hoverIdx] ? data[hoverIdx] : data[data.length - 1];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-4 text-slate-300">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-100">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" />
            Pengguna Aktif ({activePoint ? activePoint.activeUsers.toLocaleString('id-ID') : 0})
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-100">
            <span className="w-2.5 h-2.5 rounded-sm bg-cyan-400 inline-block" />
            Sesi / Menit ({activePoint ? activePoint.sessions.toLocaleString('id-ID') : 0})
          </span>
        </div>
        <span className="text-slate-400 font-mono tabular-nums">
          {activePoint ? `${activePoint.label} · ${isLive ? 'Stream Aktif' : 'Stream Dijeda'}` : ''}
        </span>
      </div>

      <div className="w-full overflow-hidden">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-52 select-none">
          <defs>
            <linearGradient id="amberArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
            const y = PAD_T + plotH * (1 - t);
            const val = Math.round(maxY * t);
            return (
              <g key={i}>
                <line x1={PAD_L} y1={y} x2={W - PAD_R} y2={y} stroke="#333E59" strokeWidth="1" />
                <text x={PAD_L - 8} y={y + 3} textAnchor="end" fontSize="10" fill="#94A3B8" className="font-mono">
                  {val}
                </text>
              </g>
            );
          })}

          {/* Series Areas & Lines */}
          <path d={buildArea(usersArr)} fill="url(#amberArea)" />
          <path d={buildPath(usersArr)} fill="none" stroke="#F59E0B" strokeWidth="2.5" strokeLinejoin="round" />
          <path d={buildPath(sessArr)} fill="none" stroke="#22D3EE" strokeWidth="2" strokeLinejoin="round" />

          {/* Hover Vertical Line & Dots */}
          {data.map((d, i) => {
            const x = xAt(i);
            const isHovered = hoverIdx === i;
            return (
              <g key={i}>
                {isHovered && (
                  <line x1={x} y1={PAD_T} x2={x} y2={PAD_T + plotH} stroke="#64748B" strokeDasharray="3 3" />
                )}
                <circle
                  cx={x}
                  cy={yAt(d.activeUsers)}
                  r={isHovered ? 4.5 : 2.5}
                  fill="#F59E0B"
                  stroke="#1E2433"
                  strokeWidth="1.5"
                />
                <circle
                  cx={x}
                  cy={yAt(d.sessions)}
                  r={isHovered ? 4 : 2}
                  fill="#22D3EE"
                  stroke="#1E2433"
                  strokeWidth="1.5"
                />
                {(i === 0 || i === data.length - 1 || i % 3 === 0) && (
                  <text x={x} y={H - 6} textAnchor="middle" fontSize="9.5" fill="#94A3B8" className="font-mono">
                    {d.label.slice(0, 5)}
                  </text>
                )}
                <rect
                  x={x - plotW / Math.max(1, data.length * 2)}
                  y={PAD_T}
                  width={plotW / Math.max(1, data.length)}
                  height={plotH}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(i)}
                  onMouseLeave={() => setHoverIdx(null)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

interface HorizontalBarChartProps {
  items: Array<{ label: string; value: number; formattedValue: string; color?: string }>;
}

export const HorizontalBarChart: React.FC<HorizontalBarChartProps> = ({ items }) => {
  const maxVal = Math.max(1, ...items.map((it) => it.value));
  return (
    <div className="space-y-3">
      {items.map((it, idx) => {
        const pct = Math.max(4, Math.round((it.value / maxVal) * 100));
        return (
          <div key={idx} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300 truncate pr-3">{it.label}</span>
              <span className="font-mono font-semibold text-slate-100 tabular-nums shrink-0">
                {it.formattedValue}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#141824] overflow-hidden border border-[#333E59]/60">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${pct}%`, backgroundColor: it.color || '#F59E0B' }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
