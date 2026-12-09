import React, { useState } from 'react';

export interface BarDatum {
  label: string;
  value: number;
  secondaryValue?: number;
  color: string;
  secondaryColor?: string;
}

export function ComparisonBarChart({
  data,
  height = 200,
  unit = '',
  primaryLabel = 'Primary',
  secondaryLabel = 'Secondary',
}: {
  data: BarDatum[];
  height?: number;
  unit?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.value, d.secondaryValue ?? 0)),
  );

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-44 text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
        No recorded data yet. Run an inspection or calculation to populate this chart.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative w-full" style={{ height }}>
        <svg
          viewBox={`0 0 ${Math.max(360, data.length * 76)} ${height}`}
          className="w-full h-full overflow-visible"
          role="img"
          aria-label="Bar chart comparison"
        >
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = 16 + (height - 44) * (1 - t);
            return (
              <g key={t}>
                <line
                  x1={0}
                  y1={y}
                  x2={Math.max(360, data.length * 76)}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray={t === 0 ? undefined : '3 3'}
                />
                <text
                  x={0}
                  y={y - 4}
                  className="fill-slate-400 text-[10px] font-mono tabular-nums"
                >
                  {Math.round(maxVal * t)}
                  {unit}
                </text>
              </g>
            );
          })}

          {data.map((item, idx) => {
            const colWidth = Math.max(360, data.length * 76) / data.length;
            const centerX = idx * colWidth + colWidth / 2;
            const hasSecondary = item.secondaryValue !== undefined;
            const barW = hasSecondary ? 18 : 28;
            const chartH = height - 44;
            const h1 = Math.max(3, (item.value / maxVal) * chartH);
            const h2 = hasSecondary
              ? Math.max(3, ((item.secondaryValue ?? 0) / maxVal) * chartH)
              : 0;
            const isHover = hoveredIdx === idx;

            return (
              <g
                key={item.label + idx}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={hasSecondary ? centerX - barW - 2 : centerX - barW / 2}
                  y={16 + chartH - h1}
                  width={barW}
                  height={h1}
                  rx={4}
                  fill={item.color}
                  opacity={hoveredIdx === null || isHover ? 1 : 0.45}
                />
                {hasSecondary && (
                  <rect
                    x={centerX + 2}
                    y={16 + chartH - h2}
                    width={barW}
                    height={h2}
                    rx={4}
                    fill={item.secondaryColor || '#64748b'}
                    opacity={hoveredIdx === null || isHover ? 1 : 0.45}
                  />
                )}
                <text
                  x={centerX}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-slate-600 text-[11px] font-medium"
                >
                  {item.label.length > 10 ? `${item.label.slice(0, 9)}…` : item.label}
                </text>
              </g>
            );
          })}
        </svg>

        {hoveredIdx !== null && data[hoveredIdx] && (
          <div className="absolute top-1 right-2 bg-slate-900 text-white text-xs px-3 py-1.5 rounded-md shadow-sm pointer-events-none font-mono tabular-nums">
            <span className="font-semibold font-sans mr-2">{data[hoveredIdx].label}:</span>
            <span>
              {primaryLabel} {data[hoveredIdx].value}
              {unit}
            </span>
            {data[hoveredIdx].secondaryValue !== undefined && (
              <span className="ml-2 text-slate-300">
                · {secondaryLabel} {data[hoveredIdx].secondaryValue}
                {unit}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

export function DonutBreakdownChart({
  slices,
  centerLabel,
  centerValue,
}: {
  slices: DonutSlice[];
  centerLabel: string;
  centerValue: string;
}) {
  const total = slices.reduce((sum, s) => sum + Math.max(0, s.value), 0);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  if (total <= 0) {
    return (
      <div className="flex items-center justify-center h-44 text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
        Add quantities or run analysis to view category distribution.
      </div>
    );
  }

  let cumulativeOffset = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-40 h-40 shrink-0">
        <svg viewBox="0 0 144 144" className="w-full h-full -rotate-90">
          <circle
            cx="72"
            cy="72"
            r={radius}
            fill="none"
            stroke="#f1f5f9"
            strokeWidth="16"
          />
          {slices.map((slice) => {
            const pct = slice.value / total;
            const dash = pct * circumference;
            const offset = -cumulativeOffset;
            cumulativeOffset += dash;
            return (
              <circle
                key={slice.label}
                cx="72"
                cy="72"
                r={radius}
                fill="none"
                stroke={slice.color}
                strokeWidth="16"
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={offset}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
          <span className="text-[11px] text-slate-500">{centerLabel}</span>
          <span className="text-sm font-semibold text-slate-900 font-mono tabular-nums truncate max-w-[100px]">
            {centerValue}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2">
        {slices.map((slice) => {
          const pct = Math.round((slice.value / total) * 1000) / 10;
          return (
            <div key={slice.label} className="flex items-center justify-between text-xs gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="text-slate-700 truncate">{slice.label}</span>
              </div>
              <span className="font-mono tabular-nums text-slate-900 font-medium shrink-0">
                {pct}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
