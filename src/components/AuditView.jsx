import React, { useRef, useState } from 'react';
import {
  ShieldCheck,
  Download,
  LayoutGrid,
  FileText,
  Table2,
  FileSpreadsheet,
  Paperclip,
  ArrowUp,
  AlertTriangle,
  CheckCircle2,
  Eye,
  Upload,
  Loader2,
} from 'lucide-react';
import { AUDIT_MONTHLY_SPEND, formatMkd } from '../data/mockData';
import { MiniSpendLineChart, CategoryBarsChart } from './Charts';

const QUICK_PROMPTS = [
  'Преглед на ДДВ разликата за INV-0418 на македонски',
  'Run a SELECT SQL summary of payables by department',
  'Which supplier invoices currently have review flags?',
  'Summarize Pelister Cloud SLA §4.1–4.4 with citations',
];

export default function AuditView({
  activeMember,
  invoices,
  metrics,
  messages,
  sendingChat,
  uploadingFile,
  backendLive,
  activeDept,
  setActiveDept,
  statusFilter,
  setStatusFilter,
  onSendMessage,
  onUploadFile,
  onApproveRevision,
  onInspectScan,
  onInspectFileByName,
  onOpenPiiAudit,
  onExportCsv,
}) {
  const [input, setInput] = useState('');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('INV-0418');
  const fileInputRef = useRef(null);

  const inv0418 = invoices.find((i) => i.id === 'INV-0418') || invoices[0];
  const isRevised = inv0418 && inv0418.status === 'Verified';
  const totalPayables = metrics?.operatingSpend ?? (isRevised ? 1482900 - 27366 : 1482900);
  const reconciledVat = metrics?.reconciledVat ?? (isRevised ? 214320 - 27366 : 214320);
  const pendingAudit = metrics?.pendingAudit ?? (isRevised ? 0 : 248400);
  const openFlags = metrics?.openFlags ?? invoices.filter((i) => i.status !== 'Verified').length;
  const totalDocs = metrics?.totalInvoicesCount ?? 138 + invoices.length;

  const categories = [
    { dept: 'CLOUD', label: 'Cloud & Infrastructure', amount: metrics?.categories?.CLOUD ?? 612400, color: 'var(--primary)' },
    { dept: 'LOGIS', label: 'Logistics & Fleet', amount: metrics?.categories?.LOGIS ?? 418200, color: 'var(--secondary)' },
    { dept: 'LEGAL', label: 'Legal & Advisory', amount: metrics?.categories?.LEGAL ?? 268000, color: 'var(--outline)' },
    { dept: 'UTIL', label: 'Energy & Facilities', amount: metrics?.categories?.UTIL ?? 184300, color: 'var(--amber)' },
  ];

  const filteredInvoices = invoices.filter((inv) => {
    if (activeDept && inv.dept !== activeDept) return false;
    if (statusFilter === 'VERIFIED' && inv.status !== 'Verified') return false;
    if (statusFilter === 'FLAGGED' && inv.status === 'Verified') return false;
    return true;
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sendingChat) return;
    onSendMessage(trimmed);
    setInput('');
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) onUploadFile(file);
    e.target.value = '';
  };

  return (
    <div className="main-area">
      <input
        ref={fileInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp,.pdf,.csv,.txt,.md"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />

      <div className="split-workspace">
        {/* Center Column: Sovereign Audit Chat */}
        <section className="audit-center">
          <header className="topbar" style={{ padding: '0 18px' }}>
            <div className="topbar-left">
              <span className="topbar-title">Q4 VAT &amp; Supplier Audit</span>
            </div>
            <div className="topbar-right">
              <button className="shield-pill" onClick={onOpenPiiAudit}>
                <ShieldCheck size={14} />
                <span>PII Shield Active · gliner-ner</span>
              </button>
            </div>
          </header>

          <div className="chat-scroll">
            {messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id}>
                    <div className="user-bubble">{msg.text}</div>
                    <div className="bubble-meta">
                      {msg.time} · {msg.author}
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="ai-turn">
                  <div className="ai-turn-header">
                    <span className="brand-mark brand-mark-sm">T</span>
                    <span className="ai-turn-name">Tania</span>
                    <span className="ai-turn-sub">Audit · {backendLive ? 'qwen4-13' : 'Demo'}</span>
                    {msg.maskedCount > 0 && (
                      <span className="pill pill-emerald mono" style={{ fontSize: '10px', padding: '1px 6px' }}>
                        {msg.maskedCount} PII masked
                      </span>
                    )}
                  </div>

                  <div className="ai-body" style={{ whiteSpace: 'pre-wrap' }}>
                    {msg.id === 'init-ai' ? (
                      <>
                        Processed <strong>{totalDocs}</strong> supplier records totaling{' '}
                        <strong className="tabular">{formatMkd(totalPayables)} MKD</strong>. Personal tax
                        identifiers ({' '}
                        <button className="pii-token" onClick={onOpenPiiAudit}>
                          [TAX_ID_01]
                        </button>{' '}
                        ,{' '}
                        <button className="pii-token" onClick={onOpenPiiAudit}>
                          [IBAN_04]
                        </button>{' '}
                        ) were masked by <span className="mono">gliner-ner</span> prior to inference.
                      </>
                    ) : (
                      msg.text
                    )}
                  </div>

                  {msg.sql && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div className="code-block" style={{ fontSize: '11px' }}>
                        {msg.sql}
                      </div>
                      {msg.sqlResult && msg.sqlResult.rows?.length > 0 && (
                        <div className="card" style={{ overflowX: 'auto' }}>
                          <table className="swiss-table" style={{ fontSize: '11px' }}>
                            <thead>
                              <tr>
                                {msg.sqlResult.columns.map((col) => (
                                  <th key={col} style={{ padding: '6px 10px' }}>
                                    {col}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {msg.sqlResult.rows.slice(0, 6).map((row, rIdx) => (
                                <tr key={rIdx}>
                                  {msg.sqlResult.columns.map((col) => (
                                    <td key={col} className="mono" style={{ padding: '6px 10px', fontSize: '11px' }}>
                                      {String(row[col] ?? '')}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {msg.showExceptionCard && inv0418 && (
                    <div className="exception-card">
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                        }}
                      >
                        <strong className="display" style={{ fontSize: '13.5px' }}>
                          {isRevised ? 'Reviewed · INV-0418 Revision v2' : '1 Review Flag · INV-0418'}
                        </strong>
                        {isRevised ? (
                          <span className="pill pill-emerald">Verified</span>
                        ) : (
                          <span className="pill pill-amber">VAT Mismatch</span>
                        )}
                      </div>
                      <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--on-surface-variant)', lineHeight: '19px' }}>
                        {isRevised ? (
                          <>
                            Pelister Cloud DOOEL invoice updated to{' '}
                            <strong className="tabular">221,034 MKD</strong> (5% VAT of 10,525 MKD under{' '}
                            <span className="mono">DDV-Art.30</span>).
                          </>
                        ) : (
                          <>
                            Pelister Cloud DOOEL billed <strong className="tabular">248,400 MKD</strong> at{' '}
                            <strong>18%</strong> VAT, whereas IT infrastructure reference{' '}
                            <span className="mono">DDV-Art.30</span> lists <strong>5%</strong>. Variance:{' '}
                            <strong className="tabular">27,366 MKD</strong>.
                          </>
                        )}
                      </p>
                      <div style={{ fontSize: '11px', color: 'var(--outline)' }}>
                        AI review flag only — confirm final tax treatment with a licensed accountant.
                      </div>
                      <div style={{ display: 'flex', gap: '8px', paddingTop: '2px' }}>
                        <button className="btn btn-sm" onClick={() => onInspectScan(inv0418)}>
                          <Eye size={12} /> Inspect OCR Scan
                        </button>
                        {!isRevised && (
                          <button className="btn btn-sm btn-emerald" onClick={() => onApproveRevision(inv0418.id)}>
                            <CheckCircle2 size={12} /> Approve Review
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {msg.citations && msg.citations.length > 0 && (
                    <div className="citation-row">
                      {msg.citations.map((cit) => (
                        <button key={cit} className="citation-chip" onClick={() => onInspectFileByName(cit)}>
                          {cit.includes('.xlsx') ? (
                            <FileSpreadsheet size={12} style={{ color: 'var(--outline)' }} />
                          ) : cit.includes('.csv') ? (
                            <Table2 size={12} style={{ color: 'var(--outline)' }} />
                          ) : (
                            <FileText size={12} style={{ color: 'var(--outline)' }} />
                          )}
                          <span>{cit}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {sendingChat && (
              <div className="ai-turn">
                <div className="ai-turn-header">
                  <span className="brand-mark brand-mark-sm">T</span>
                  <span className="ai-turn-name">Tania</span>
                  <span className="pill pill-emerald" style={{ fontSize: '10.5px' }}>
                    <Loader2 size={11} className="spin" />
                    gliner-ner → qwen3-embedding → qwen4-13…
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="quick-prompts">
            {QUICK_PROMPTS.map((q) => (
              <button key={q} className="quick-chip" disabled={sendingChat} onClick={() => onSendMessage(q)}>
                {q}
              </button>
            ))}
          </div>

          <form className="composer-dock" onSubmit={handleSubmit}>
            <div className="composer-box">
              <button
                type="button"
                className="icon-btn"
                style={{ width: '26px', height: '26px' }}
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingFile}
                title="Upload scanned Macedonian invoice / PDF / CSV for live OCR + PII Shield"
              >
                {uploadingFile ? <Loader2 size={14} className="spin" /> : <Paperclip size={15} />}
              </button>
              <input
                className="composer-input"
                value={input}
                disabled={sendingChat}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Tania in Macedonian or English about invoices, OCR docs, or SQL…"
              />
              <button type="submit" className="send-btn" disabled={sendingChat} title="Send via VEZILKA queue">
                {sendingChat ? <Loader2 size={14} className="spin" /> : <ArrowUp size={15} />}
              </button>
            </div>
          </form>
        </section>

        {/* Right Live Canvas: Business Table / Dashboard MKD */}
        <section className="audit-right">
          <header className="topbar" style={{ padding: '0 20px' }}>
            <div className="topbar-left">
              <LayoutGrid size={15} style={{ color: 'var(--on-surface)' }} />
              <span className="topbar-title">Business Table</span>
              <span className="pill-mono">MKD</span>
              {(activeDept || statusFilter !== 'ALL') && (
                <button
                  className="pill pill-amber"
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setActiveDept(null);
                    setStatusFilter('ALL');
                  }}
                >
                  Filter: {activeDept || statusFilter} ×
                </button>
              )}
            </div>
            <div className="topbar-right">
              <button
                className="btn btn-sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingFile}
              >
                {uploadingFile ? <Loader2 size={12} className="spin" /> : <Upload size={12} />}
                <span>{uploadingFile ? 'Running OCR…' : 'Upload Scan / Doc'}</span>
              </button>
              <button className="btn btn-sm" onClick={onExportCsv}>
                <Download size={12} />
                <span>Export CSV</span>
              </button>
            </div>
          </header>

          <div className="audit-canvas-scroll">
            <div className="mini-kpi-grid">
              <div className="card mini-kpi">
                <div className="kpi-top">
                  <span className="kpi-label" style={{ fontSize: '11px' }}>
                    Total Payables
                  </span>
                  <span className="pill pill-emerald mono" style={{ fontSize: '10px', padding: '1px 6px' }}>
                    {isRevised ? '+2.3%' : '+4.2%'}
                  </span>
                </div>
                <div className="mini-kpi-val tabular">
                  {formatMkd(totalPayables)}
                  <br />
                  <span style={{ fontSize: '13px', fontWeight: 600 }}>MKD</span>
                </div>
              </div>

              <div className="card mini-kpi">
                <div className="kpi-top">
                  <span className="kpi-label" style={{ fontSize: '11px' }}>
                    Reconciled VAT
                  </span>
                  <span className="pill pill-emerald mono" style={{ fontSize: '10px', padding: '1px 6px' }}>
                    {openFlags === 0 ? '100%' : '98.1%'}
                  </span>
                </div>
                <div className="mini-kpi-val tabular">{formatMkd(reconciledVat)} MKD</div>
              </div>

              <div className="card mini-kpi">
                <div className="kpi-top">
                  <span className="kpi-label" style={{ fontSize: '11px' }}>
                    Pending Review
                  </span>
                  {openFlags === 0 ? (
                    <span className="pill pill-emerald" style={{ fontSize: '10px', padding: '1px 6px' }}>
                      0 Flags
                    </span>
                  ) : (
                    <span className="pill pill-amber" style={{ fontSize: '10px', padding: '1px 6px' }}>
                      {openFlags} Flag{openFlags > 1 ? 's' : ''}
                    </span>
                  )}
                </div>
                <div className="mini-kpi-val tabular">{formatMkd(pendingAudit)} MKD</div>
              </div>

              <div className="card mini-kpi">
                <div className="kpi-top">
                  <span className="kpi-label" style={{ fontSize: '11px' }}>
                    OCR Precision
                  </span>
                  <span className="pill pill-neutral mono" style={{ fontSize: '10px', padding: '1px 6px' }}>
                    {totalDocs} Docs
                  </span>
                </div>
                <div className="mini-kpi-val tabular">99.4%</div>
              </div>
            </div>

            <div className="audit-charts-grid">
              <div className="card" style={{ padding: '14px 16px' }}>
                <div className="card-header" style={{ marginBottom: '6px' }}>
                  <div>
                    <div className="card-title" style={{ fontSize: '13px' }}>
                      Monthly Spend (MKD)
                    </div>
                    <div className="card-sub">Aug – Dec 2026</div>
                  </div>
                  <span className="mono" style={{ fontSize: '11px', fontWeight: 600 }}>
                    Avg 296.5k
                  </span>
                </div>
                <MiniSpendLineChart data={AUDIT_MONTHLY_SPEND} />
              </div>

              <div className="card" style={{ padding: '14px 16px' }}>
                <div className="card-header" style={{ marginBottom: '6px' }}>
                  <div>
                    <div className="card-title" style={{ fontSize: '13px' }}>
                      Spend by Category
                    </div>
                    <div className="card-sub">Q4 Allocation · click bar to filter</div>
                  </div>
                  <span className="mono" style={{ fontSize: '11px', color: 'var(--outline)' }}>
                    4 Depts
                  </span>
                </div>
                <CategoryBarsChart
                  categories={categories}
                  activeDept={activeDept}
                  onSelectDept={setActiveDept}
                />
              </div>
            </div>

            <div className="card" style={{ overflow: 'hidden' }}>
              <table className="swiss-table">
                <thead>
                  <tr>
                    <th>Invoice ID</th>
                    <th>Vendor</th>
                    <th>Date</th>
                    <th className="right">Amount (MKD)</th>
                    <th className="right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInvoices.map((inv) => {
                    const isFlag = inv.status !== 'Verified';
                    const isSel = selectedInvoiceId === inv.id;
                    const displayAmount = !isFlag ? inv.revisedAmount : inv.amount;
                    return (
                      <tr
                        key={inv.id}
                        className={`clickable ${isSel && isFlag ? 'selected-row' : ''}`}
                        onClick={() => {
                          setSelectedInvoiceId(inv.id);
                          onInspectScan(inv);
                        }}
                      >
                        <td className="mono" style={{ fontWeight: 600 }}>
                          {inv.id}
                        </td>
                        <td style={{ fontWeight: 500 }}>{inv.vendor}</td>
                        <td className="mono" style={{ fontSize: '11.5px', color: 'var(--outline)' }}>
                          {inv.date}
                        </td>
                        <td className="right tabular" style={{ fontWeight: 600 }}>
                          {formatMkd(displayAmount)} MKD
                        </td>
                        <td className="right">
                          {isFlag ? (
                            <span className="pill pill-amber">
                              <AlertTriangle size={11} />
                              {inv.status}
                            </span>
                          ) : (
                            <span className="pill pill-emerald">Verified</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {inv0418 && (
              <div className="card ocr-preview-card">
                <div className="ocr-thumb">
                  <div className="ocr-line" style={{ width: '65%' }} />
                  <div className="ocr-line" style={{ width: '90%' }} />
                  <div className={`ocr-line ${isRevised ? 'emerald' : 'amber'}`} style={{ width: '100%' }} />
                  <div className="ocr-line" style={{ width: '75%' }} />
                  <div className="ocr-line emerald" style={{ width: '48%', alignSelf: 'flex-end' }} />
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '3px', flexWrap: 'wrap' }}>
                    <strong className="display" style={{ fontSize: '13px' }}>
                      OCR Scan Preview · {inv0418.file}
                    </strong>
                    <span className="pill pill-emerald mono" style={{ fontSize: '10px', padding: '1px 6px' }}>
                      {inv0418.ocrConf} Conf
                    </span>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>
                    {isRevised ? (
                      <>
                        Revision v2 verified: <span className="mono">VAT {inv0418.expectedVatRate}% ({formatMkd(inv0418.expectedVat)} MKD)</span> · Reviewed by {activeMember.name}.
                      </>
                    ) : (
                      <>
                        {inv0418.reviewNote ||
                          `Line 4 extracted VAT ${inv0418.vatRate}% (${formatMkd(inv0418.vat)} MKD) · Reference ${inv0418.expectedVatRate}% (${formatMkd(inv0418.expectedVat)} MKD).`}
                      </>
                    )}
                  </div>
                </div>

                <button className="btn btn-sm" onClick={() => onInspectScan(inv0418)}>
                  Inspect Scan
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
