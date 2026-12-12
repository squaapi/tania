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
  CheckCircle2,
  Search,
  CheckSquare,
  Square,
  Clock,
} from 'lucide-react';
import { formatMkd } from '../data/config';
import { SpendTimelineChart, CategoryBarsChart } from './Charts';

const QUICK_PROMPTS = [
  'Сумирај ги сите прикачени документи со цитати',
  'Направи SELECT SQL преглед на фактурите по категорија',
  'Кои фактури имаат ознака за ДДВ проверка?',
  'Прикажи ги вкупните трошоци и ДДВ во МКД',
];

export default function AuditView({
  invoices,
  files,
  syncedTasks,
  auditLogs,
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
  onClearChat,
  onUploadFile,
  onApproveRevision,
  onToggleTask,
  onInspectScan,
  onInspectFile,
  onInspectFileByName,
  onOpenPiiAudit,
  onExportCsv,
}) {
  const [input, setInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(null);
  const fileInputRef = useRef(null);
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sendingChat]);

  const totalPayables = metrics?.totalPayables ?? 0;
  const reconciledVat = metrics?.reconciledVat ?? 0;
  const pendingAudit = metrics?.pendingAudit ?? 0;
  const openFlags = metrics?.openFlags ?? 0;
  const totalDocs = metrics?.totalDocumentsCount ?? 0;
  const timeline = metrics?.timeline ?? [];

  const flaggedInvoices = invoices.filter((inv) => inv.status !== 'Потврдено');
  const verifiedInvoicesCount = invoices.length - flaggedInvoices.length;
  const openTasksCount = (syncedTasks || []).filter((t) => !t.done).length;

  const cats = metrics?.categories ?? { CLOUD: 0, LOGIS: 0, LEGAL: 0, UTIL: 0, OTHER: 0 };
  const categories = [
    { dept: 'CLOUD', short: 'ИТ', label: 'ИТ и Облак', amount: cats.CLOUD || 0, color: 'var(--primary)' },
    { dept: 'LOGIS', short: 'ЛОГ', label: 'Логистика', amount: cats.LOGIS || 0, color: 'var(--secondary)' },
    { dept: 'LEGAL', short: 'ПРАВ', label: 'Правни услуги', amount: cats.LEGAL || 0, color: 'var(--outline)' },
    { dept: 'UTIL', short: 'ЕНЕР', label: 'Енергија и Режии', amount: cats.UTIL || 0, color: 'var(--amber)' },
    { dept: 'OTHER', short: 'ОСТ', label: 'Останато', amount: cats.OTHER || 0, color: 'var(--emerald)' },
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

      <div className="split-workspace">
        {/* Централен панел: Разговор за ревизија */}
        <section className="audit-center">
          <header className="topbar" style={{ padding: '0 18px' }}>
            <div className="topbar-left">
              <span className="topbar-title">Ревизија на документи и ДДВ</span>
            </div>
            <div className="topbar-right">
              {messages.length > 0 && (
                <button className="icon-btn" onClick={onClearChat} title="Исчисти историја на разговор">
                  <Trash2 size={14} />
                </button>
              )}
              <button className="shield-pill" onClick={onOpenPiiAudit}>
                <ShieldCheck size={14} />
                <span>PII Заштита · gliner-ner</span>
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
                  <span className="brand-mark brand-mark-sm">T</span>
                  <span className="ai-turn-name">Tania · Ревизија</span>
                  <span className="pill pill-emerald" style={{ fontSize: '10.5px' }}>
                    {backendLive ? 'qwen4-13 Подготвено' : 'Локално'}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '13px', lineHeight: '20px', color: 'var(--on-surface-variant)' }}>
                  Прикачете скенирана фактура (<span className="mono">.png/.jpg/.pdf</span>) или табела (
                  <span className="mono">.csv/.txt</span>) за автоматски македонски OCR,{' '}
                  <span className="mono">gliner-ner</span> анонимизација на лични податоци и индексирање во SQLite.
                  Имињата на фирмите и датумите остануваат зачувани.
                </p>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', paddingTop: '4px' }}>
                  <button
                    className="btn btn-sm btn-primary"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingFile}
                  >
                    <Upload size={12} />
                    <span>Прикачи прв документ / фактура</span>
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
                      <span className="brand-mark brand-mark-sm">T</span>
                      <span className="ai-turn-name">Tania</span>
                      <span className="ai-turn-sub">Ревизија · qwen4-13</span>
                      {msg.maskedCount > 0 && (
                        <span className="pill pill-emerald mono" style={{ fontSize: '10px', padding: '1px 6px' }}>
                          {msg.maskedCount} PII маскирани
                        </span>
                      )}
                    </div>

                    <div className="ai-body" style={{ whiteSpace: 'pre-wrap' }}>
                      {msg.text}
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
                                {msg.sqlResult.rows.slice(0, 8).map((row, rIdx) => (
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
                  <span className="brand-mark brand-mark-sm">T</span>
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
                title="Прикачи скенирана фактура, PDF или CSV"
              >
                {uploadingFile ? <Loader2 size={14} className="spin" /> : <Paperclip size={15} />}
              </button>
              <input
                className="composer-input"
                value={input}
                disabled={sendingChat}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Прашај ја Tania за документи, ДДВ проверка или SQL…"
              />
              <button type="submit" className="send-btn" disabled={sendingChat} title="Испрати прашање">
                {sendingChat ? <Loader2 size={14} className="spin" /> : <ArrowUp size={15} />}
              </button>
            </div>
          </form>
        </section>

        {/* Десен панел: Бизнис Табла и Тековни ставки */}
        <section className="audit-right">
          <header className="topbar" style={{ padding: '0 20px' }}>
            <div className="topbar-left">
              <LayoutGrid size={15} style={{ color: 'var(--on-surface)' }} />
              <span className="topbar-title">Бизнис Табла</span>
              <span className="pill-mono">МКД</span>
              {(activeDept || statusFilter !== 'ALL') && (
                <button
                  className="pill pill-amber"
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setActiveDept(null);
                    setStatusFilter('ALL');
                  }}
                >
                  Филтер: {activeDept || statusFilter} ×
                </button>
              )}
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
            {/* 4 KPI картички */}
            <div className="mini-kpi-grid">
              <div className="card mini-kpi">
                <div className="kpi-top">
                  <span className="kpi-label" style={{ fontSize: '11px' }}>
                    Вкупно обврски
                  </span>
                </div>
                <div className="mini-kpi-val tabular">
                  {formatMkd(totalPayables)} <span style={{ fontSize: '12px' }}>МКД</span>
                </div>
              </div>

              <div className="card mini-kpi">
                <div className="kpi-top">
                  <span className="kpi-label" style={{ fontSize: '11px' }}>
                    Пресметан ДДВ
                  </span>
                </div>
                <div className="mini-kpi-val tabular">{formatMkd(reconciledVat)} МКД</div>
              </div>

              <div className="card mini-kpi">
                <div className="kpi-top">
                  <span className="kpi-label" style={{ fontSize: '11px' }}>
                    За проверка
                  </span>
                  <span className={`pill ${openFlags > 0 ? 'pill-amber' : 'pill-emerald'}`} style={{ fontSize: '10px', padding: '1px 6px' }}>
                    {openFlags} ознаки
                  </span>
                </div>
                <div className="mini-kpi-val tabular">{formatMkd(pendingAudit)} МКД</div>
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

            {/* Тековни ставки за преглед: Сите отворени ДДВ ознаки + Синхронизирани задачи од Транскрипција */}
            {(flaggedInvoices.length > 0 || (syncedTasks && syncedTasks.length > 0)) && (
              <div className="card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <div className="card-title" style={{ fontSize: '13.5px' }}>
                    Тековни ставки за акција
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    {flaggedInvoices.length > 0 && (
                      <span className="pill pill-amber mono">{flaggedInvoices.length} ДДВ ознаки</span>
                    )}
                    {openTasksCount > 0 && (
                      <span className="pill pill-neutral mono">{openTasksCount} задачи од состаноци</span>
                    )}
                  </div>
                </div>

                {/* Отворени ДДВ ознаки */}
                {flaggedInvoices.map((inv) => (
                  <div
                    key={`flag-${inv.id}`}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--amber-container)',
                      border: '1px solid var(--amber-border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: '200px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                        <AlertTriangle size={13} style={{ color: 'var(--amber)', flexShrink: 0 }} />
                        <span className="mono" style={{ fontWeight: 600, fontSize: '12px' }}>
                          {inv.id}
                        </span>
                        <span style={{ fontWeight: 600, fontSize: '12px' }}>{inv.vendor}</span>
                        <span className="mono" style={{ fontSize: '11px', color: 'var(--on-amber-container)' }}>
                          Разлика: {formatMkd(inv.variance)} МКД
                        </span>
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--on-surface-variant)' }}>
                        {inv.reviewNote}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                      <button className="btn btn-sm" onClick={() => onInspectScan(inv)}>
                        Детали
                      </button>
                      <button className="btn btn-sm btn-emerald" onClick={() => onApproveRevision(inv.id)}>
                        <CheckCircle2 size={12} /> Потврди
                      </button>
                    </div>
                  </div>
                ))}

                {/* Синхронизирани задачи од Транскрипција */}
                {(syncedTasks || []).map((task) => (
                  <button
                    key={`${task.recId}-${task.id}`}
                    onClick={() => onToggleTask(task.recId, task.id)}
                    style={{
                      padding: '9px 12px',
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--surface-low)',
                      border: '1px solid var(--outline-variant)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      cursor: 'pointer',
                      textAlign: 'left',
                      opacity: task.done ? 0.62 : 1,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      {task.done ? (
                        <CheckSquare size={14} style={{ color: 'var(--emerald)', flexShrink: 0 }} />
                      ) : (
                        <Square size={14} style={{ color: 'var(--outline)', flexShrink: 0 }} />
                      )}
                      <span
                        style={{
                          fontSize: '12px',
                          fontWeight: 500,
                          textDecoration: task.done ? 'line-through' : 'none',
                        }}
                      >
                        {task.label}
                      </span>
                    </div>
                    <span className="mono" style={{ fontSize: '10.5px', color: 'var(--outline)', flexShrink: 0 }}>
                      {task.recId}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Графикони */}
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
                <SpendTimelineChart data={timeline} />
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

            {/* Табела со фактури + Филтри и Пребарување */}
            <div className="card" style={{ overflow: 'hidden' }}>
              <div
                style={{
                  padding: '12px 14px',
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
                    ДДВ проверка ({flaggedInvoices.length})
                  </button>
                  <button
                    className={`filter-pill ${statusFilter === 'VERIFIED' ? 'active' : ''}`}
                    onClick={() => setStatusFilter('VERIFIED')}
                  >
                    Потврдено ({verifiedInvoicesCount})
                  </button>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '4px 10px',
                    borderRadius: 'var(--radius-full)',
                    border: '1px solid var(--outline-variant)',
                    background: 'var(--surface-low)',
                    minWidth: '190px',
                  }}
                >
                  <Search size={12} style={{ color: 'var(--outline)' }} />
                  <input
                    className="composer-input"
                    style={{ fontSize: '11.5px' }}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Пребарај добавувач / фактура…"
                  />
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
                <table className="swiss-table">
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
                            {formatMkd(displayAmount)} МКД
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
              )}
            </div>

            {/* Последни OCR документи & Тековни активности */}
            <div className="audit-charts-grid">
              <div className="card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div className="card-title" style={{ fontSize: '13px' }}>
                    Последни OCR документи
                  </div>
                  <span className="mono" style={{ fontSize: '10.5px', color: 'var(--outline)' }}>
                    {(files || []).length} вкупно
                  </span>
                </div>
                {!files || files.length === 0 ? (
                  <div style={{ fontSize: '12px', color: 'var(--outline)', padding: '8px 0' }}>
                    Нема прикачени документи.
                  </div>
                ) : (
                  files.slice(0, 5).map((doc) => (
                    <button
                      key={doc.id}
                      onClick={() => onInspectFile(doc)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        padding: '8px 10px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--outline-variant)',
                        background: 'var(--surface-low)',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '12px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {doc.name}
                        </div>
                        <div className="mono" style={{ fontSize: '10px', color: 'var(--outline)' }}>
                          {doc.meta} · {doc.maskedEntities?.length || 0} PII
                        </div>
                      </div>
                      <span className="pill pill-emerald" style={{ fontSize: '10px', padding: '1px 6px' }}>
                        Прегледај
                      </span>
                    </button>
                  ))
                )}
              </div>

              <div className="card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div className="card-title" style={{ fontSize: '13px' }}>
                    Тековни активности
                  </div>
                  <button className="btn btn-sm" style={{ padding: '2px 8px', fontSize: '10.5px' }} onClick={onOpenPiiAudit}>
                    Цел дневник
                  </button>
                </div>
                {!auditLogs || auditLogs.length === 0 ? (
                  <div style={{ fontSize: '12px', color: 'var(--outline)', padding: '8px 0' }}>
                    Нема евидентирани активности.
                  </div>
                ) : (
                  auditLogs.slice(0, 5).map((log) => (
                    <div
                      key={log.id}
                      style={{
                        padding: '7px 9px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--outline-variant)',
                        background: 'var(--surface-low)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '3px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '10.5px' }}>
                        <span style={{ fontWeight: 600 }}>{log.extension} · {log.actor}</span>
                        <span className="mono" style={{ color: 'var(--outline)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <Clock size={10} /> {log.time}
                        </span>
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--on-surface-variant)', lineHeight: '16px' }}>
                        {log.action}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
