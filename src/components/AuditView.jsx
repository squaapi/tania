import React, { useEffect, useRef, useState } from 'react';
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
  Upload,
  Loader2,
  Trash2,
  Search,
  Plus,
  MessageSquare,
  X,
  ChevronRight,
  CheckCircle2,
  Copy,
} from 'lucide-react';
import { formatMkd, DEPT_LABELS, pluralMk } from '../data/config';
import { SpendTimelineChart, CategoryBarsChart } from './Charts';
import MarkdownMessage from './MarkdownMessage';
import TaniaLogoMark from './TaniaLogo';

const SQL_COL_LABELS = {
  id: 'Фактура',
  vendor: 'Добавувач',
  dept: 'Категорија',
  dept_full: 'Категорија',
  date: 'Датум',
  net: 'Основица (МКД)',
  vat_rate: 'ДДВ %',
  expected_vat_rate: 'Реф. ДДВ %',
  vat: 'ДДВ (МКД)',
  expected_vat: 'Реф. ДДВ (МКД)',
  amount: 'Износ (МКД)',
  revised_amount: 'Коригирано (МКД)',
  variance: 'Разлика (МКД)',
  status: 'Статус',
  file: 'Датотека',
};

function formatSqlCell(col, val) {
  if (val === null || val === undefined) return '—';
  const c = String(col).toLowerCase();
  if (['net', 'vat', 'expected_vat', 'amount', 'revised_amount', 'variance'].includes(c) || c.includes('sum') || c.includes('total')) {
    const num = Number(val);
    if (!Number.isNaN(num)) return formatMkd(num);
  }
  if (c === 'vat_rate' || c === 'expected_vat_rate') {
    const num = Number(val);
    if (!Number.isNaN(num)) return `${num}%`;
  }
  if (c === 'dept' && DEPT_LABELS[val]) return DEPT_LABELS[val];
  return String(val);
}

const QUICK_PROMPTS = [
  'Сумирај ги сите прикачени документи со цитати',
  'Направи преглед на фактурите по категорија',
  'Кои фактури имаат ознака за ДДВ проверка?',
  'Прикажи ги вкупните трошоци и ДДВ во МКД',
];

export default function AuditView({
  auditThreads = [],
  activeThread,
  onSelectThread,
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
  onCreateThread,
  onClearChat,
  onUploadFile,
  onInspectScan,
  onApproveRevision,
  onDeleteInvoice,
  onInspectFileByName,
  onOpenPiiAudit,
  onExportCsv,
  onOpenContextMenu,
}) {
  const [input, setInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(null);
  const [mobileTab, setMobileTab] = useState('chat');
  const [chatSplitPct, setChatSplitPct] = useState(() => {
    const saved = Number(localStorage.getItem('tania_audit_split_pct'));
    return saved >= 28 && saved <= 70 ? saved : 44;
  });
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const splitContainerRef = useRef(null);
  const fileInputRef = useRef(null);
  const chatEndRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('tania_audit_split_pct', String(Math.round(chatSplitPct)));
  }, [chatSplitPct]);

  useEffect(() => {
    if (!isDraggingSplit) return undefined;
    const onMove = (e) => {
      const container = splitContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setChatSplitPct(Math.max(28, Math.min(70, pct)));
    };
    const onUp = () => setIsDraggingSplit(false);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isDraggingSplit]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sendingChat, activeThread?.id]);

  const totalPayables = metrics?.totalPayables ?? 0;
  const reconciledVat = metrics?.reconciledVat ?? 0;
  const pendingAudit = metrics?.pendingAudit ?? 0;
  const openFlags = metrics?.openFlags ?? 0;
  const totalDocs = metrics?.totalDocumentsCount ?? 0;
  const timeline = metrics?.timeline ?? [];

  const flaggedCount = invoices.filter((inv) => inv.status !== 'Потврдено').length;
  const verifiedCount = invoices.length - flaggedCount;
  const latestInvoice = invoices[0] || null;

  const cats = metrics?.categories ?? { CLOUD: 0, LOGIS: 0, LEGAL: 0, UTIL: 0, OTHER: 0 };
  const categories = [
    { dept: 'CLOUD', short: 'ИТ', label: 'ИТ и Облак', amount: cats.CLOUD || 0, color: 'var(--cat-cloud)' },
    { dept: 'LOGIS', short: 'ЛОГ', label: 'Логистика', amount: cats.LOGIS || 0, color: 'var(--cat-logis)' },
    { dept: 'LEGAL', short: 'ПРАВ', label: 'Правни услуги', amount: cats.LEGAL || 0, color: 'var(--cat-legal)' },
    { dept: 'UTIL', short: 'ЕНЕР', label: 'Енергија и Режии', amount: cats.UTIL || 0, color: 'var(--cat-util)' },
    { dept: 'OTHER', short: 'ОСТ', label: 'Останато', amount: cats.OTHER || 0, color: 'var(--cat-other)' },
  ];

  const qLower = searchQuery.trim().toLowerCase();
  const filteredInvoices = invoices.filter((inv) => {
    if (activeDept && inv.dept !== activeDept) return false;
    if (statusFilter === 'VERIFIED' && inv.status !== 'Потврдено') return false;
    if (statusFilter === 'FLAGGED' && inv.status === 'Потврдено') return false;
    if (
      qLower &&
      !inv.id.toLowerCase().includes(qLower) &&
      !inv.vendor.toLowerCase().includes(qLower) &&
      !inv.file.toLowerCase().includes(qLower)
    ) {
      return false;
    }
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
    const selected = Array.from(e.target.files || []);
    if (selected.length > 0) onUploadFile(selected);
    e.target.value = '';
  };

  return (
    <div className="main-area">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".png,.jpg,.jpeg,.webp,.pdf,.csv,.txt,.md"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />

      {/* Мобилно заглавје за Ревизија: Разговор / Бизнис Табла + под-табови */}
      <div className="mobile-audit-header">
        <div className="mobile-audit-title-row">
          <span className="topbar-title" style={{ fontSize: '15px' }}>
            {mobileTab === 'chat' ? activeThread?.title || 'Ревизија' : 'Бизнис Табла'}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
            <button
              className="btn btn-sm btn-primary"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingFile}
              style={{ padding: '4px 9px' }}
            >
              {uploadingFile ? <Loader2 size={12} className="spin" /> : <Upload size={12} />}
              <span>{uploadingFile ? 'OCR…' : 'Прикачи'}</span>
            </button>
            {mobileTab === 'chat' && messages.length > 0 && (
              <button className="icon-btn" onClick={onClearChat} title="Исчисти тековен разговор">
                <Trash2 size={14} />
              </button>
            )}
          </div>
        </div>

        <div className="mobile-segmented" role="tablist">
          <button
            role="tab"
            aria-selected={mobileTab === 'chat'}
            className={`mobile-seg-btn ${mobileTab === 'chat' ? 'active' : ''}`}
            onClick={() => setMobileTab('chat')}
          >
            <MessageSquare size={13} />
            <span>Разговор</span>
          </button>
          <button
            role="tab"
            aria-selected={mobileTab === 'ledger'}
            className={`mobile-seg-btn ${mobileTab === 'ledger' ? 'active' : ''}`}
            onClick={() => setMobileTab('ledger')}
          >
            <LayoutGrid size={13} />
            <span>Бизнис Табла ({invoices.length})</span>
          </button>
        </div>

        {mobileTab === 'chat' && (
          <div className="mobile-thread-bar">
            <div className="mobile-thread-strip">
              {auditThreads.map((thr) => {
                const isThrActive = activeThread?.id === thr.id;
                return (
                  <button
                    key={thr.id}
                    className={`mobile-thread-pill ${isThrActive ? 'active' : ''}`}
                    onClick={() => onSelectThread?.(thr.id)}
                  >
                    <span
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {thr.title}
                    </span>
                  </button>
                );
              })}
            </div>
            <button className="mobile-thread-pill new-pill" onClick={onCreateThread} title="Нова ставка">
              <Plus size={11} />
              <span>Нова</span>
            </button>
          </div>
        )}
      </div>

      <div ref={splitContainerRef} className={`split-workspace audit-split-workspace ${isDraggingSplit ? 'is-resizing' : ''}`}>
        {/* Централен панел: Тековен Qwen4 разговор */}
        <section
          className={`audit-center ${mobileTab !== 'chat' ? 'audit-pane-hidden-mobile' : ''}`}
          style={{ '--audit-chat-basis': `${chatSplitPct}%` }}
        >
          <header className="topbar desktop-only-topbar" style={{ padding: '0 18px' }}>
            <div className="topbar-left">
              <span className="topbar-title">{activeThread?.title || 'Нова ставка'}</span>
            </div>
            <div className="topbar-right">
              <button className="icon-btn" onClick={onCreateThread} title="Нова ставка (нов разговор)">
                <Plus size={14} />
              </button>
              {messages.length > 0 && (
                <button className="icon-btn" onClick={onClearChat} title="Исчисти тековен разговор">
                  <Trash2 size={14} />
                </button>
              )}
              <button className="shield-pill" onClick={onOpenPiiAudit}>
                <ShieldCheck size={14} />
                <span>PII Заштита</span>
              </button>
            </div>
          </header>

          <div className="chat-scroll">
            {messages.length === 0 ? (
              <div
                className="card card-padded"
                style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '8px' }}
              >
                <div className="ai-turn-header">
                  <TaniaLogoMark size={22} />
                  <span className="ai-turn-name">Tania · Ревизија</span>
                  <span className="pill pill-emerald" style={{ fontSize: '10.5px' }}>
                    {backendLive ? 'qwen4-13 Подготвено' : 'Локално'}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '13px', lineHeight: '20px', color: 'var(--on-surface-variant)' }}>
                  Ова е посебна ставка за разговор со <span className="mono">qwen4-13</span> врз вашите прикачени
                  документи и Бизнис Табла. Личните податоци автоматски се маскираат, а имињата на фирмите и датумите
                  остануваат точни.
                </p>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', paddingTop: '4px' }}>
                  <button
                    className="btn btn-sm btn-primary"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingFile}
                  >
                    <Upload size={12} />
                    <span>Прикачи документ / фактура</span>
                  </button>
                </div>
              </div>
            ) : (
              messages.map((msg) => {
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
                      <TaniaLogoMark size={22} />
                      <span className="ai-turn-name">Tania</span>
                      <span className="ai-turn-sub">Ревизија · qwen4-13</span>
                      {msg.maskedCount > 0 && (
                        <span className="pill pill-emerald mono" style={{ fontSize: '10px', padding: '1px 6px' }}>
                          {msg.maskedCount} PII маскирани
                        </span>
                      )}
                    </div>

                    <div className="ai-body">
                      <MarkdownMessage text={msg.text} onOpenPiiAudit={onOpenPiiAudit} />
                    </div>

                    {msg.sqlResult && msg.sqlResult.rows?.length > 0 && (
                      <div className="card" style={{ overflowX: 'auto' }}>
                        <table className="swiss-table" style={{ fontSize: '11.5px' }}>
                          <thead>
                            <tr>
                              {msg.sqlResult.columns.map((col) => (
                                <th key={col} style={{ padding: '7px 10px', whiteSpace: 'nowrap' }}>
                                  {SQL_COL_LABELS[String(col).toLowerCase()] || col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {msg.sqlResult.rows.slice(0, 10).map((row, rIdx) => (
                              <tr key={rIdx}>
                                {msg.sqlResult.columns.map((col) => (
                                  <td
                                    key={col}
                                    className="tabular"
                                    style={{ padding: '7px 10px', fontSize: '11.5px', whiteSpace: col === 'vendor' ? 'normal' : 'nowrap' }}
                                  >
                                    {formatSqlCell(col, row[col])}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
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
              })
            )}

            {sendingChat && (
              <div className="ai-turn">
                <div className="ai-turn-header">
                  <TaniaLogoMark size={22} />
                  <span className="ai-turn-name">Tania</span>
                  <span className="pill pill-emerald" style={{ fontSize: '10.5px' }}>
                    <Loader2 size={11} className="spin" />
                    gliner-ner → qwen3-embedding → qwen4-13…
                  </span>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {totalDocs > 0 || invoices.length > 0 ? (
            <div className="quick-prompts">
              {QUICK_PROMPTS.map((q) => (
                <button key={q} className="quick-chip" disabled={sendingChat} onClick={() => onSendMessage(q)}>
                  {q}
                </button>
              ))}
            </div>
          ) : null}

          <form className="composer-dock" onSubmit={handleSubmit}>
            <div className="composer-box">
              <button
                type="button"
                className="icon-btn"
                style={{ width: '26px', height: '26px' }}
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingFile}
                title="Прикачи скенирана фактура, PDF или CSV"
              >
                {uploadingFile ? <Loader2 size={14} className="spin" /> : <Paperclip size={15} />}
              </button>
              <input
                className="composer-input"
                value={input}
                disabled={sendingChat}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Прашај за документи, фактури или ДДВ…"
              />
              <button
                type="submit"
                className="send-btn"
                disabled={sendingChat || !input.trim()}
                title="Испрати прашање"
              >
                {sendingChat ? <Loader2 size={14} className="spin" /> : <ArrowUp size={15} />}
              </button>
            </div>
          </form>
        </section>

        {/* Повлекувач за промена на големина меѓу Разговор и Бизнис Табла */}
        <div
          className={`split-resizer ${isDraggingSplit ? 'dragging' : ''}`}
          onMouseDown={(e) => {
            e.preventDefault();
            setIsDraggingSplit(true);
          }}
          onDoubleClick={() => setChatSplitPct(44)}
          role="separator"
          aria-orientation="vertical"
          title="Повлечи за промена на ширина (двоен клик за стандардно)"
        >
          <span className="split-resizer-grip" />
        </div>

        {/* Десен панел: Чиста Бизнис Табла */}
        <section className={`audit-right ${mobileTab !== 'ledger' ? 'audit-pane-hidden-mobile' : ''}`}>
          <header className="topbar desktop-only-topbar" style={{ padding: '0 20px' }}>
            <div className="topbar-left">
              <LayoutGrid size={15} style={{ color: 'var(--on-surface)' }} />
              <span className="topbar-title">Бизнис Табла</span>
              <span className="pill-mono">МКД</span>
            </div>
            <div className="topbar-right">
              <button
                className="btn btn-sm btn-primary"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingFile}
              >
                {uploadingFile ? <Loader2 size={12} className="spin" /> : <Upload size={12} />}
                <span>{uploadingFile ? 'Обработка OCR…' : 'Прикачи документ'}</span>
              </button>
              <button className="btn btn-sm" onClick={onExportCsv} disabled={invoices.length === 0}>
                <Download size={12} />
                <span>Преземи CSV</span>
              </button>
            </div>
          </header>

          <div className="audit-canvas-scroll">
            <div className="mini-kpi-grid">
              <div className="card mini-kpi">
                <div className="kpi-top">
                  <span className="kpi-label" style={{ fontSize: '11px' }}>
                    Вкупно обврски
                  </span>
                </div>
                <div className="mini-kpi-val tabular">
                  {formatMkd(totalPayables)} <span className="mini-kpi-unit">МКД</span>
                </div>
              </div>

              <div className="card mini-kpi">
                <div className="kpi-top">
                  <span className="kpi-label" style={{ fontSize: '11px' }}>
                    Пресметан ДДВ
                  </span>
                </div>
                <div className="mini-kpi-val tabular">
                  {formatMkd(reconciledVat)} <span className="mini-kpi-unit">МКД</span>
                </div>
              </div>

              <div className="card mini-kpi">
                <div className="kpi-top">
                  <span className="kpi-label" style={{ fontSize: '11px', whiteSpace: 'nowrap' }}>
                    За проверка
                  </span>
                  <span
                    className={`pill ${openFlags > 0 ? 'pill-amber' : 'pill-emerald'} tabular`}
                    style={{ fontSize: '10px', padding: '1px 6px' }}
                  >
                    {pluralMk(openFlags, 'ознака', 'ознаки')}
                  </span>
                </div>
                <div className="mini-kpi-val tabular">
                  {formatMkd(pendingAudit)} <span className="mini-kpi-unit">МКД</span>
                </div>
              </div>

              <div className="card mini-kpi">
                <div className="kpi-top">
                  <span className="kpi-label" style={{ fontSize: '11px' }}>
                    Документи
                  </span>
                  <span className="pill pill-neutral mono" style={{ fontSize: '10px', padding: '1px 6px' }}>
                    OCR / RAG
                  </span>
                </div>
                <div className="mini-kpi-val tabular">{totalDocs}</div>
              </div>
            </div>

            <div className="audit-charts-grid">
              <div className="card" style={{ padding: '14px 16px' }}>
                <div className="card-header" style={{ marginBottom: '6px' }}>
                  <div>
                    <div className="card-title" style={{ fontSize: '13px' }}>
                      Трошоци по датум (МКД)
                    </div>
                    <div className="card-sub">Директно од SQLite</div>
                  </div>
                </div>
                <SpendTimelineChart data={timeline} compact />
              </div>

              <div className="card" style={{ padding: '14px 16px' }}>
                <div className="card-header" style={{ marginBottom: '6px' }}>
                  <div>
                    <div className="card-title" style={{ fontSize: '13px' }}>
                      По категорија
                    </div>
                    <div className="card-sub">Кликни столб за филтер</div>
                  </div>
                </div>
                <CategoryBarsChart
                  categories={categories}
                  activeDept={activeDept}
                  onSelectDept={setActiveDept}
                />
              </div>
            </div>

            <div className="card" style={{ overflow: 'hidden' }}>
              <div
                style={{
                  padding: '10px 14px',
                  borderBottom: '1px solid var(--outline-variant)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap',
                }}
              >
                <div className="filter-pills">
                  <button
                    className={`filter-pill ${statusFilter === 'ALL' ? 'active' : ''}`}
                    onClick={() => setStatusFilter('ALL')}
                  >
                    Сите ({invoices.length})
                  </button>
                  <button
                    className={`filter-pill ${statusFilter === 'FLAGGED' ? 'active' : ''}`}
                    onClick={() => setStatusFilter('FLAGGED')}
                  >
                    ДДВ проверка ({flaggedCount})
                  </button>
                  <button
                    className={`filter-pill ${statusFilter === 'VERIFIED' ? 'active' : ''}`}
                    onClick={() => setStatusFilter('VERIFIED')}
                  >
                    Потврдено ({verifiedCount})
                  </button>
                  {activeDept && (
                    <button
                      className="pill pill-amber"
                      style={{ cursor: 'pointer' }}
                      onClick={() => setActiveDept(null)}
                    >
                      Категорија: {DEPT_LABELS[activeDept] || activeDept} ×
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 180px', justifyContent: 'flex-end' }}>
                  {(qLower || activeDept || statusFilter !== 'ALL') && (
                    <span className="tabular" style={{ fontSize: '11px', color: 'var(--outline)', whiteSpace: 'nowrap' }}>
                      {filteredInvoices.length} / {invoices.length}
                    </span>
                  )}
                  <div
                    className="audit-search-wrap"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '4px 8px 4px 10px',
                      borderRadius: 'var(--radius-full)',
                      border: '1px solid var(--outline-variant)',
                      background: 'var(--surface-low)',
                      minWidth: '170px',
                      maxWidth: '240px',
                      flex: 1,
                    }}
                  >
                    <Search size={12} style={{ color: 'var(--outline)', flexShrink: 0 }} />
                    <input
                      className="composer-input"
                      style={{ fontSize: '11.5px', minWidth: 0 }}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Пребарај фактура…"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: '18px', height: '18px' }}
                        onClick={() => setSearchQuery('')}
                        title="Исчисти пребарување"
                      >
                        <X size={11} />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {filteredInvoices.length === 0 ? (
                <div
                  style={{
                    padding: '30px 20px',
                    textAlign: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  <div style={{ fontSize: '13px', fontWeight: 600 }}>
                    {invoices.length === 0 ? 'Нема евидентирани фактури' : 'Нема фактури за избраниот филтер'}
                  </div>
                  {invoices.length === 0 && (
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingFile}
                    >
                      <Upload size={12} /> Прикачи фактура или CSV
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <table className="swiss-table desktop-table">
                    <thead>
                      <tr>
                        <th>Фактура</th>
                        <th>Добавувач</th>
                        <th>Датум</th>
                        <th className="right">Износ (МКД)</th>
                        <th className="right">Статус</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredInvoices.map((inv) => {
                        const isFlag = inv.status !== 'Потврдено';
                        const isSel = selectedInvoiceId === inv.id;
                        const displayAmount = !isFlag ? inv.revisedAmount : inv.amount;
                        const openInvoiceMenu = (e) => {
                          if (!onOpenContextMenu) return;
                          e.preventDefault();
                          e.stopPropagation();
                          const items = [
                            { label: 'Отвори детали и OCR', icon: FileText, onClick: () => onInspectScan(inv) },
                          ];
                          if (isFlag && onApproveRevision) {
                            items.push({
                              label: 'Потврди преглед',
                              icon: CheckCircle2,
                              onClick: () => onApproveRevision(inv.id),
                            });
                          }
                          items.push({
                            label: `Копирај број (${inv.id})`,
                            icon: Copy,
                            onClick: () => navigator.clipboard?.writeText(inv.id),
                          });
                          items.push({ divider: true });
                          items.push({
                            label: 'Избриши фактура',
                            icon: Trash2,
                            danger: true,
                            onClick: () => onDeleteInvoice?.(inv.id),
                          });
                          onOpenContextMenu(e, `${inv.id} · ${inv.vendor}`, items);
                        };
                        return (
                          <tr
                            key={inv.id}
                            className={`clickable ${isSel && isFlag ? 'selected-row' : ''}`}
                            onClick={() => {
                              setSelectedInvoiceId(inv.id);
                              onInspectScan(inv);
                            }}
                            onContextMenu={openInvoiceMenu}
                          >
                            <td className="mono" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                              {inv.id}
                            </td>
                            <td style={{ fontWeight: 500 }}>{inv.vendor}</td>
                            <td className="mono" style={{ fontSize: '11.5px', color: 'var(--outline)', whiteSpace: 'nowrap' }}>
                              {inv.date}
                            </td>
                            <td className="right tabular" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                              {formatMkd(displayAmount)}
                            </td>
                            <td className="right">
                              {isFlag ? (
                                <span className="pill pill-amber">
                                  <AlertTriangle size={11} />
                                  ДДВ проверка
                                </span>
                              ) : (
                                <span className="pill pill-emerald">Потврдено</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  <div className="mobile-card-list">
                    {filteredInvoices.map((inv) => {
                      const isFlag = inv.status !== 'Потврдено';
                      const isSel = selectedInvoiceId === inv.id;
                      const displayAmount = !isFlag ? inv.revisedAmount : inv.amount;
                      return (
                        <button
                          key={inv.id}
                          className={`mobile-list-row ${isSel && isFlag ? 'selected-row' : ''}`}
                          onClick={() => {
                            setSelectedInvoiceId(inv.id);
                            onInspectScan(inv);
                          }}
                          onContextMenu={(e) => {
                            if (!onOpenContextMenu) return;
                            e.preventDefault();
                            e.stopPropagation();
                            const items = [
                              { label: 'Отвори детали и OCR', icon: FileText, onClick: () => onInspectScan(inv) },
                            ];
                            if (isFlag && onApproveRevision) {
                              items.push({
                                label: 'Потврди преглед',
                                icon: CheckCircle2,
                                onClick: () => onApproveRevision(inv.id),
                              });
                            }
                            items.push({ divider: true });
                            items.push({
                              label: 'Избриши фактура',
                              icon: Trash2,
                              danger: true,
                              onClick: () => onDeleteInvoice?.(inv.id),
                            });
                            onOpenContextMenu(e, `${inv.id} · ${inv.vendor}`, items);
                          }}
                        >
                          <div className="mobile-list-row-top">
                            <span className="mono" style={{ fontSize: '11px', color: 'var(--outline)' }}>
                              <strong style={{ color: 'var(--on-surface)' }}>{inv.id}</strong> · {inv.date}
                            </span>
                            {isFlag ? (
                              <span className="pill pill-amber" style={{ fontSize: '10px', padding: '1px 7px' }}>
                                <AlertTriangle size={10} />
                                ДДВ проверка
                              </span>
                            ) : (
                              <span className="pill pill-emerald" style={{ fontSize: '10px', padding: '1px 7px' }}>
                                Потврдено
                              </span>
                            )}
                          </div>
                          <div className="mobile-list-row-bottom">
                            <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '3px' }}>
                              <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--on-surface)' }}>
                                {inv.vendor}
                              </span>
                              <span style={{ fontSize: '10.5px', color: 'var(--outline)' }}>
                                {inv.deptFull || DEPT_LABELS[inv.dept] || inv.dept}
                              </span>
                            </div>
                            <span
                              className="tabular"
                              style={{
                                fontSize: '13px',
                                fontWeight: 600,
                                whiteSpace: 'nowrap',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                            >
                              {formatMkd(displayAmount)} МКД
                              <ChevronRight size={13} style={{ color: 'var(--outline)' }} />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {latestInvoice && (
              <div className="card ocr-preview-card">
                <div className="ocr-thumb">
                  <div className="ocr-line" style={{ width: '65%' }} />
                  <div className="ocr-line" style={{ width: '90%' }} />
                  <div className={`ocr-line ${latestInvoice.status === 'Потврдено' ? 'emerald' : 'amber'}`} style={{ width: '100%' }} />
                  <div className="ocr-line" style={{ width: '75%' }} />
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '3px', flexWrap: 'wrap' }}>
                    <strong className="display" style={{ fontSize: '13px' }}>
                      Последен OCR запис · {latestInvoice.file}
                    </strong>
                    <span className="pill pill-emerald mono" style={{ fontSize: '10px', padding: '1px 6px' }}>
                      {latestInvoice.ocrConf}
                    </span>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--on-surface-variant)' }}>
                    {latestInvoice.reviewNote}
                  </div>
                </div>

                <button className="btn btn-sm" onClick={() => onInspectScan(latestInvoice)}>
                  Прегледај
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
