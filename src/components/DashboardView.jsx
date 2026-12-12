import React from 'react';
import { ShieldCheck, Download, ArrowUpRight } from 'lucide-react';
import { MONTHLY_TRAJECTORY, formatMkd } from '../data/mockData';
import { TrajectoryChart } from './Charts';

export default function DashboardView({
  activeMember,
  invoices,
  metrics,
  backendLive,
  onOpenPiiAudit,
  onExportReport,
  onGoToAudit,
}) {
  const openFlags = invoices.filter((inv) => inv.status !== 'Verified');
  const inv0418 = invoices.find((inv) => inv.id === 'INV-0418');
  const isRevised = metrics ? metrics.inv0418Revised : inv0418 && inv0418.status === 'Verified';

  const grossRevenue = metrics?.grossRevenue ?? 4820000;
  const operatingSpend = metrics?.operatingSpend ?? (isRevised ? 1482900 - 27366 : 1482900);
  const netProfit = metrics?.netProfit ?? (isRevised ? 1940500 + 27366 : 1940500);
  const operatingMargin = metrics?.operatingMargin ?? Number(((netProfit / grossRevenue) * 100).toFixed(1));
  const reconciledVat = metrics?.reconciledVat ?? (isRevised ? 214320 - 27366 : 214320);
  const totalInvoicesCount = metrics?.totalInvoicesCount ?? 138 + invoices.length;

  const cloudSpend = metrics?.categories?.CLOUD ?? (isRevised ? 612400 - 27366 : 612400);
  const logisSpend = metrics?.categories?.LOGIS ?? 418200;
  const legalSpend = metrics?.categories?.LEGAL ?? 268000;
  const utilSpend = metrics?.categories?.UTIL ?? 184300;
  const totalCat = Math.max(1, cloudSpend + logisSpend + legalSpend + utilSpend);

  const categories = [
    { label: 'Cloud & Infrastructure', amount: cloudSpend, pct: (cloudSpend / totalCat) * 100, color: 'var(--primary)' },
    { label: 'Logistics & Fleet', amount: logisSpend, pct: (logisSpend / totalCat) * 100, color: 'var(--secondary)' },
    { label: 'Legal & Advisory', amount: legalSpend, pct: (legalSpend / totalCat) * 100, color: 'var(--outline)' },
    { label: 'Energy & Facilities', amount: utilSpend, pct: (utilSpend / totalCat) * 100, color: 'var(--amber)' },
  ];

  const businessUnits = [
    {
      name: 'Enterprise Cloud',
      revenue: 2140000,
      spend: cloudSpend,
      margin: (((2140000 - cloudSpend) / 2140000) * 100).toFixed(1),
      flagged: openFlags.some((f) => f.dept === 'CLOUD'),
    },
    {
      name: 'Regional Logistics',
      revenue: 1380000,
      spend: logisSpend,
      margin: (((1380000 - logisSpend) / 1380000) * 100).toFixed(1),
      flagged: openFlags.some((f) => f.dept === 'LOGIS'),
    },
    {
      name: 'B2B Advisory',
      revenue: 860000,
      spend: legalSpend,
      margin: (((860000 - legalSpend) / 860000) * 100).toFixed(1),
      flagged: openFlags.some((f) => f.dept === 'LEGAL'),
    },
    {
      name: 'Skopje Operations',
      revenue: 440000,
      spend: utilSpend,
      margin: (((440000 - utilSpend) / 440000) * 100).toFixed(1),
      flagged: openFlags.some((f) => f.dept === 'UTIL'),
    },
  ];

  const firstName = activeMember.name.split(' ')[0];

  return (
    <div className="main-area">
      <header className="topbar">
        <div className="topbar-left">
          <span className="topbar-title">Company Overview</span>
          <span className="pill-mono">Q4 2026 · MKD</span>
          {backendLive && (
            <span className="pill pill-emerald mono" style={{ fontSize: '10px' }}>
              SQLite Synced
            </span>
          )}
        </div>
        <div className="topbar-right">
          <button className="shield-pill" onClick={onOpenPiiAudit}>
            <ShieldCheck size={14} />
            <span>PII Shield Active</span>
          </button>
          <button className="btn" onClick={onExportReport}>
            <Download size={13} />
            <span>Export Report</span>
          </button>
        </div>
      </header>

      <div className="view-scroll">
        <div className="welcome-row">
          <div>
            <h1 className="welcome-title">Welcome back, {firstName}</h1>
            <p className="welcome-sub">
              Q4 profit is up{' '}
              <strong style={{ color: 'var(--emerald)' }}>{isRevised ? '+16.2%' : '+14.8%'}</strong>. You have{' '}
              {openFlags.length > 0 ? (
                <strong
                  style={{ cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: '2px' }}
                  onClick={onGoToAudit}
                >
                  {openFlags.length} AI review flag{openFlags.length > 1 ? 's' : ''}
                </strong>
              ) : (
                <strong style={{ color: 'var(--emerald)' }}>0 open review flags</strong>
              )}{' '}
              across <strong className="tabular">{totalInvoicesCount}</strong> indexed supplier records in Audit.
            </p>
          </div>
          <div className="mono" style={{ fontSize: '11px', color: 'var(--outline)', whiteSpace: 'nowrap' }}>
            Sat, 12 Dec 2026
          </div>
        </div>

        {/* 4 Executive KPI Cards */}
        <div className="kpi-grid-4">
          <div className="card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Gross Revenue</span>
              <span className="pill pill-emerald mono">+11.4%</span>
            </div>
            <div className="kpi-value-row">
              <span className="kpi-value tabular">{formatMkd(grossRevenue)}</span>
              <span className="kpi-unit">MKD</span>
            </div>
          </div>

          <div className="card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Operating Spend</span>
              <span className="pill pill-neutral mono">{isRevised ? '+2.3%' : '+4.2%'}</span>
            </div>
            <div className="kpi-value-row">
              <span className="kpi-value tabular">{formatMkd(operatingSpend)}</span>
              <span className="kpi-unit">MKD</span>
            </div>
          </div>

          <div className="card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Net Profit</span>
              <span className="pill pill-emerald mono">{isRevised ? '+16.2%' : '+14.8%'}</span>
            </div>
            <div className="kpi-value-row">
              <span className="kpi-value tabular">{formatMkd(netProfit)}</span>
              <span className="kpi-unit">MKD</span>
            </div>
          </div>

          <div className="card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Operating Margin</span>
              <span className="pill pill-emerald mono">{isRevised ? '+2.4 pts' : '+1.9 pts'}</span>
            </div>
            <div className="kpi-value-row">
              <span className="kpi-value tabular">{operatingMargin}%</span>
              <span className="kpi-unit">Q4</span>
            </div>
          </div>
        </div>

        {/* Middle Row */}
        <div className="dash-mid-grid">
          <div className="card card-padded">
            <div className="card-header">
              <div>
                <h2 className="card-title">Revenue, Spend &amp; Profit (MKD)</h2>
                <div className="card-sub">Monthly trajectory · Jul – Dec 2026</div>
              </div>
              <div className="legend-row">
                <span className="legend-item">
                  <span className="legend-line" style={{ background: 'var(--primary)' }} />
                  Revenue
                </span>
                <span className="legend-item">
                  <span className="legend-line" style={{ background: 'var(--emerald)' }} />
                  Profit
                </span>
                <span className="legend-item">
                  <span
                    className="legend-line"
                    style={{ background: 'var(--outline)', borderTop: '1px dashed var(--outline)' }}
                  />
                  Spend
                </span>
              </div>
            </div>
            <TrajectoryChart data={MONTHLY_TRAJECTORY} />
          </div>

          <div className="card card-padded">
            <div className="card-header">
              <div>
                <h2 className="card-title">Spend by Category</h2>
                <div className="card-sub">Q4 Budget Allocation</div>
              </div>
              <span className="mono" style={{ fontSize: '12px', fontWeight: 600 }}>
                {formatMkd(operatingSpend)} MKD
              </span>
            </div>
            <div className="category-list">
              {categories.map((cat) => (
                <div key={cat.label} className="category-row">
                  <div className="category-meta">
                    <span style={{ fontWeight: 500, color: 'var(--on-surface)' }}>{cat.label}</span>
                    <span className="mono" style={{ color: 'var(--on-surface-variant)' }}>
                      {formatMkd(cat.amount)} MKD
                    </span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${Math.min(100, cat.pct)}%`, background: cat.color }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Row */}
        <div className="dash-bottom-grid">
          <div className="card" style={{ overflow: 'hidden' }}>
            <div
              className="card-header"
              style={{ padding: '16px 18px 12px', marginBottom: 0, borderBottom: '1px solid var(--outline-variant)' }}
            >
              <h2 className="card-title">Company Performance Overview</h2>
              <span className="mono" style={{ fontSize: '11px', color: 'var(--outline)' }}>
                4 Business Units · Q4
              </span>
            </div>
            <table className="swiss-table">
              <thead>
                <tr>
                  <th>Business Unit</th>
                  <th className="right">Revenue (MKD)</th>
                  <th className="right">Spend (MKD)</th>
                  <th className="right">Profit Margin</th>
                  <th className="right">Status</th>
                </tr>
              </thead>
              <tbody>
                {businessUnits.map((bu) => (
                  <tr key={bu.name} className="clickable" onClick={onGoToAudit}>
                    <td style={{ fontWeight: 500 }}>{bu.name}</td>
                    <td className="right tabular">{formatMkd(bu.revenue)}</td>
                    <td className="right tabular" style={{ color: 'var(--on-surface-variant)' }}>
                      {formatMkd(bu.spend)}
                    </td>
                    <td className="right mono" style={{ fontWeight: 600 }}>
                      {bu.margin}%
                    </td>
                    <td className="right">
                      {bu.flagged ? (
                        <span className="pill pill-amber">Review Flag</span>
                      ) : (
                        <span className="pill pill-emerald">On Track</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card card-padded" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 className="card-title">Tax &amp; Audit Snapshot</h2>
              <span className="mono" style={{ fontSize: '11px', color: 'var(--outline)' }}>
                {totalInvoicesCount} Invoices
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
              <span style={{ fontSize: '12.5px', color: 'var(--on-surface-variant)' }}>Reconciled VAT</span>
              <span className="display tabular" style={{ fontSize: '16px', fontWeight: 600 }}>
                {formatMkd(reconciledVat)} MKD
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
                    {openFlags[0].id} · Review Flag
                  </span>
                  <span className="pill pill-amber mono">-{formatMkd(openFlags[0].variance)} MKD</span>
                </div>
                <p style={{ margin: 0, fontSize: '12px', color: 'var(--on-surface-variant)', lineHeight: '18px' }}>
                  {openFlags[0].vendor} awaits accountant review under <span className="mono">DDV-Art.30</span> ({openFlags[0].vatRate}% → {openFlags[0].expectedVatRate}%).
                </p>
              </div>
            ) : (
              <div
                style={{
                  padding: '14px 15px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--emerald-border)',
                  background: 'var(--emerald-container)',
                  color: 'var(--on-emerald-container)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                }}
              >
                <div className="display" style={{ fontSize: '13px', fontWeight: 600 }}>
                  All Q4 Records Reviewed
                </div>
                <p style={{ margin: 0, fontSize: '12px', lineHeight: '18px' }}>
                  All {totalInvoicesCount} supplier invoices verified in SQLite. Confirm final filings with a licensed accountant.
                </p>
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
                {openFlags.length > 0 ? `${openFlags.length} review flag open` : '0 flags open'}
              </span>
              <button className="btn btn-sm" onClick={onGoToAudit}>
                <span>Review in Audit</span>
                <ArrowUpRight size={13} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
