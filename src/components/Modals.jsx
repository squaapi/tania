import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  CheckCircle2,
  Copy,
  Check,
  Code2,
  Globe,
  ArrowUp,
  PlusCircle,
  FileText,
  Lock,
} from 'lucide-react';
import { formatMkd } from '../data/mockData';

export function NotAddedExtensionView({ extension, org, onEnable }) {
  return (
    <div className="main-area">
      <header className="topbar">
        <div className="topbar-left">
          <span className="topbar-title">{extension.label}</span>
          <span className="pill pill-amber">Not Added Yet</span>
        </div>
        <div className="topbar-right">
          <span className="pill-mono">{org.name}</span>
        </div>
      </header>

      <div className="not-added-wrap">
        <div className="not-added-card">
          <span className="pill pill-neutral mono">{extension.tier}</span>
          <h2 className="display" style={{ margin: 0, fontSize: '20px', fontWeight: 600 }}>
            {extension.label} hasn’t been added to {org.name} yet
          </h2>
          <p style={{ margin: 0, fontSize: '13px', color: 'var(--on-surface-variant)', lineHeight: '21px' }}>
            {extension.description}
          </p>
          <div
            style={{
              width: '100%',
              padding: '10px 12px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--surface-low)',
              border: '1px solid var(--outline-variant)',
              fontSize: '11.5px',
              color: 'var(--on-surface-variant)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            <ShieldCheck size={14} style={{ color: 'var(--emerald)' }} />
            Includes local hosting &amp; automatic gliner-ner PII Shield
          </div>
          <button
            className="btn btn-primary"
            style={{ marginTop: '4px', padding: '8px 18px' }}
            onClick={() => onEnable(extension.id)}
          >
            <PlusCircle size={14} />
            <span>
              {extension.id === 'customer-care'
                ? 'Enable Preview (Phase 2)'
                : `Add ${extension.label} to Workspace`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function OcrScanModal({ invoice, onClose, onApproveRevision }) {
  if (!invoice) return null;
  const isFlag = invoice.status === 'VAT Mismatch';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileText size={16} />
            <div>
              <div className="display" style={{ fontSize: '14.5px', fontWeight: 600 }}>
                OCR Source Inspection · {invoice.file}
              </div>
              <div className="mono" style={{ fontSize: '11px', color: 'var(--outline)' }}>
                paddleocr-v8 · {invoice.ocrConf} Confidence · {invoice.id}
              </div>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '10px',
              padding: '12px 14px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--surface-low)',
              border: '1px solid var(--outline-variant)',
            }}
          >
            <div>
              <div className="meta-label">Vendor</div>
              <div className="meta-val">{invoice.vendor}</div>
            </div>
            <div>
              <div className="meta-label">Extracted VAT</div>
              <div className="meta-val mono" style={{ color: isFlag ? 'var(--amber)' : 'var(--emerald)' }}>
                {isFlag ? `${invoice.vatRate}% (${formatMkd(invoice.vat)} MKD)` : `${invoice.expectedVatRate}% (${formatMkd(invoice.expectedVat)} MKD)`}
              </div>
            </div>
            <div>
              <div className="meta-label">Expected (DDV-Art.30)</div>
              <div className="meta-val mono" style={{ color: 'var(--emerald)' }}>
                {invoice.expectedVatRate}% ({formatMkd(invoice.expectedVat)} MKD)
              </div>
            </div>
          </div>

          {/* Simulated Macedonian Cyrillic OCR Bounding Box Sheet */}
          <div
            style={{
              border: '1px solid var(--outline-variant)',
              borderRadius: 'var(--radius-md)',
              padding: '16px',
              background: 'var(--background)',
              fontFamily: 'var(--font-mono)',
              fontSize: '11.5px',
              lineHeight: '22px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--outline)', fontSize: '10.5px' }}>
              <span>EXTRACTED MACEDONIAN CYRILLIC TEXT (PII MASKED)</span>
              <span>PAGE 1 / 2</span>
            </div>
            <div>01 | ИЗДАВАЧ: {invoice.vendor} · ЕДБ: <span className="pii-token">[TAX_ID_01]</span></div>
            <div>02 | СМЕТКА: <span className="pii-token">[IBAN_04]</span> · Датум: {invoice.date}</div>
            <div>03 | Основица (Услуги): {formatMkd(invoice.net)} MKD</div>
            <div
              style={{
                padding: '6px 8px',
                borderRadius: 'var(--radius-xs)',
                background: isFlag ? 'var(--amber-container)' : 'var(--emerald-container)',
                border: `1px solid ${isFlag ? 'var(--amber-border)' : 'var(--emerald-border)'}`,
                color: isFlag ? 'var(--on-amber-container)' : 'var(--on-emerald-container)',
              }}
            >
              04 | ДДВ {isFlag ? `${invoice.vatRate}%: ${formatMkd(invoice.vat)} MKD  ← MISMATCH (Expected ${invoice.expectedVatRate}% · ${formatMkd(invoice.expectedVat)} MKD)` : `${invoice.expectedVatRate}%: ${formatMkd(invoice.expectedVat)} MKD  ✓ VERIFIED`}
            </div>
            <div>
              05 | ВКУПНО: <strong>{formatMkd(isFlag ? invoice.amount : invoice.revisedAmount)} MKD</strong>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <span style={{ fontSize: '11.5px', color: 'var(--outline)' }}>
            AI review flag only — confirm final tax treatment with a licensed accountant
          </span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button className="btn" onClick={onClose}>
              Close
            </button>
            {isFlag && (
              <button
                className="btn btn-emerald"
                onClick={() => {
                  onApproveRevision(invoice.id);
                  onClose();
                }}
              >
                <CheckCircle2 size={13} /> Approve Review ({formatMkd(invoice.revisedAmount)} MKD)
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function FileInspectModal({ file, onClose }) {
  if (!file) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="display" style={{ fontSize: '14.5px', fontWeight: 600 }}>
              {file.name}
            </div>
            <div className="mono" style={{ fontSize: '11px', color: 'var(--outline)' }}>
              {file.meta} · Confidence {file.confidence}
            </div>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <p style={{ margin: 0, fontSize: '13px', color: 'var(--on-surface-variant)' }}>{file.summary}</p>
          {file.maskedEntities.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span className="pill pill-emerald">
                <ShieldCheck size={12} /> Masked PII Tokens
              </span>
              {file.maskedEntities.map((tok) => (
                <span key={tok} className="pii-token">
                  {tok}
                </span>
              ))}
            </div>
          )}
          <div className="code-block">
            {file.rawLines.map((row) => (
              <div
                key={row.line}
                style={{
                  padding: '3px 6px',
                  borderRadius: '4px',
                  background:
                    row.status === 'flag'
                      ? 'var(--amber-container)'
                      : row.status === 'masked'
                      ? 'var(--emerald-container)'
                      : 'transparent',
                  color:
                    row.status === 'flag'
                      ? 'var(--on-amber-container)'
                      : row.status === 'masked'
                      ? 'var(--on-emerald-container)'
                      : 'inherit',
                  marginBottom: '2px',
                }}
              >
                {row.line} | {row.text}
              </div>
            ))}
          </div>
        </div>

        <div className="modal-footer">
          <span className="mono" style={{ fontSize: '11px', color: 'var(--outline)' }}>
            Indexed in local SQLite workspace store (.stack-data)
          </span>
          <div style={{ display: 'flex', gap: '8px' }}>
            {file.hasDownload && (
              <a
                className="btn btn-sm"
                href={`/api/documents/${file.id}/anonymised`}
                style={{ textDecoration: 'none' }}
              >
                Download Anonymised TXT
              </a>
            )}
            <button className="btn btn-primary" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PiiAuditModal({ logs, onClose }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
            <ShieldCheck size={17} style={{ color: 'var(--emerald)' }} />
            <div>
              <div className="display" style={{ fontSize: '14.5px', fontWeight: 600 }}>
                PII Shield &amp; SQL Audit Trail
              </div>
              <div style={{ fontSize: '11.5px', color: 'var(--outline)' }}>
                Zero-PII-leak architecture · gliner-ner redaction &amp; read-only SELECT verification
              </div>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {logs.map((entry) => (
            <div
              key={entry.id}
              className="card"
              style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '8px' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span className="pill pill-neutral">{entry.extension}</span>
                  <span style={{ fontWeight: 600, fontSize: '12px' }}>{entry.actor}</span>
                </div>
                <span className="mono" style={{ fontSize: '11px', color: 'var(--outline)' }}>
                  {entry.time}
                </span>
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--on-surface-variant)' }}>{entry.action}</div>
              {entry.sql && <div className="code-block">{entry.sql}</div>}
            </div>
          ))}
        </div>

        <div className="modal-footer">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: 'var(--outline)' }}>
            <Lock size={12} /> Local VEZILKA hosting · gliner-ner PII Shield
          </span>
          <button className="btn btn-primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export function WebsiteWidgetModal({ org, onToggleConnect, onClose }) {
  const [copied, setCopied] = useState(false);
  const [widgetInput, setWidgetInput] = useState('');
  const [widgetMsgs, setWidgetMsgs] = useState([
    {
      role: 'bot',
      text: `Здраво! Јас сум асистентот на ${org.name}. Прашајте за фактури, ДДВ правила или поддршка.`,
      citation: 'DDV_Tax_Schedule_MK.xlsx · R14',
    },
  ]);

  const snippet = `<script src="https://team72--ajhak.reporun.finki.net.mk/widget.js" data-org="${org.id}" data-pii-shield="strict" defer></script>`;

  const handleCopy = () => {
    if (navigator.clipboard) navigator.clipboard.writeText(snippet).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleWidgetSend = (e) => {
    e.preventDefault();
    const q = widgetInput.trim();
    if (!q) return;
    const maskedEmail = q.replace(/\S+@\S+\.\S+/g, '[EMAIL_MASKED]');
    const reply =
      q.toLowerCase().includes('vat') || q.toLowerCase().includes('ддв') || q.includes('0418')
        ? 'Според DDV-Art.30, наменската ИТ инфраструктура подлежи на 5% ДДВ стапка. Ревизијата за INV-0418 изнесува 221,034 MKD.'
        : 'Проверено во споделената архива на организацијата. Вашите лични податоци се заштитени преку PII Shield.';

    setWidgetMsgs((prev) => [
      ...prev,
      { role: 'user', text: maskedEmail },
      { role: 'bot', text: reply, citation: 'Pelister_Cloud_SLA.pdf · §4.4' },
    ]);
    setWidgetInput('');
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: '800px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
            <Code2 size={16} />
            <div>
              <div className="display" style={{ fontSize: '14.5px', fontWeight: 600 }}>
                Website Chat Extension · 1-Line Embed
              </div>
              <div className="mono" style={{ fontSize: '11px', color: 'var(--outline)' }}>
                Target site: {org.siteDomain}
              </div>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            <div style={{ fontSize: '12.5px', color: 'var(--on-surface-variant)' }}>
              Paste this single script tag before <span className="mono">&lt;/body&gt;</span> on any existing site:
            </div>
            <button className="btn btn-sm" onClick={handleCopy}>
              {copied ? <Check size={12} style={{ color: 'var(--emerald)' }} /> : <Copy size={12} />}
              <span>{copied ? 'Copied' : 'Copy 1-Liner'}</span>
            </button>
          </div>
          <div className="code-block">{snippet}</div>

          {/* Interactive /demo-site Sandbox */}
          <div className="demo-site-frame">
            <div className="demo-site-browser-bar">
              <Globe size={12} />
              <span>https://{org.siteDomain}/billing-support</span>
              <span style={{ marginLeft: 'auto' }} className={`pill ${org.widgetConnected ? 'pill-emerald' : 'pill-amber'}`}>
                {org.widgetConnected ? 'Widget Active' : 'Not Connected to Site'}
              </span>
            </div>

            <div style={{ padding: '22px', maxWidth: '380px' }}>
              <div className="pill-mono" style={{ display: 'inline-block', marginBottom: '10px' }}>
                EXISTING CLIENT WEBSITE PREVIEW
              </div>
              <h3 className="display" style={{ margin: '0 0 8px', fontSize: '18px' }}>
                {org.name} — Client Portal
              </h3>
              <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--on-surface-variant)', lineHeight: '19px' }}>
                This sandbox simulates your existing website with the 1-line Chat Extension embedded in a Shadow DOM drawer—grounded directly in your workspace files with zero external API calls.
              </p>
              {!org.widgetConnected && (
                <button className="btn btn-primary" style={{ marginTop: '14px' }} onClick={onToggleConnect}>
                  Connect Widget to {org.siteDomain}
                </button>
              )}
            </div>

            {org.widgetConnected && (
              <div className="floating-widget">
                <div
                  style={{
                    padding: '10px 12px',
                    borderBottom: '1px solid var(--outline-variant)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <span className="brand-mark brand-mark-sm">T</span>
                    <span className="display" style={{ fontSize: '12px', fontWeight: 600 }}>
                      {org.name} AI
                    </span>
                  </div>
                  <span className="pill pill-emerald" style={{ fontSize: '9.5px', padding: '1px 6px' }}>
                    PII Shield
                  </span>
                </div>

                <div style={{ padding: '10px 12px', maxHeight: '175px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {widgetMsgs.map((m, i) => (
                    <div
                      key={i}
                      style={{
                        alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                        background: m.role === 'user' ? 'var(--primary)' : 'var(--surface-low)',
                        color: m.role === 'user' ? 'var(--on-primary)' : 'var(--on-surface)',
                        padding: '7px 10px',
                        borderRadius: '8px',
                        fontSize: '11.5px',
                        lineHeight: '16px',
                        maxWidth: '90%',
                      }}
                    >
                      <div>{m.text}</div>
                      {m.citation && (
                        <div className="mono" style={{ fontSize: '9.5px', opacity: 0.72, marginTop: '4px' }}>
                          Source: {m.citation}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handleWidgetSend}
                  style={{
                    display: 'flex',
                    gap: '6px',
                    padding: '8px',
                    borderTop: '1px solid var(--outline-variant)',
                    background: 'var(--surface-lowest)',
                  }}
                >
                  <input
                    className="composer-input"
                    style={{ fontSize: '11.5px', padding: '0 6px' }}
                    value={widgetInput}
                    onChange={(e) => setWidgetInput(e.target.value)}
                    placeholder="Прашај за ДДВ или фактура..."
                  />
                  <button type="submit" className="send-btn" style={{ width: '26px', height: '26px' }}>
                    <ArrowUp size={13} />
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-sm" onClick={onToggleConnect}>
            {org.widgetConnected ? 'Disconnect from Site' : 'Connect to Site'}
          </button>
          <button className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

export function CreateOrgModal({ onCreate, onClose }) {
  const [name, setName] = useState('');
  const [domain, setDomain] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate(name.trim(), domain.trim() || 'company.mk');
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal-card" style={{ maxWidth: '440px' }} onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <div className="modal-header">
          <div className="display" style={{ fontSize: '15px', fontWeight: 600 }}>
            Create Organization Workspace
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="modal-body">
          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 500 }}>
            Organization Name
            <input
              className="composer-box"
              style={{ width: '100%', padding: '9px 12px' }}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Alkaloid Finance Ops AD"
              autoFocus
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 500 }}>
            Existing Website Domain (for 1-Line Chat Embed)
            <input
              className="composer-box"
              style={{ width: '100%', padding: '9px 12px' }}
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="e.g., portal.alkaloid.com.mk"
            />
          </label>
          <div style={{ fontSize: '11.5px', color: 'var(--outline)' }}>
            New workspaces start with <strong>Dashboard</strong> enabled so you can demo adding extensions on demand.
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            Create Workspace
          </button>
        </div>
      </form>
    </div>
  );
}
