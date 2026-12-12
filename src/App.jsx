import React, { useState, useEffect } from 'react';
import { CheckCircle2 } from 'lucide-react';
import {
  ORGANIZATIONS,
  TEAM_MEMBERS,
  EXTENSIONS_META,
  SHARED_FILES,
  INITIAL_INVOICES,
  INITIAL_TICKETS,
  INITIAL_RECORDINGS,
  INITIAL_AUDIT_LOG,
  formatMkd,
} from './data/mockData';
import Sidebar from './components/Sidebar';
import DashboardView from './components/DashboardView';
import AuditView from './components/AuditView';
import CustomerCareView from './components/CustomerCareView';
import TranscribeView from './components/TranscribeView';
import {
  NotAddedExtensionView,
  OcrScanModal,
  FileInspectModal,
  PiiAuditModal,
  WebsiteWidgetModal,
  CreateOrgModal,
} from './components/Modals';

function downloadTextFile(filename, content, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const INITIAL_AUDIT_MESSAGES = [
  {
    id: 'init-user',
    role: 'user',
    author: 'Elena K.',
    time: '12:28',
    text: 'Reconcile Q4 Skopje supplier invoices in MKD against the DDV tax schedule and flag any VAT discrepancies.',
  },
  {
    id: 'init-ai',
    role: 'assistant',
    showExceptionCard: true,
    citations: ['INV-2026-0418.pdf', 'DDV_Tax_Schedule_MK.xlsx', 'Supplier_Ledger_2026.csv'],
  },
];

export default function App() {
  const [theme, setTheme] = useState('light');
  const [backendLive, setBackendLive] = useState(false);
  const [orgs, setOrgs] = useState(ORGANIZATIONS);
  const [activeOrgId, setActiveOrgId] = useState(ORGANIZATIONS[0].id);
  const [activeMemberId, setActiveMemberId] = useState(TEAM_MEMBERS[0].id);
  const [activeExt, setActiveExt] = useState('dashboard');

  const [files, setFiles] = useState(SHARED_FILES);
  const [invoices, setInvoices] = useState(INITIAL_INVOICES);
  const [metrics, setMetrics] = useState(null);
  const [auditMessages, setAuditMessages] = useState(INITIAL_AUDIT_MESSAGES);
  const [tickets, setTickets] = useState(INITIAL_TICKETS);
  const [selectedTicketId, setSelectedTicketId] = useState(INITIAL_TICKETS[0].id);
  const [recordings, setRecordings] = useState(INITIAL_RECORDINGS);
  const [selectedRecId, setSelectedRecId] = useState(INITIAL_RECORDINGS[0].id);
  const [auditLogs, setAuditLogs] = useState(INITIAL_AUDIT_LOG);

  const [sendingChat, setSendingChat] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [activeDept, setActiveDept] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [ocrModalInvoice, setOcrModalInvoice] = useState(null);
  const [inspectFile, setInspectFile] = useState(null);
  const [piiModalOpen, setPiiModalOpen] = useState(false);
  const [widgetModalOpen, setWidgetModalOpen] = useState(false);
  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const applyServerState = (state) => {
    if (!state) return;
    if (Array.isArray(state.documents)) setFiles(state.documents);
    if (Array.isArray(state.invoices)) setInvoices(state.invoices);
    if (Array.isArray(state.auditLogs)) setAuditLogs(state.auditLogs);
    if (Array.isArray(state.recordings) && state.recordings.length > 0) setRecordings(state.recordings);
    if (state.metrics) setMetrics(state.metrics);
  };

  // Load live backend state if FastAPI server is running
  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      try {
        const hRes = await fetch('/api/health');
        if (!hRes.ok) return;
        const health = await hRes.json();
        if (cancelled) return;
        setBackendLive(Boolean(health.litellm_configured));
        const sRes = await fetch(`/api/state?org_id=${encodeURIComponent(activeOrgId)}`);
        if (sRes.ok) {
          const data = await sRes.json();
          if (!cancelled) applyServerState(data);
        }
      } catch {
        if (!cancelled) setBackendLive(false);
      }
    }
    bootstrap();
    return () => {
      cancelled = true;
    };
  }, [activeOrgId]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3400);
  };

  const activeOrg = orgs.find((o) => o.id === activeOrgId) || orgs[0];
  const activeMember = TEAM_MEMBERS.find((m) => m.id === activeMemberId) || TEAM_MEMBERS[0];
  const activeExtMeta = EXTENSIONS_META.find((e) => e.id === activeExt) || EXTENSIONS_META[0];
  const isExtEnabled = activeOrg.enabledExtensions.includes(activeExt);

  const handleEnableExtension = (extId) => {
    setOrgs((prev) =>
      prev.map((o) =>
        o.id === activeOrg.id && !o.enabledExtensions.includes(extId)
          ? { ...o, enabledExtensions: [...o.enabledExtensions, extId] }
          : o
      )
    );
    const meta = EXTENSIONS_META.find((e) => e.id === extId);
    showToast(`${meta?.label || extId} enabled for ${activeOrg.name}`);
  };

  const handleCreateOrg = (name, domain) => {
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `org-${Date.now()}`;
    const newOrg = {
      id,
      name,
      subtitle: 'Custom Workspace · MK-SKP',
      region: 'MK-SKP',
      enabledExtensions: ['dashboard', 'audit'],
      widgetConnected: false,
      siteDomain: domain,
    };
    setOrgs((prev) => [...prev, newOrg]);
    setActiveOrgId(id);
    setActiveExt('dashboard');
    showToast(`Created organization "${name}"`);
  };

  const handleToggleWidgetConnect = () => {
    setOrgs((prev) =>
      prev.map((o) => (o.id === activeOrg.id ? { ...o, widgetConnected: !o.widgetConnected } : o))
    );
  };

  const handleApproveRevision = async (invoiceId = 'INV-0418') => {
    if (backendLive) {
      try {
        const res = await fetch(`/api/invoices/${encodeURIComponent(invoiceId)}/approve`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ org_id: activeOrg.id, actor: activeMember.name }),
        });
        if (res.ok) {
          const data = await res.json();
          applyServerState(data.state);
          showToast(`${invoiceId} approved & synced to Dashboard`);
          return;
        }
      } catch {
        // Fallback below
      }
    }
    setInvoices((prev) =>
      prev.map((i) =>
        i.id === invoiceId ? { ...i, status: 'Verified', vatRate: i.expectedVatRate, vat: i.expectedVat, variance: 0 } : i
      )
    );
    showToast(`${invoiceId} approved`);
  };

  const handleAuditSendMessage = async (text) => {
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const authorShort = `${activeMember.name.split(' ')[0]} ${activeMember.name.split(' ')[1]?.[0] || ''}.`;

    setAuditMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', author: authorShort, time, text },
    ]);

    if (backendLive) {
      setSendingChat(true);
      try {
        const history = auditMessages
          .filter((m) => m.text)
          .slice(-4)
          .map((m) => ({ role: m.role, content: m.text }));
        const res = await fetch('/api/audit/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            org_id: activeOrg.id,
            actor: activeMember.name,
            message: text,
            history,
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (data.filterDept) setActiveDept(data.filterDept);
        if (data.filterStatus) setStatusFilter(data.filterStatus);
        applyServerState(data.state);
        setAuditMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: data.answer,
            sql: data.sql,
            sqlResult: data.sqlResult,
            citations: data.citations || [],
            maskedCount: data.maskedEntities?.length || 0,
          },
        ]);
      } catch (err) {
        setAuditMessages((prev) => [
          ...prev,
          {
            id: `a-err-${Date.now()}`,
            role: 'assistant',
            text: `Live VEZILKA call failed (${err.message}). Check backend logs or retry.`,
          },
        ]);
      } finally {
        setSendingChat(false);
      }
      return;
    }

    // Offline fallback
    setAuditMessages((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: 'Backend offline preview mode — start FastAPI (`uvicorn backend.main:app`) to query live qwen4-13 + gliner-ner.',
        citations: ['Supplier_Ledger_2026.csv', 'DDV_Tax_Schedule_MK.xlsx'],
      },
    ]);
  };

  const handleUploadFile = async (file) => {
    setUploadingFile(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('org_id', activeOrg.id);
      form.append('actor', activeMember.name);
      form.append('extract_invoice', 'true');
      const res = await fetch('/api/documents/upload', { method: 'POST', body: form });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `HTTP ${res.status}`);
      }
      const data = await res.json();
      applyServerState(data.state);
      const extra = data.createdInvoiceId ? ` · Added ${data.createdInvoiceId} to Business Table` : '';
      showToast(`Indexed ${file.name} (${data.ocrEngine}, ${data.maskedCount} PII masked)${extra}`);
    } catch (err) {
      showToast(`Upload failed: ${err.message}`);
    } finally {
      setUploadingFile(false);
    }
  };

  const handleUploadAudio = async (file) => {
    setUploadingAudio(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('org_id', activeOrg.id);
      form.append('actor', activeMember.name);
      const res = await fetch('/api/transcribe/upload', { method: 'POST', body: form });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `HTTP ${res.status}`);
      }
      const data = await res.json();
      applyServerState(data.state);
      if (data.recordingId) setSelectedRecId(data.recordingId);
      showToast(`Saved ${data.savedFile} (Whisper + role attribution)`);
    } catch (err) {
      showToast(`Transcription failed: ${err.message}`);
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleInsertTicketReply = (ticketId, text) => {
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              messages: [
                ...t.messages,
                {
                  id: `reply-${Date.now()}`,
                  sender: 'agent',
                  author: activeMember.name,
                  org: activeOrg.name,
                  initials: activeMember.initials,
                  time,
                  text,
                },
              ],
            }
          : t
      )
    );
    showToast(`Reply posted on ${ticketId}`);
  };

  const handleResolveTicket = (ticketId) => {
    setTickets((prev) => prev.map((t) => (t.id === ticketId ? { ...t, resolved: !t.resolved } : t)));
  };

  const handleEscalateTicket = (ticketId) => {
    setTickets((prev) => prev.map((t) => (t.id === ticketId ? { ...t, escalated: true, priority: 'High' } : t)));
  };

  const handleSendRecToAudit = (rec) => {
    setAuditMessages((prev) => [
      ...prev,
      {
        id: `rec-sync-${Date.now()}`,
        role: 'assistant',
        text: `Synced ${rec.id} (${rec.title}): ${rec.actions.length} action item(s) with ${rec.maskedCount} PII tokens masked.`,
        citations: ['INV-2026-0418.pdf'],
      },
    ]);
    setActiveExt('audit');
    showToast(`${rec.id} synced to Audit`);
  };

  const handleInspectFileByName = (citationLabel) => {
    const baseName = String(citationLabel).split(' · ')[0].trim();
    const match = files.find((f) => f.name === baseName) || files[0];
    setInspectFile(match);
  };

  const handleExportCsv = () => {
    if (backendLive) {
      window.location.href = `/api/invoices/export.csv?org_id=${encodeURIComponent(activeOrg.id)}`;
      return;
    }
    const header = 'invoice_id,vendor,department,date,net_mkd,vat_rate,vat_mkd,amount_mkd,status\n';
    const rows = invoices
      .map((i) => `${i.id},"${i.vendor}",${i.dept},${i.date},${i.net},${i.vatRate}%,${i.vat},${i.amount},${i.status}`)
      .join('\n');
    downloadTextFile('tania_business_table_q4_2026.csv', header + rows, 'text/csv;charset=utf-8');
  };

  const handleExportReport = () => {
    const spend = metrics?.operatingSpend ?? 1482900;
    const profit = metrics?.netProfit ?? 1940500;
    const content = [
      `TANIA — Q4 2026 EXECUTIVE REPORT (${activeOrg.name})`,
      `Generated: Sat, 12 Dec 2026 · Prepared for: ${activeMember.name}`,
      `------------------------------------------------------------`,
      `Gross Revenue:   4,820,000 MKD`,
      `Operating Spend: ${formatMkd(spend)} MKD`,
      `Net Profit:      ${formatMkd(profit)} MKD`,
      `Note: Automated VAT flags are internal review indicators only.`,
    ].join('\n');
    downloadTextFile('tania_q4_2026_report.txt', content);
    showToast('Downloaded Q4 Executive Report');
  };

  const handleExportRecTxt = (rec) => {
    if (backendLive && rec.savedFile) {
      window.location.href = `/api/transcribe/${encodeURIComponent(rec.id)}/download`;
      return;
    }
    const lines = [
      `${rec.id} — ${rec.title} (${rec.langs})`,
      ...rec.turns.map((t) => `[${t.time}] ${t.speaker} (${t.role || ''}): ${t.text}`),
    ];
    downloadTextFile(`${rec.id.toLowerCase()}_transcript.txt`, lines.join('\n'));
  };

  return (
    <div className="app-shell">
      <Sidebar
        orgs={orgs}
        activeOrg={activeOrg}
        onSelectOrg={(id) => setActiveOrgId(id)}
        onOpenCreateOrg={() => setCreateOrgOpen(true)}
        activeExt={activeExt}
        onSelectExt={setActiveExt}
        files={files}
        onInspectFile={setInspectFile}
        onUploadFile={handleUploadFile}
        uploadingFile={uploadingFile}
        members={TEAM_MEMBERS}
        activeMember={activeMember}
        onSelectMember={setActiveMemberId}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        backendLive={backendLive}
      />

      {!isExtEnabled ? (
        <NotAddedExtensionView
          extension={activeExtMeta}
          org={activeOrg}
          onEnable={handleEnableExtension}
        />
      ) : activeExt === 'dashboard' ? (
        <DashboardView
          activeMember={activeMember}
          invoices={invoices}
          metrics={metrics}
          backendLive={backendLive}
          onOpenPiiAudit={() => setPiiModalOpen(true)}
          onExportReport={handleExportReport}
          onGoToAudit={() => setActiveExt('audit')}
        />
      ) : activeExt === 'audit' ? (
        <AuditView
          activeMember={activeMember}
          invoices={invoices}
          metrics={metrics}
          messages={auditMessages}
          sendingChat={sendingChat}
          uploadingFile={uploadingFile}
          backendLive={backendLive}
          activeDept={activeDept}
          setActiveDept={setActiveDept}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          onSendMessage={handleAuditSendMessage}
          onUploadFile={handleUploadFile}
          onApproveRevision={handleApproveRevision}
          onInspectScan={setOcrModalInvoice}
          onInspectFileByName={handleInspectFileByName}
          onOpenPiiAudit={() => setPiiModalOpen(true)}
          onExportCsv={handleExportCsv}
        />
      ) : activeExt === 'customer-care' ? (
        <CustomerCareView
          activeOrg={activeOrg}
          tickets={tickets}
          selectedTicketId={selectedTicketId}
          onSelectTicket={setSelectedTicketId}
          onInsertReply={handleInsertTicketReply}
          onResolveTicket={handleResolveTicket}
          onEscalateTicket={handleEscalateTicket}
          onOpenPiiAudit={() => setPiiModalOpen(true)}
          onInspectFileByName={handleInspectFileByName}
          onJumpToAudit={() => setActiveExt('audit')}
          onOpenWidgetModal={() => setWidgetModalOpen(true)}
        />
      ) : (
        <TranscribeView
          recordings={recordings}
          selectedRecId={selectedRecId}
          onSelectRec={setSelectedRecId}
          onUploadAudio={handleUploadAudio}
          uploadingAudio={uploadingAudio}
          onExportTxt={handleExportRecTxt}
          onSendToAudit={handleSendRecToAudit}
          onActionNavigate={(act) => {
            if (act.ticketId) setSelectedTicketId(act.ticketId);
            setActiveExt(act.targetExt);
          }}
          onOpenPiiAudit={() => setPiiModalOpen(true)}
        />
      )}

      <OcrScanModal
        invoice={ocrModalInvoice}
        onClose={() => setOcrModalInvoice(null)}
        onApproveRevision={handleApproveRevision}
      />
      <FileInspectModal file={inspectFile} onClose={() => setInspectFile(null)} />
      {piiModalOpen && <PiiAuditModal logs={auditLogs} onClose={() => setPiiModalOpen(false)} />}
      {widgetModalOpen && (
        <WebsiteWidgetModal
          org={activeOrg}
          onToggleConnect={handleToggleWidgetConnect}
          onClose={() => setWidgetModalOpen(false)}
        />
      )}
      {createOrgOpen && <CreateOrgModal onCreate={handleCreateOrg} onClose={() => setCreateOrgOpen(false)} />}

      {toast && (
        <div className="toast">
          <CheckCircle2 size={14} style={{ color: 'var(--emerald)' }} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
