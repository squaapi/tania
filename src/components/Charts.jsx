import React, { useState } from 'react';
import { formatMkd } from '../data/config';

export function SpendTimelineChart({ data }) {
  const [hoverIdx, setHoverIdx] = useState(null);

  if (!data || data.length === 0) {
    return (
      <div
        style={{
          height: '140px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '12px',
          color: 'var(--outline)',
          border: '1px dashed var(--outline-variant)',
          borderRadius: 'var(--radius-md)',
          textAlign: 'center',
          padding: '16px',
        }}
      >
        Прикачете фактури или CSV датотека во Ревизија за да се прикаже временскиот тренд во МКД.
      </div>
    );
  }

  const w = 520;
  const h = 156;
  const padX = 32;
  const padTop = 18;
  const padBottom = 28;
  const maxVal = Math.max(...data.map((d) => d.spend), 1) * 1.15;

  const getX = (i) => (data.length === 1 ? w / 2 : padX + (i * (w - padX * 2)) / (data.length - 1));
  const getY = (val) => h - padBottom - (val / maxVal) * (h - padTop - padBottom);
  const path = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(d.spend)}`).join(' ');

  return (
    <div className="svg-chart-wrap">
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {[0.25, 0.55, 0.85].map((r, idx) => {
          const y = h - padBottom - r * (h - padTop - padBottom);
          return <line key={idx} x1={padX} x2={w - padX} y1={y} y2={y} stroke="var(--outline-variant)" />;
        })}
        {data.length > 1 && <path d={path} fill="none" stroke="var(--primary)" strokeWidth="2.1" />}
        {data.map((d, i) => {
          const cx = getX(i);
          const cy = getY(d.spend);
          const isLast = i === data.length - 1;
          return (
            <g key={`${d.label}-${i}`}>
              <circle
                cx={cx}
                cy={cy}
                r={hoverIdx === i ? 4.5 : 3.5}
                fill={isLast ? 'var(--emerald)' : 'var(--primary)'}
              />
              <text
                x={cx}
                y={h - 7}
                textAnchor="middle"
                fill="var(--outline)"
                fontSize="10"
                fontFamily="var(--font-mono)"
              >
                {d.label.slice(0, 10)}
              </text>
              <rect
                x={cx - 28}
                y={padTop}
                width={56}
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
            left: `${Math.min(70, Math.max(8, (hoverIdx / Math.max(1, data.length - 1)) * 75))}%`,
            top: '6px',
          }}
        >
          <div>{data[hoverIdx].label}</div>
          <div style={{ fontWeight: 600 }}>{formatMkd(data[hoverIdx].spend)} МКД</div>
        </div>
      )}
    </div>
  );
}

export function CategoryBarsChart({ categories, activeDept, onSelectDept }) {
  const maxVal = Math.max(...categories.map((c) => c.amount), 0);

  if (maxVal <= 0) {
    return (
      <div
        style={{
          height: '92px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '11.5px',
          color: 'var(--outline)',
          border: '1px dashed var(--outline-variant)',
          borderRadius: 'var(--radius-md)',
          textAlign: 'center',
          padding: '10px',
        }}
      >
        Нема евидентирани трошоци по категорија.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '6px' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${categories.length}, 1fr)`,
          alignItems: 'end',
          gap: '10px',
          height: '92px',
          padding: '0 6px',
        }}
      >
        {categories.map((cat) => {
          const pct = cat.amount > 0 ? Math.max(18, Math.round((cat.amount / maxVal) * 100)) : 4;
          const isSelected = activeDept === cat.dept;
          return (
            <button
              key={cat.dept}
              onClick={() => onSelectDept(isSelected ? null : cat.dept)}
              title={`${cat.label}: ${formatMkd(cat.amount)} МКД (кликни за филтер)`}
              style={{
                border: 'none',
                background: 'transparent',
                padding: 0,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-end',
                alignItems: 'center',
                gap: '6px',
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
                  background: cat.amount > 0 ? cat.color : 'var(--surface-high)',
                  outline: isSelected ? '2px solid var(--emerald)' : 'none',
                  outlineOffset: '2px',
                  transition: 'height 220ms ease-out',
                }}
              />
              <span className="mono" style={{ fontSize: '9.5px', color: 'var(--outline)' }}>
                {cat.short}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
