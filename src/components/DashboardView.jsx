import React from 'react';
import { ShieldCheck, Download, ArrowUpRight, Upload } from 'lucide-react';
import { formatMkd } from '../data/config';
import { SpendTimelineChart } from './Charts';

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
  const deptStats = metrics?.departmentStats ?? [];
  const timeline = metrics?.timeline ?? [];

  const cats = metrics?.categories ?? { CLOUD: 0, LOGIS: 0, LEGAL: 0, UTIL: 0, OTHER: 0 };
  const totalCat = Math.max(1, cats.CLOUD + cats.LOGIS + cats.LEGAL + cats.UTIL + cats.OTHER);

  const categories = [
    { label: 'ИТ и Облак', amount: cats.CLOUD || 0, pct: ((cats.CLOUD || 0) / totalCat) * 100, color: 'var(--primary)' },
    { label: 'Логистика и Возен парк', amount: cats.LOGIS || 0, pct: ((cats.LOGIS || 0) / totalCat) * 100, color: 'var(--secondary)' },
    { label: 'Правни и Советодавни', amount: cats.LEGAL || 0, pct: ((cats.LEGAL || 0) / totalCat) * 100, color: 'var(--outline)' },
    { label: 'Енергија и Режии', amount: cats.UTIL || 0, pct: ((cats.UTIL || 0) / totalCat) * 100, color: 'var(--amber)' },
    { label: 'Останато', amount: cats.OTHER || 0, pct: ((cats.OTHER || 0) / totalCat) * 100, color: 'var(--emerald)' },
  ];

  const firstName = activeMember.name.split(' ')[0];
  const todayLabel = new Intl.DateTimeFormat('mk-MK', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  return (
    <div className="main-area">
      <header className="topbar desktop-only-topbar">
        <div className="topbar-left">
          <span className="topbar-title">Преглед на организацијата</span>
          <span className="pill-mono">{activeOrg.name} · МКД</span>
          {backendLive && (
            <span className="pill pill-emerald mono" style={{ fontSize: '10px' }}>
              SQLite зачувано
            </span>
          )}
        </div>
        <div className="topbar-right">
          <button className="shield-pill" onClick={onOpenPiiAudit}>
            <ShieldCheck size={14} />
            <span>PII Заштита активна</span>
          </button>
          <button className="btn" onClick={onExportReport}>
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
              {totalDocumentsCount === 0 && totalInvoicesCount === 0 ? (
                <>
                  Работниот простор е чист и подготвен. Прикачете скенирана фактура, PDF или CSV во{' '}
                  <strong
                    style={{ cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: '2px' }}
                    onClick={onGoToAudit}
                  >
                    Ревизија
                  </strong>{' '}
                  за автоматски OCR, PII маскирање и пресметка на метрики.
                </>
              ) : (
                <>
                  Евидентирани се <strong className="tabular">{totalDocumentsCount}</strong> документи и{' '}
                  <strong className="tabular">{totalInvoicesCount}</strong> фактури, со{' '}
                  {openFlags.length > 0 ? (
                    <strong
                      style={{ cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: '2px', color: 'var(--amber)' }}
                      onClick={onGoToAudit}
                    >
                      {openFlags.length} AI ознаки за ДДВ проверка
                    </strong>
                  ) : (
                    <strong style={{ color: 'var(--emerald)' }}>0 отворени ознаки за проверка</strong>
                  )}
                  .
                </>
              )}
            </p>
          </div>
          <div className="mono" style={{ fontSize: '11px', color: 'var(--outline)', whiteSpace: 'nowrap' }}>
            {todayLabel}
          </div>
        </div>

        {/* 4 Реални KPI картички (0 демо бројки) */}
        <div className="kpi-grid-4">
          <div className="card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Вкупни обврски</span>
              <span className="pill pill-neutral mono">{totalInvoicesCount} фактури</span>
            </div>
            <div className="kpi-value-row">
              <span className="kpi-value tabular">{formatMkd(totalPayables)}</span>
              <span className="kpi-unit">МКД</span>
            </div>
          </div>

          <div className="card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Вкупна основица</span>
              <span className="pill pill-neutral mono">Нето</span>
            </div>
            <div className="kpi-value-row">
              <span className="kpi-value tabular">{formatMkd(totalNet)}</span>
              <span className="kpi-unit">МКД</span>
            </div>
          </div>

          <div className="card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Пресметан ДДВ</span>
              <span className="pill pill-emerald mono">SQLite</span>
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
                <span className="pill pill-amber mono">{openFlags.length} ознаки</span>
              ) : (
                <span className="pill pill-emerald mono">0 ознаки</span>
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
          <div className="card card-padded">
            <div className="card-header">
              <div>
                <h2 className="card-title">Движење на трошоци (МКД)</h2>
                <div className="card-sub">Реални податоци од прикачените фактури и CSV</div>
              </div>
              <span className="pill-mono">МКД</span>
            </div>
            <SpendTimelineChart data={timeline} />
          </div>

          <div className="card card-padded">
            <div className="card-header">
              <div>
                <h2 className="card-title">Распределба по категорија</h2>
                <div className="card-sub">Тековна евиденција</div>
              </div>
              <span className="mono" style={{ fontSize: '12px', fontWeight: 600 }}>
                {formatMkd(totalPayables)} МКД
              </span>
            </div>
            <div className="category-list">
              {categories.map((cat) => (
                <div key={cat.label} className="category-row">
                  <div className="category-meta">
                    <span style={{ fontWeight: 500, color: 'var(--on-surface)' }}>{cat.label}</span>
                    <span className="mono" style={{ color: 'var(--on-surface-variant)' }}>
                      {formatMkd(cat.amount)} МКД
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${cat.amount > 0 ? Math.min(100, cat.pct) : 0}%`, background: cat.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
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
              <span className="mono" style={{ fontSize: '11px', color: 'var(--outline)' }}>
                {deptStats.length} активни категории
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
                        <td className="right mono">{d.count}</td>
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
                          <span className="mobile-metric-val mono">{d.count}</span>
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
              <span className="mono" style={{ fontSize: '11px', color: 'var(--outline)' }}>
                {totalDocumentsCount} документи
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
              <div
                style={{
                  padding: '14px 15px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--outline-variant)',
                  background: 'var(--surface-lowest)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '7px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <span className="display" style={{ fontSize: '13px', fontWeight: 600 }}>
                    {openFlags[0].id} · ДДВ проверка
                  </span>
                  <span className="pill pill-amber mono">-{formatMkd(openFlags[0].variance)} МКД</span>
                </div>
                <p style={{ margin: 0, fontSize: '12px', color: 'var(--on-surface-variant)', lineHeight: '18px' }}>
                  {openFlags[0].vendor} — AI ознака за проверка ({openFlags[0].vatRate}% → {openFlags[0].expectedVatRate}%). Потврдете со овластен сметководител.
                </p>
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
                  : `Сите ${totalInvoicesCount} евидентирани фактури се потврдени во SQLite.`}
              </div>
            )}

            <div
              style={{
                marginTop: 'auto',
                paddingTop: '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span style={{ fontSize: '11.5px', color: 'var(--outline)' }}>
                {openFlags.length > 0 ? `${openFlags.length} отворени ознаки` : 'Нема отворени ознаки'}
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
