import React, { useState } from 'react';
import { motion } from 'framer-motion';

export interface ChartDatum {
  label: string;
  value: number;
  secondaryValue?: number;
}

interface AreaTrendChartProps {
  data: ChartDatum[];
  height?: number;
  valueSuffix?: string;
  primaryLabel?: string;
}

export const AreaTrendChart: React.FC<AreaTrendChartProps> = ({
  data,
  height = 220,
  valueSuffix = '',
  primaryLabel = 'Registrations',
}) => {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  if (data.length === 0) return null;

  const width = 640;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 30;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const maxVal = Math.max(...data.map((d) => d.value), 10) * 1.15;

  const points = data.map((d, i) => {
    const x = padLeft + (data.length === 1 ? chartW / 2 : (i / (data.length - 1)) * chartW);
    const y = padTop + chartH - (d.value / maxVal) * chartH;
    return { x, y, ...d };
  });

  const linePath = points
    .map((pt, i) => {
      if (i === 0) return `M ${pt.x} ${pt.y}`;
      const prev = points[i - 1];
      const cx = (prev.x + pt.x) / 2;
      return `C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
    })
    .join(' ');

  const areaPath = `${linePath} L ${points[points.length - 1].x} ${padTop + chartH} L ${points[0].x} ${padTop + chartH} Z`;

  const gridLines = [0, 0.25, 0.5, 0.75, 1];
  const activePoint = hoverIndex !== null ? points[hoverIndex] : null;

  return (
    <div className="relative w-full select-none">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible"
        role="img"
        aria-label={primaryLabel}
      >
        <defs>
          <linearGradient id="vitbAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.20" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {gridLines.map((ratio, idx) => {
          const y = padTop + chartH * (1 - ratio);
          const val = Math.round(maxVal * ratio);
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="var(--border)"
                strokeDasharray={ratio === 0 ? undefined : '3 4'}
                strokeWidth={1}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-[var(--text-tertiary)] text-[10px] font-mono-tabular"
              >
                {val}
              </text>
            </g>
          );
        })}

        <motion.path
          d={areaPath}
          fill="url(#vitbAreaGrad)"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.45 }}
        />

        <motion.path
          d={linePath}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={2.25}
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        />

        {activePoint && (
          <g>
            <line
              x1={activePoint.x}
              y1={padTop}
              x2={activePoint.x}
              y2={padTop + chartH}
              stroke="var(--border-strong)"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
            <circle
              cx={activePoint.x}
              cy={activePoint.y}
              r={5}
              fill="var(--bg-surface)"
              stroke="var(--accent)"
              strokeWidth={2.5}
            />
          </g>
        )}

        {points.map((pt, i) => {
          const showLabel = data.length <= 8 || i % 2 === 0 || i === data.length - 1;
          return (
            <g key={pt.label}>
              {showLabel && (
                <text
                  x={pt.x}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-[var(--text-tertiary)] text-[10px] font-mono-tabular"
                >
                  {pt.label}
                </text>
              )}
              <rect
                x={pt.x - chartW / (data.length * 2)}
                y={padTop}
                width={chartW / data.length}
                height={chartH + 16}
                fill="transparent"
                onMouseEnter={() => setHoverIndex(i)}
                onMouseLeave={() => setHoverIndex(null)}
              />
            </g>
          );
        })}
      </svg>

      {activePoint && (
        <div
          className="pointer-events-none absolute top-2 z-10 rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 shadow-[var(--shadow-md)] text-[12px]"
          style={{
            left: `${Math.min(Math.max((activePoint.x / width) * 100, 12), 82)}%`,
            transform: 'translateX(-50%)',
          }}
        >
          <div className="text-[var(--text-secondary)]">{activePoint.label}</div>
          <div className="font-semibold text-[var(--text-primary)] font-mono-tabular">
            {activePoint.value.toLocaleString()} {valueSuffix}
          </div>
        </div>
      )}
    </div>
  );
};

interface HorizontalBarItem {
  label: string;
  value: number;
  maxValue?: number;
  hint?: string;
  tone?: 'accent' | 'success' | 'warning';
}

export const CleanBarList: React.FC<{ items: HorizontalBarItem[] }> = ({ items }) => {
  const globalMax = Math.max(...items.map((i) => i.maxValue ?? i.value), 1);
  const colorMap = {
    accent: 'bg-[var(--accent)]',
    success: 'bg-[var(--success)]',
    warning: 'bg-[var(--warning)]',
  };

  return (
    <div className="space-y-3.5">
      {items.map((item, idx) => {
        const pct = Math.min(100, Math.round((item.value / (item.maxValue ?? globalMax)) * 100));
        return (
          <div key={item.label} className="space-y-1.5">
            <div className="flex items-center justify-between text-[13px]">
              <span className="font-medium text-[var(--text-primary)] truncate pr-2">
                {item.label}
              </span>
              <span className="font-mono-tabular text-[12px] text-[var(--text-secondary)] shrink-0">
                {item.hint ?? item.value.toLocaleString()}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.55, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
                className={`h-full rounded-full ${colorMap[item.tone ?? 'accent']}`}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
