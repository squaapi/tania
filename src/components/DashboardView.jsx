import React, { useState } from 'react';
import { ShieldCheck, Download, ArrowUpRight, Upload } from 'lucide-react';
import { formatMkd, formatMkDate, pluralMk } from '../data/config';
import { SpendTimelineChart, CategoryMiniChart, CategoryDonutChart } from './Charts';

export default function DashboardView({
  activeOrg,
  activeMember,
  invoices,
  metrics,
  backendLive,
  onOpenPiiAudit,
  onExportReport,
  onGoToAudit,
}) {
  const openFlags = invoices.filter((inv) => inv.status !== 'Потврдено');
  const totalPayables = metrics?.totalPayables ?? 0;
  const totalNet = metrics?.totalNet ?? 0;
  const reconciledVat = metrics?.reconciledVat ?? 0;
  const pendingAudit = metrics?.pendingAudit ?? 0;
  const totalInvoicesCount = metrics?.totalInvoicesCount ?? invoices.length;
  const totalDocumentsCount = metrics?.totalDocumentsCount ?? 0;
  const deptStats = [...(metrics?.departmentStats ?? [])].sort((a, b) => (b.total || 0) - (a.total || 0));
  const timeline = metrics?.timeline ?? [];
  const categoryTimelines = metrics?.categoryTimelines ?? {};
  const categoryCounts = metrics?.categoryCounts ?? {};

  const [trendMode, setTrendMode] = useState('line'); // 'line' | 'bars' | 'categories'
  const [catChartView, setCatChartView] = useState('sparkline'); // 'sparkline' | 'bars' | 'donut'
  const [selectedCat, setSelectedCat] = useState(null);

  const cats = metrics?.categories ?? { CLOUD: 0, LOGIS: 0, LEGAL: 0, UTIL: 0, OTHER: 0 };
  const totalCat = Math.max(1, cats.CLOUD + cats.LOGIS + cats.LEGAL + cats.UTIL + cats.OTHER);

  const categories = [
    {
      dept: 'CLOUD',
      short: 'ИТ',
      label: 'ИТ и Облак',
      amount: cats.CLOUD || 0,
      count: categoryCounts.CLOUD || 0,
      pct: ((cats.CLOUD || 0) / totalCat) * 100,
      color: 'var(--cat-cloud)',
      series: categoryTimelines.CLOUD || [],
    },
    {
      dept: 'LOGIS',
      short: 'ЛОГ',
      label: 'Логистика и Возен парк',
      amount: cats.LOGIS || 0,
      count: categoryCounts.LOGIS || 0,
      pct: ((cats.LOGIS || 0) / totalCat) * 100,
      color: 'var(--cat-logis)',
      series: categoryTimelines.LOGIS || [],
    },
    {
      dept: 'LEGAL',
      short: 'ПРАВ',
      label: 'Правни и Советодавни',
      amount: cats.LEGAL || 0,
      count: categoryCounts.LEGAL || 0,
      pct: ((cats.LEGAL || 0) / totalCat) * 100,
      color: 'var(--cat-legal)',
      series: categoryTimelines.LEGAL || [],
    },
    {
      dept: 'UTIL',
      short: 'ЕНЕР',
      label: 'Енергија и Режии',
      amount: cats.UTIL || 0,
      count: categoryCounts.UTIL || 0,
      pct: ((cats.UTIL || 0) / totalCat) * 100,
      color: 'var(--cat-util)',
      series: categoryTimelines.UTIL || [],
    },
    {
      dept: 'OTHER',
      short: 'ОСТ',
      label: 'Останато',
      amount: cats.OTHER || 0,
      count: categoryCounts.OTHER || 0,
      pct: ((cats.OTHER || 0) / totalCat) * 100,
      color: 'var(--cat-other)',
      series: categoryTimelines.OTHER || [],
    },
  ].sort((a, b) => b.amount - a.amount);

  const handleSelectCat = (dept) => {
    setSelectedCat(dept);
    if (dept && trendMode === 'categories') {
      setTrendMode('line');
    }
  };

  const selectedCatObj = categories.find((c) => c.dept === selectedCat) || null;
  const activeTimeline = selectedCatObj ? selectedCatObj.series : timeline;
  const effectiveTrendMode = selectedCatObj && trendMode === 'categories' ? 'line' : trendMode;
  const isEmpty = totalDocumentsCount === 0 && totalInvoicesCount === 0;

  const firstName = activeMember.name.split(' ')[0];
  const todayLabel = formatMkDate(new Date());

  return (
    <div className="main-area">
      <header className="topbar desktop-only-topbar">
        <div className="topbar-left">
          <span className="topbar-title">Преглед на организацијата</span>
          <span className="pill-mono hide-compact-desktop">{activeOrg.name} · МКД</span>
          {backendLive && (
            <span className="pill pill-emerald mono hide-compact-desktop" style={{ fontSize: '10px' }}>
              SQLite зачувано
            </span>
          )}
        </div>
        <div className="topbar-right">
          <button className="shield-pill" onClick={onOpenPiiAudit}>
            <ShieldCheck size={14} />
            <span>PII Заштита активна</span>
          </button>
          <button className="btn" onClick={onExportReport} disabled={isEmpty}>
            <Download size={13} />
            <span>Преземи извештај</span>
          </button>
        </div>
      </header>

      <div className="view-scroll">
        <div className="welcome-row">
          <div>
            <div
              className="mobile-only mono"
              style={{
                fontSize: '10.5px',
                color: 'var(--outline)',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                marginBottom: '4px',
              }}
            >
              Преглед на организацијата · МКД
            </div>
            <h1 className="welcome-title">Добредојде, {firstName}</h1>
            <p className="welcome-sub">
              {isEmpty ? (
                <>
                  Работниот простор е чист и подготвен. Прикачете скенирана фактура, PDF или CSV во Ревизија за
                  автоматски OCR, PII маскирање и пресметка на метрики.
                </>
              ) : (
                <>
                  Евидентирани се <strong className="tabular">{pluralMk(totalDocumentsCount, 'документ', 'документи')}</strong> и{' '}
                  <strong className="tabular">{pluralMk(totalInvoicesCount, 'фактура', 'фактури')}</strong>, со{' '}
                  {openFlags.length > 0 ? (
                    <strong
                      style={{
                        cursor: 'pointer',
                        textDecoration: 'underline',
                        textUnderlineOffset: '2px',
                        color: 'var(--amber)',
                      }}
                      onClick={onGoToAudit}
                    >
                      {pluralMk(openFlags.length, 'AI ознака', 'AI ознаки')} за ДДВ проверка
                    </strong>
                  ) : (
                    <strong style={{ color: 'var(--emerald)' }}>0 отворени ознаки за проверка</strong>
                  )}
                  .
                </>
              )}
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
            {isEmpty && (
              <button className="btn btn-sm btn-primary" onClick={onGoToAudit}>
                <Upload size={12} />
                <span>Прикачи прва фактура</span>
              </button>
            )}
            <div className="mono" style={{ fontSize: '11px', color: 'var(--outline)', whiteSpace: 'nowrap' }}>
              {todayLabel}
            </div>
          </div>
        </div>

        {/* 4 Реални KPI картички */}
        <div className="kpi-grid-4">
          <div className="card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Вкупни обврски</span>
              <span className="pill pill-neutral tabular kpi-badge">
                {pluralMk(totalInvoicesCount, 'фактура', 'фактури')}
              </span>
            </div>
            <div className="kpi-value-row">
              <span className="kpi-value tabular">{formatMkd(totalPayables)}</span>
              <span className="kpi-unit">МКД</span>
            </div>
          </div>

          <div className="card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Вкупна основица</span>
              <span className="pill pill-neutral kpi-badge">Нето</span>
            </div>
            <div className="kpi-value-row">
              <span className="kpi-value tabular">{formatMkd(totalNet)}</span>
              <span className="kpi-unit">МКД</span>
            </div>
          </div>

          <div className="card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Пресметан ДДВ</span>
              <span className="pill pill-emerald kpi-badge">SQLite</span>
            </div>
            <div className="kpi-value-row">
              <span className="kpi-value tabular">{formatMkd(reconciledVat)}</span>
              <span className="kpi-unit">МКД</span>
            </div>
          </div>

          <div className="card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">За проверка</span>
              {openFlags.length > 0 ? (
                <span className="pill pill-amber tabular kpi-badge">
                  {pluralMk(openFlags.length, 'ознака', 'ознаки')}
                </span>
              ) : (
                <span className="pill pill-emerald tabular kpi-badge">0 ознаки</span>
              )}
            </div>
            <div className="kpi-value-row">
              <span className="kpi-value tabular">{formatMkd(pendingAudit)}</span>
              <span className="kpi-unit">МКД</span>
            </div>
          </div>
        </div>

        {/* Графикони */}
        <div className="dash-mid-grid">
          <div className="card card-padded dash-chart-card">
            <div className="card-header chart-card-header">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <h2 className="card-title">
                    {selectedCatObj ? `Движење · ${selectedCatObj.label}` : 'Движење на трошоци (МКД)'}
                  </h2>
                  {selectedCatObj && (
                    <button
                      className="pill pill-amber"
                      style={{ cursor: 'pointer', fontSize: '10.5px' }}
                      onClick={() => handleSelectCat(null)}
                    >
                      Сите категории ×
                    </button>
                  )}
                </div>
                <div className="card-sub">
                  {selectedCatObj
                    ? `${pluralMk(selectedCatObj.count, 'фактура', 'фактури')} · вкупно ${formatMkd(selectedCatObj.amount)} МКД`
                    : 'Реални податоци од прикачените фактури и CSV'}
                </div>
              </div>
              {!isEmpty && (
                <div className="chart-mode-tabs" role="tablist" aria-label="Тип на графикон">
                  <button
                    className={`chart-mode-btn ${effectiveTrendMode === 'line' ? 'active' : ''}`}
                    onClick={() => setTrendMode('line')}
                  >
                    Линија
                  </button>
                  <button
                    className={`chart-mode-btn ${effectiveTrendMode === 'bars' ? 'active' : ''}`}
                    onClick={() => setTrendMode('bars')}
                  >
                    Столбови
                  </button>
                  {!selectedCatObj && (
                    <button
                      className={`chart-mode-btn ${effectiveTrendMode === 'categories' ? 'active' : ''}`}
                      onClick={() => setTrendMode('categories')}
                    >
                      Споредба
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="dash-chart-body">
              <SpendTimelineChart
                data={activeTimeline}
                mode={effectiveTrendMode}
                categories={categories}
              />
            </div>
          </div>

          <div className="card card-padded dash-chart-card">
            <div className="card-header chart-card-header">
              <div>
                <h2 className="card-title">Распределба по категорија</h2>
                <div className="card-sub">
                  Вкупно <strong className="tabular">{formatMkd(totalPayables)} МКД</strong>
                  {!isEmpty && ' · кликни за детален график'}
                </div>
              </div>
              {!isEmpty && (
                <div className="chart-mode-tabs" role="tablist" aria-label="Приказ по категорија">
                  <button
                    className={`chart-mode-btn ${catChartView === 'sparkline' ? 'active' : ''}`}
                    onClick={() => setCatChartView('sparkline')}
                  >
                    Линии
                  </button>
                  <button
                    className={`chart-mode-btn ${catChartView === 'bars' ? 'active' : ''}`}
                    onClick={() => setCatChartView('bars')}
                  >
                    Столбови
                  </button>
                  <button
                    className={`chart-mode-btn ${catChartView === 'donut' ? 'active' : ''}`}
                    onClick={() => setCatChartView('donut')}
                  >
                    Кружен
                  </button>
                </div>
              )}
            </div>

            {isEmpty ? (
              <div
                style={{
                  flex: 1,
                  minHeight: '180px',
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
                Откако ќе прикачите фактури, секоја категорија ќе прикаже свој графикон и удел во МКД.
              </div>
            ) : catChartView === 'donut' ? (
              <CategoryDonutChart
                categories={categories}
                totalPayables={totalPayables}
                activeDept={selectedCat}
                onSelectDept={handleSelectCat}
              />
            ) : (
              <div className="category-list">
                {categories.map((cat) => {
                  const isSel = selectedCat === cat.dept;
                  const sharePct = totalPayables > 0 ? Math.round((cat.amount / totalPayables) * 100) : 0;
                  return (
                    <div
                      key={cat.dept}
                      className={`category-row-card ${isSel ? 'selected' : ''}`}
                      onClick={() => handleSelectCat(isSel ? null : cat.dept)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectCat(isSel ? null : cat.dept);
                        }
                      }}
                    >
                      <div className="category-row-main">
                        <div className="category-meta">
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                            <span className="legend-dot" style={{ background: cat.color }} />
                            <span
                              style={{
                                fontWeight: 500,
                                color: 'var(--on-surface)',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {cat.label}
                            </span>
                          </span>
                          <span
                            className="tabular"
                            style={{
                              color: 'var(--on-surface)',
                              fontWeight: 600,
                              fontSize: '12px',
                              whiteSpace: 'nowrap',
                              flexShrink: 0,
                            }}
                          >
                            {formatMkd(cat.amount)} МКД
                          </span>
                        </div>
                        <div className="category-sub-meta">
                          <div className="progress-track" style={{ flex: 1 }}>
                            <div
                              className="progress-fill"
                              style={{
                                width: `${cat.amount > 0 ? Math.min(100, cat.pct) : 0}%`,
                                background: cat.color,
                              }}
                            />
                          </div>
                          <span className="tabular" style={{ fontSize: '10.5px', color: 'var(--outline)', whiteSpace: 'nowrap' }}>
                            {sharePct}% · {cat.count} фак.
                          </span>
                        </div>
                      </div>
                      <CategoryMiniChart data={cat.series} color={cat.color} chartType={catChartView} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Долен ред */}
        <div className="dash-bottom-grid">
          <div className="card" style={{ overflow: 'hidden' }}>
            <div
              className="card-header"
              style={{ padding: '16px 18px 12px', marginBottom: 0, borderBottom: '1px solid var(--outline-variant)' }}
            >
              <h2 className="card-title">Преглед по категорија</h2>
              <span className="tabular" style={{ fontSize: '11.5px', color: 'var(--outline)' }}>
                {pluralMk(deptStats.length, 'активна категорија', 'активни категории')}
              </span>
            </div>

            {deptStats.length === 0 ? (
              <div style={{ padding: '32px 20px', textAlign: 'center', color: 'var(--outline)', fontSize: '12.5px' }}>
                Сè уште нема евидентирани фактури. Прикачете скенирана фактура или CSV во Ревизија.
              </div>
            ) : (
              <>
                <table className="swiss-table desktop-table">
                  <thead>
                    <tr>
                      <th>Категорија</th>
                      <th className="right">Фактури</th>
                      <th className="right">Основица (МКД)</th>
                      <th className="right">Вкупно (МКД)</th>
                      <th className="right">Статус</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deptStats.map((d) => (
                      <tr key={d.dept} className="clickable" onClick={onGoToAudit}>
                        <td style={{ fontWeight: 500 }}>{d.name}</td>
                        <td className="right tabular">{d.count}</td>
                        <td className="right tabular" style={{ color: 'var(--on-surface-variant)' }}>
                          {formatMkd(d.net)}
                        </td>
                        <td className="right tabular" style={{ fontWeight: 600 }}>
                          {formatMkd(d.total)}
                        </td>
                        <td className="right">
                          {d.flagged ? (
                            <span className="pill pill-amber">ДДВ проверка</span>
                          ) : (
                            <span className="pill pill-emerald">Потврдено</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="mobile-card-list">
                  {deptStats.map((d) => (
                    <button key={d.dept} className="mobile-list-row" onClick={onGoToAudit}>
                      <div className="mobile-list-row-top">
                        <span className="display" style={{ fontSize: '13px', fontWeight: 600 }}>
                          {d.name}
                        </span>
                        {d.flagged ? (
                          <span className="pill pill-amber">ДДВ проверка</span>
                        ) : (
                          <span className="pill pill-emerald">Потврдено</span>
                        )}
                      </div>
                      <div className="mobile-metrics-3">
                        <div className="mobile-metric-cell">
                          <span className="mobile-metric-label">Фактури</span>
                          <span className="mobile-metric-val tabular">{d.count}</span>
                        </div>
                        <div className="mobile-metric-cell">
                          <span className="mobile-metric-label">Основица</span>
                          <span className="mobile-metric-val tabular" style={{ color: 'var(--on-surface-variant)' }}>
                            {formatMkd(d.net)}
                          </span>
                        </div>
                        <div className="mobile-metric-cell" style={{ textAlign: 'right' }}>
                          <span className="mobile-metric-label">Вкупно (МКД)</span>
                          <span className="mobile-metric-val tabular">{formatMkd(d.total)}</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="card card-padded" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 className="card-title">ДДВ и Ревизиски преглед</h2>
              <span className="tabular" style={{ fontSize: '11.5px', color: 'var(--outline)' }}>
                {pluralMk(totalDocumentsCount, 'документ', 'документи')}
              </span>
            </div>

            <div
              style={{
                padding: '13px 15px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--surface-low)',
                border: '1px solid var(--outline-variant)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span style={{ fontSize: '12.5px', color: 'var(--on-surface-variant)' }}>Пресметан ДДВ</span>
              <span className="display tabular" style={{ fontSize: '16px', fontWeight: 600 }}>
                {formatMkd(reconciledVat)} МКД
              </span>
            </div>

            {openFlags.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {openFlags.slice(0, 2).map((flag) => {
                  const isRateDiff = Number(flag.vatRate) !== Number(flag.expectedVatRate);
                  return (
                    <div
                      key={flag.id}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--outline-variant)',
                        background: 'var(--surface-lowest)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '5px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <span className="display" style={{ fontSize: '12.5px', fontWeight: 600 }}>
                          {flag.id} · {isRateDiff ? 'ДДВ стапка' : 'Математичка проверка'}
                        </span>
                        {flag.variance > 0 && (
                          <span className="pill pill-amber tabular" style={{ fontSize: '10.5px' }}>
                            -{formatMkd(flag.variance)} МКД
                          </span>
                        )}
                      </div>
                      <p style={{ margin: 0, fontSize: '12px', color: 'var(--on-surface-variant)', lineHeight: '17px' }}>
                        {isRateDiff
                          ? `${flag.vendor} — AI ознака (${flag.vatRate}% → ${flag.expectedVatRate}%). Потврдете со сметководител.`
                          : `${flag.vendor} — ${flag.reviewNote}`}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                style={{
                  padding: '14px 15px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px dashed var(--outline-variant)',
                  background: 'var(--surface-low)',
                  color: 'var(--on-surface-variant)',
                  fontSize: '12px',
                  lineHeight: '18px',
                }}
              >
                {totalInvoicesCount === 0
                  ? 'Нема отворени ДДВ ознаки. Прикачете фактура или CSV во Ревизија за да започнете.'
                  : `Сите ${pluralMk(totalInvoicesCount, 'евидентирана фактура е потврдена', 'евидентирани фактури се потврдени')} во SQLite.`}
              </div>
            )}

            <div
              style={{
                marginTop: 'auto',
                paddingTop: '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
              }}
            >
              <span style={{ fontSize: '11.5px', color: 'var(--outline)' }}>
                {openFlags.length > 0
                  ? `${pluralMk(openFlags.length, 'отворена ознака', 'отворени ознаки')}`
                  : 'Нема отворени ознаки'}
              </span>
              <button className="btn btn-sm btn-primary" onClick={onGoToAudit}>
                {totalInvoicesCount === 0 ? <Upload size={12} /> : <ArrowUpRight size={13} />}
                <span>{totalInvoicesCount === 0 ? 'Прикачи во Ревизија' : 'Отвори во Ревизија'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
