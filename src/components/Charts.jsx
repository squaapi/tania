import React, { useState } from 'react';
import { formatMkd } from '../data/mockData';

export function TrajectoryChart({ data }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const w = 520;
  const h = 164;
  const padX = 28;
  const padTop = 18;
  const padBottom = 30;
  const maxVal = 1050000;

  const getX = (i) => padX + (i * (w - padX * 2)) / (data.length - 1);
  const getY = (val) => h - padBottom - (val / maxVal) * (h - padTop - padBottom);

  const buildPath = (key) =>
    data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(d[key])}`).join(' ');

  return (
    <div className="svg-chart-wrap">
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {[0.25, 0.55, 0.85].map((ratio, idx) => {
          const y = h - padBottom - ratio * (h - padTop - padBottom);
          return (
            <line
              key={idx}
              x1={padX}
              x2={w - padX}
              y1={y}
              y2={y}
              stroke="var(--outline-variant)"
              strokeWidth="1"
            />
          );
        })}

        {/* Spend dashed */}
        <path
          d={buildPath('spend')}
          fill="none"
          stroke="var(--outline)"
          strokeWidth="1.75"
          strokeDasharray="4 4"
        />
        {/* Profit emerald */}
        <path d={buildPath('profit')} fill="none" stroke="var(--emerald)" strokeWidth="2" />
        {/* Revenue primary */}
        <path d={buildPath('revenue')} fill="none" stroke="var(--primary)" strokeWidth="2.1" />

        {/* End dots + hover targets */}
        {data.map((d, i) => {
          const cx = getX(i);
          const isLast = i === data.length - 1;
          const isHovered = hoverIdx === i;
          return (
            <g key={d.month}>
              {isHovered && (
                <line
                  x1={cx}
                  x2={cx}
                  y1={padTop}
                  y2={h - padBottom}
                  stroke="var(--outline-variant)"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
              )}
              {(isLast || isHovered) && (
                <>
                  <circle cx={cx} cy={getY(d.revenue)} r={isHovered ? 4 : 3.2} fill="var(--primary)" />
                  <circle cx={cx} cy={getY(d.profit)} r={isHovered ? 4 : 3.2} fill="var(--emerald)" />
                  <circle cx={cx} cy={getY(d.spend)} r={isHovered ? 3.5 : 2.8} fill="var(--outline)" />
                </>
              )}
              <text
                x={cx}
                y={h - 8}
                textAnchor="middle"
                fill="var(--outline)"
                fontSize="10"
                fontFamily="var(--font-mono)"
              >
                {d.month}
              </text>
              <rect
                x={cx - 32}
                y={padTop}
                width={64}
                height={h - padTop}
                fill="transparent"
                style={{ cursor: 'crosshair' }}
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
              />
            </g>
          );
        })}
      </svg>

      {hoverIdx !== null && (
        <div
          className="chart-tooltip mono"
          style={{
            left: `${Math.min(72, Math.max(8, (hoverIdx / (data.length - 1)) * 78))}%`,
            top: '6px',
          }}
        >
          <div style={{ fontWeight: 600, marginBottom: '2px' }}>{data[hoverIdx].month} 2026</div>
          <div>Rev: {formatMkd(data[hoverIdx].revenue)} MKD</div>
          <div style={{ color: '#6EE7B7' }}>Profit: {formatMkd(data[hoverIdx].profit)} MKD</div>
          <div style={{ opacity: 0.8 }}>Spend: {formatMkd(data[hoverIdx].spend)} MKD</div>
        </div>
      )}
    </div>
  );
}

export function MiniSpendLineChart({ data }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const w = 260;
  const h = 112;
  const padX = 18;
  const padTop = 14;
  const padBottom = 24;
  const minVal = 190000;
  const maxVal = 370000;

  const getX = (i) => padX + (i * (w - padX * 2)) / (data.length - 1);
  const getY = (val) => h - padBottom - ((val - minVal) / (maxVal - minVal)) * (h - padTop - padBottom);
  const path = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(d.spend)}`).join(' ');

  return (
    <div className="svg-chart-wrap">
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {[0.25, 0.65].map((r, idx) => {
          const y = h - padBottom - r * (h - padTop - padBottom);
          return <line key={idx} x1={padX} x2={w - padX} y1={y} y2={y} stroke="var(--outline-variant)" />;
        })}
        <path d={path} fill="none" stroke="var(--primary)" strokeWidth="1.9" />
        {data.map((d, i) => {
          const cx = getX(i);
          const cy = getY(d.spend);
          const isLast = i === data.length - 1;
          return (
            <g key={d.month}>
              <circle
                cx={cx}
                cy={cy}
                r={hoverIdx === i ? 4.2 : 3}
                fill={isLast ? 'var(--emerald)' : 'var(--primary)'}
              />
              <text
                x={cx}
                y={h - 6}
                textAnchor="middle"
                fill="var(--outline)"
                fontSize="9.5"
                fontFamily="var(--font-mono)"
              >
                {d.month}
              </text>
              <rect
                x={cx - 22}
                y={padTop}
                width={44}
                height={h - padTop}
                fill="transparent"
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
              />
            </g>
          );
        })}
      </svg>
      {hoverIdx !== null && (
        <div
          className="chart-tooltip mono"
          style={{ left: `${Math.min(55, hoverIdx * 18)}%`, top: '2px' }}
        >
          {data[hoverIdx].month}: {formatMkd(data[hoverIdx].spend)} MKD
        </div>
      )}
    </div>
  );
}

export function CategoryBarsChart({ categories, activeDept, onSelectDept }) {
  const maxVal = Math.max(...categories.map((c) => c.amount), 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '6px' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          alignItems: 'end',
          gap: '12px',
          height: '86px',
          padding: '0 8px',
        }}
      >
        {categories.map((cat) => {
          const pct = Math.max(22, Math.round((cat.amount / maxVal) * 100));
          const isSelected = activeDept === cat.dept;
          return (
            <button
              key={cat.dept}
              onClick={() => onSelectDept(isSelected ? null : cat.dept)}
              title={`${cat.label}: ${formatMkd(cat.amount)} MKD (click to filter ledger)`}
              style={{
                border: 'none',
                background: 'transparent',
                padding: 0,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-end',
                alignItems: 'center',
                gap: '7px',
                cursor: 'pointer',
                opacity: activeDept && !isSelected ? 0.45 : 1,
                transition: 'opacity 120ms ease-out',
              }}
            >
              <div
                style={{
                  width: '100%',
                  maxWidth: '34px',
                  height: `${pct}%`,
                  borderRadius: '4px 4px 2px 2px',
                  background: cat.color,
                  outline: isSelected ? '2px solid var(--emerald)' : 'none',
                  outlineOffset: '2px',
                  transition: 'height 220ms ease-out',
                }}
              />
              <span className="mono" style={{ fontSize: '9.5px', color: 'var(--outline)' }}>
                {cat.dept}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
