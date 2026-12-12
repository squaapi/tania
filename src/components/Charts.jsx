import React, { useState } from 'react';
import { formatMkd } from '../data/config';

function formatShortDate(label) {
  const s = String(label || '').trim();
  const dmy = s.match(/^(\d{1,2})\.(\d{1,2})\.\d{4}$/);
  if (dmy) return `${dmy[1].padStart(2, '0')}.${dmy[2].padStart(2, '0')}`;
  const ymd = s.match(/^\d{4}-(\d{1,2})-(\d{1,2})$/);
  if (ymd) return `${ymd[2].padStart(2, '0')}.${ymd[1].padStart(2, '0')}`;
  return s.length > 7 ? s.slice(0, 7) : s;
}

function formatCompactMkd(val) {
  const n = Number(val) || 0;
  if (n >= 1_000_000) {
    const m = n / 1_000_000;
    return `${m >= 10 ? m.toFixed(1) : m.toFixed(2).replace(/0$/, '').replace(/\.$/, '')}M`;
  }
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(Math.round(n));
}

function niceCeil(maxRaw) {
  const v = Math.max(10, Number(maxRaw) || 0);
  const mag = Math.pow(10, Math.floor(Math.log10(v)));
  const norm = v / mag;
  let step;
  if (norm <= 1.2) step = 1.2;
  else if (norm <= 1.5) step = 1.5;
  else if (norm <= 2) step = 2;
  else if (norm <= 2.5) step = 2.5;
  else if (norm <= 3) step = 3;
  else if (norm <= 4) step = 4;
  else if (norm <= 5) step = 5;
  else if (norm <= 6) step = 6;
  else if (norm <= 8) step = 8;
  else step = 10;
  return step * mag;
}

function computeTickIndices(length, maxTicks = 5) {
  if (length <= 0) return new Set();
  if (length <= maxTicks) return new Set(Array.from({ length }, (_, i) => i));
  const indices = new Set([0, length - 1]);
  const innerSlots = maxTicks - 2;
  for (let s = 1; s <= innerSlots; s += 1) {
    const idx = Math.round((s * (length - 1)) / (innerSlots + 1));
    indices.add(idx);
  }
  const sorted = Array.from(indices).sort((a, b) => a - b);
  const minGap = Math.max(1, Math.floor((length - 1) / maxTicks));
  const filtered = [sorted[0]];
  for (let i = 1; i < sorted.length - 1; i += 1) {
    if (sorted[i] - filtered[filtered.length - 1] >= minGap && sorted[sorted.length - 1] - sorted[i] >= minGap) {
      filtered.push(sorted[i]);
    }
  }
  filtered.push(sorted[sorted.length - 1]);
  return new Set(filtered);
}

export function SpendTimelineChart({ data, mode = 'line', categories = [], compact = false }) {
  const [hoverIdx, setHoverIdx] = useState(null);

  if (!data || data.length === 0) {
    return (
      <div
        style={{
          height: compact ? '130px' : '180px',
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

  const w = 540;
  const h = compact ? 168 : 228;
  const padLeft = 52;
  const padRight = 18;
  const padInnerX = 14;
  const padTop = 18;
  const padBottom = 30;
  const plotLeft = padLeft + padInnerX;
  const plotRight = w - padRight - padInnerX;
  const plotW = Math.max(1, plotRight - plotLeft);
  const plotH = h - padTop - padBottom;

  const activeCategories = categories.filter((c) => c.amount > 0);
  const rawMax =
    mode === 'categories' && activeCategories.length > 0
      ? Math.max(
          ...data.flatMap((d) => activeCategories.map((c) => Number(d.byDept?.[c.dept] || 0))),
          1
        )
      : Math.max(...data.map((d) => Number(d.spend || 0)), 1);
  const maxVal = niceCeil(rawMax * 1.08);

  const getX = (i) =>
    data.length === 1 ? plotLeft + plotW / 2 : plotLeft + (i * plotW) / (data.length - 1);
  const getY = (val) => padTop + plotH - (Math.max(0, val) / maxVal) * plotH;

  const maxTicks = compact ? 4 : 5;
  const tickSet = computeTickIndices(data.length, maxTicks);

  const linePath = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(d.spend).toFixed(1)}`)
    .join(' ');
  const areaPath =
    data.length > 1
      ? `${linePath} L ${getX(data.length - 1).toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const barStep = plotW / Math.max(data.length, 1);
  const barWidth = Math.max(6, Math.min(24, barStep * 0.6));
  const hitWidth = Math.max(18, plotW / Math.max(data.length, 1));

  const yTicks = [0, 0.5, 1];
  const hovered = hoverIdx !== null ? data[hoverIdx] : null;
  const tooltipLeftPct =
    hoverIdx !== null
      ? Math.min(64, Math.max(6, ((getX(hoverIdx) - padLeft) / Math.max(w - padLeft - padRight, 1)) * 78))
      : 10;

  return (
    <div className="svg-chart-wrap" onMouseLeave={() => setHoverIdx(null)}>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
      >
        <defs>
          <linearGradient id="taniaSpendArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.14" />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines + clean rounded Y-axis labels */}
        {yTicks.map((ratio) => {
          const y = padTop + plotH - ratio * plotH;
          const val = ratio * maxVal;
          return (
            <g key={ratio}>
              <line
                x1={padLeft}
                x2={w - padRight}
                y1={y}
                y2={y}
                stroke="var(--outline-variant)"
                strokeDasharray={ratio === 0 ? undefined : '3 3'}
              />
              <text
                x={padLeft - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="var(--on-surface-variant)"
                fontSize={compact ? '10.5' : '11'}
                fontFamily="var(--font-mono)"
              >
                {formatCompactMkd(val)}
              </text>
            </g>
          );
        })}

        {/* Hover vertical crosshair */}
        {hoverIdx !== null && (
          <line
            x1={getX(hoverIdx)}
            x2={getX(hoverIdx)}
            y1={padTop}
            y2={padTop + plotH}
            stroke="var(--outline)"
            strokeOpacity="0.5"
            strokeDasharray="2 2"
          />
        )}

        {/* Mode 1: Total Line + Area */}
        {mode === 'line' && (
          <>
            {areaPath && <path d={areaPath} fill="url(#taniaSpendArea)" />}
            {data.length > 1 && (
              <path
                d={linePath}
                fill="none"
                stroke="var(--primary)"
                strokeWidth="2.1"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            {data.map((d, i) => {
              const cx = getX(i);
              const cy = getY(d.spend);
              const isLast = i === data.length - 1;
              const isHover = hoverIdx === i;
              return (
                <circle
                  key={`pt-${i}`}
                  cx={cx}
                  cy={cy}
                  r={isHover ? 5.2 : data.length > 14 ? 3 : 3.6}
                  fill={isLast ? 'var(--emerald)' : 'var(--primary)'}
                  stroke="var(--surface-lowest)"
                  strokeWidth={isHover ? 2 : 1.3}
                />
              );
            })}
          </>
        )}

        {/* Mode 2: Bars */}
        {mode === 'bars' &&
          data.map((d, i) => {
            const cx = getX(i);
            const y = getY(d.spend);
            const barH = Math.max(2, padTop + plotH - y);
            const isHover = hoverIdx === i;
            const isLast = i === data.length - 1;
            return (
              <rect
                key={`bar-${i}`}
                x={cx - barWidth / 2}
                y={y}
                width={barWidth}
                height={barH}
                rx="3"
                fill={isHover || isLast ? 'var(--emerald)' : 'var(--primary)'}
                fillOpacity={isHover ? 1 : 0.84}
              />
            );
          })}

        {/* Mode 3: Multi-Category Comparison (connects each category's actual non-zero points — no fake zero drops) */}
        {mode === 'categories' &&
          activeCategories.map((cat) => {
            const pts = data
              .map((d, i) => ({ i, v: Number(d.byDept?.[cat.dept] || 0) }))
              .filter((p) => p.v > 0);
            if (pts.length === 0) return null;
            const catPath = pts
              .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(p.i).toFixed(1)} ${getY(p.v).toFixed(1)}`)
              .join(' ');
            return (
              <g key={`series-${cat.dept}`}>
                {pts.length > 1 && (
                  <path
                    d={catPath}
                    fill="none"
                    stroke={cat.color}
                    strokeWidth="2.1"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    strokeOpacity="0.92"
                  />
                )}
                {pts.map((p) => (
                  <circle
                    key={`cpt-${cat.dept}-${p.i}`}
                    cx={getX(p.i)}
                    cy={getY(p.v)}
                    r={hoverIdx === p.i ? 4.8 : 3.4}
                    fill={cat.color}
                    stroke="var(--surface-lowest)"
                    strokeWidth="1.4"
                  />
                ))}
              </g>
            );
          })}

        {/* Zero-overlap X-axis date ticks */}
        {data.map((d, i) => {
          if (!tickSet.has(i)) return null;
          const cx = getX(i);
          const anchor = i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle';
          return (
            <text
              key={`tick-${i}`}
              x={cx}
              y={h - 7}
              textAnchor={anchor}
              fill="var(--on-surface-variant)"
              fontSize={compact ? '10.5' : '11'}
              fontFamily="var(--font-mono)"
            >
              {formatShortDate(d.label)}
            </text>
          );
        })}

        {/* Interactive hit zones (hover + tap) */}
        {data.map((d, i) => (
          <rect
            key={`hit-${i}`}
            x={getX(i) - hitWidth / 2}
            y={padTop}
            width={hitWidth}
            height={plotH + padBottom}
            fill="transparent"
            style={{ cursor: 'crosshair' }}
            onMouseEnter={() => setHoverIdx(i)}
            onClick={() => setHoverIdx((curr) => (curr === i ? null : i))}
          />
        ))}
      </svg>

      {mode === 'categories' && activeCategories.length > 0 && (
        <div className="chart-legend-wrap">
          {activeCategories.map((cat) => (
            <span key={cat.dept} className="legend-item">
              <span className="legend-dot" style={{ background: cat.color }} />
              <span>{cat.label}</span>
            </span>
          ))}
        </div>
      )}

      {hovered && (
        <div
          className="chart-tooltip mono"
          style={{
            left: `${tooltipLeftPct}%`,
            top: '6px',
          }}
        >
          <div style={{ opacity: 0.8 }}>{hovered.label}</div>
          <div style={{ fontWeight: 600 }}>{formatMkd(hovered.spend)} МКД</div>
          {hovered.count > 0 && (
            <div style={{ fontSize: '10px', opacity: 0.78 }}>
              {hovered.count === 1 ? '1 фактура' : `${hovered.count} фактури`}
            </div>
          )}
          {mode === 'categories' && hovered.byDept && (
            <div
              style={{
                marginTop: '4px',
                paddingTop: '4px',
                borderTop: '1px solid rgba(255,255,255,0.18)',
                display: 'flex',
                flexDirection: 'column',
                gap: '2px',
              }}
            >
              {activeCategories
                .filter((c) => (hovered.byDept[c.dept] || 0) > 0)
                .map((c) => (
                  <div
                    key={c.dept}
                    style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '10px' }}
                  >
                    <span>{c.short}</span>
                    <span>{formatMkd(hovered.byDept[c.dept])}</span>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function CategoryMiniChart({ data = [], color = 'var(--primary)', chartType = 'sparkline' }) {
  const [hoverIdx, setHoverIdx] = useState(null);

  if (!data || data.length === 0) {
    return <div className="cat-mini-empty mono">—</div>;
  }

  const w = 124;
  const h = 34;
  const padX = 6;
  const padY = 5;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2;
  const maxVal = Math.max(...data.map((d) => Number(d.spend || 0)), 1) * 1.15;

  const getX = (i) => (data.length === 1 ? w / 2 : padX + (i * plotW) / (data.length - 1));
  const getY = (val) => padY + plotH - (Math.max(0, val) / maxVal) * plotH;

  const path = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(d.spend).toFixed(1)}`)
    .join(' ');
  const area =
    data.length > 1
      ? `${path} L ${getX(data.length - 1).toFixed(1)} ${(padY + plotH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padY + plotH).toFixed(1)} Z`
      : '';

  const barW = Math.max(5, Math.min(14, (plotW / Math.max(data.length, 1)) * 0.62));
  const hovered = hoverIdx !== null ? data[hoverIdx] : null;

  return (
    <div className="cat-mini-chart-wrap" onMouseLeave={() => setHoverIdx(null)}>
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: '34px', display: 'block' }}>
        {chartType === 'bars' ? (
          data.map((d, i) => {
            const cx = getX(i);
            const y = getY(d.spend);
            const bh = Math.max(3, padY + plotH - y);
            return (
              <rect
                key={i}
                x={cx - barW / 2}
                y={y}
                width={barW}
                height={bh}
                rx="2"
                fill={color}
                fillOpacity={hoverIdx === i ? 1 : 0.82}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHoverIdx(i)}
                onClick={(e) => {
                  e.stopPropagation();
                  setHoverIdx((c) => (c === i ? null : i));
                }}
              />
            );
          })
        ) : (
          <>
            {area && <path d={area} fill={color} fillOpacity="0.16" />}
            {data.length > 1 && (
              <path
                d={path}
                fill="none"
                stroke={color}
                strokeWidth="1.9"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            {data.map((d, i) => (
              <g key={i}>
                <circle
                  cx={getX(i)}
                  cy={getY(d.spend)}
                  r={hoverIdx === i ? 3.6 : 2.4}
                  fill={color}
                  stroke="var(--surface-lowest)"
                  strokeWidth="1"
                />
                <rect
                  x={getX(i) - 10}
                  y={0}
                  width={20}
                  height={h}
                  fill="transparent"
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHoverIdx(i)}
                  onClick={(e) => {
                    e.stopPropagation();
                    setHoverIdx((c) => (c === i ? null : i));
                  }}
                />
              </g>
            ))}
          </>
        )}
      </svg>

      {hovered && (
        <div className="cat-mini-tooltip mono">
          {formatShortDate(hovered.label)} · {formatMkd(hovered.spend)} МКД
        </div>
      )}
    </div>
  );
}

export function CategoryDonutChart({ categories, totalPayables, activeDept, onSelectDept }) {
  const active = categories.filter((c) => c.amount > 0);
  const total = Math.max(1, active.reduce((acc, c) => acc + c.amount, 0));
  const selectedObj = categories.find((c) => c.dept === activeDept) || null;
  const centerVal = selectedObj ? selectedObj.amount : totalPayables;
  const centerLabel = selectedObj ? selectedObj.short : 'Вкупно';

  const size = 148;
  const strokeW = 18;
  const radius = (size - strokeW) / 2;
  const circumference = 2 * Math.PI * radius;

  let offsetAcc = 0;

  return (
    <div className="donut-layout">
      <div className="donut-ring-wrap">
        <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--surface-low)"
            strokeWidth={strokeW}
          />
          {active.map((cat) => {
            const frac = cat.amount / total;
            const dash = Math.max(2, frac * circumference - 2);
            const dashOffset = -offsetAcc * circumference;
            offsetAcc += frac;
            const isDim = activeDept && activeDept !== cat.dept;
            return (
              <circle
                key={cat.dept}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={cat.color}
                strokeWidth={activeDept === cat.dept ? strokeW + 3 : strokeW}
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={dashOffset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
                style={{
                  cursor: 'pointer',
                  opacity: isDim ? 0.35 : 1,
                  transition: 'opacity 150ms ease, stroke-width 150ms ease',
                }}
                onClick={() => onSelectDept?.(activeDept === cat.dept ? null : cat.dept)}
              />
            );
          })}
        </svg>
        <div className="donut-center">
          <div className="donut-center-label">{centerLabel}</div>
          <div className="donut-center-val tabular">{formatCompactMkd(centerVal)}</div>
          <div className="donut-center-unit mono">МКД</div>
        </div>
      </div>

      <div className="donut-legend">
        {categories.map((cat) => {
          const pct = totalPayables > 0 ? Math.round((cat.amount / totalPayables) * 100) : 0;
          const isSelected = activeDept === cat.dept;
          return (
            <button
              key={cat.dept}
              className={`donut-legend-row ${isSelected ? 'active' : ''}`}
              onClick={() => onSelectDept?.(isSelected ? null : cat.dept)}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
                <span className="legend-dot" style={{ background: cat.color }} />
                <span style={{ fontWeight: isSelected ? 600 : 500, fontSize: '11.5px', lineHeight: '15px' }}>
                  {cat.label}
                </span>
              </span>
              <span className="tabular" style={{ fontSize: '11px', color: 'var(--on-surface-variant)', flexShrink: 0, fontWeight: 500 }}>
                {pct}% · {formatMkd(cat.amount)}
              </span>
            </button>
          );
        })}
      </div>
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
          height: '98px',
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
                gap: '5px',
                cursor: 'pointer',
                opacity: activeDept && !isSelected ? 0.42 : 1,
                transition: 'opacity 120ms ease-out',
              }}
            >
              <span className="mono" style={{ fontSize: '9.5px', color: 'var(--on-surface-variant)' }}>
                {cat.amount > 0 ? formatCompactMkd(cat.amount) : ''}
              </span>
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
              <span className="mono" style={{ fontSize: '10px', color: 'var(--on-surface-variant)' }}>
                {cat.short}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
