import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  CheckCircle2,
  PlusCircle,
  FileText,
  Lock,
  Download,
  Trash2,
  AlertTriangle,
  XCircle,
  BadgeCheck,
  Settings,
  Sun,
  Moon,
  Volume2,
} from 'lucide-react';
import { formatMkd, DEPT_LABELS, pluralMk } from '../data/config';

export function NotAddedExtensionView({ extension, org, onEnable }) {
  const isPhase2 = extension.id === 'customer-care';
  return (
    <div className="main-area">
      <header className="topbar desktop-only-topbar">
        <div className="topbar-left">
          <span className="topbar-title">{extension.label}</span>
          <span className={`pill ${isPhase2 ? 'pill-neutral' : 'pill-amber'}`}>
            {isPhase2 ? 'Фаза 2' : 'Не е додадена'}
          </span>
        </div>
        <div className="topbar-right">
          <span className="pill-mono">{org.name}</span>
        </div>
      </header>

      <div className="not-added-wrap">
        <div className="not-added-card">
          <span className="pill pill-neutral mono">{extension.tier}</span>
          <h2 className="display" style={{ margin: 0, fontSize: '20px', fontWeight: 600 }}>
            Екстензијата „{extension.label}“ сè уште не е додадена во {org.name}
          </h2>
          <p style={{ margin: 0, fontSize: '13px', color: 'var(--on-surface-variant)', lineHeight: '21px' }}>
            {extension.description}
          </p>
          <div
            style={{
              width: '100%',
              padding: '10px 14px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--surface-low)',
              border: '1px solid var(--outline-variant)',
              fontSize: '12px',
              color: 'var(--on-surface-variant)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-start',
              textAlign: 'left',
              gap: '8px',
            }}
          >
            <ShieldCheck size={16} style={{ color: 'var(--emerald)', flexShrink: 0 }} />
            <span>Локално хостирање на VEZILKA и автоматска gliner-ner PII заштита</span>
          </div>
          {isPhase2 ? (
            <div style={{ fontSize: '12px', color: 'var(--outline)' }}>
              Планирано за Фаза 2 (VEZILKA 3-месечен развој).
            </div>
          ) : (
            <button
              className="btn btn-primary"
              style={{ marginTop: '4px', padding: '8px 18px' }}
              onClick={() => onEnable(extension.id)}
            >
              <PlusCircle size={14} />
              <span>Додај „{extension.label}“ во просторот</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function VerificationSummaryPanel({ verification, activeOrgName, onConfirm }) {
  if (!verification) return null;
  const isSuspicious = verification.legitimacyStatus === 'SUSPICIOUS' || verification.orgMatchStatus === 'MISMATCH';
  const isVerified = verification.legitimacyStatus === 'VERIFIED' && verification.orgMatchStatus === 'MATCH';
  const statusPillClass = isSuspicious ? 'pill-error' : isVerified ? 'pill-emerald' : 'pill-amber';
  const orgPillClass =
    verification.orgMatchStatus === 'MISMATCH'
      ? 'pill-error'
      : verification.orgMatchStatus === 'MATCH'
        ? 'pill-emerald'
        : 'pill-amber';

  return (
    <div className={`verification-panel ${isSuspicious ? 'is-suspicious' : ''}`}>
      <div className="verification-panel-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <BadgeCheck
            size={15}
            style={{ color: isSuspicious ? 'var(--error)' : isVerified ? 'var(--emerald)' : 'var(--amber)' }}
          />
          <span className="display" style={{ fontSize: '13px', fontWeight: 600 }}>
            Верификација на примач и легитимност
          </span>
          <span className={`pill ${statusPillClass}`} style={{ fontSize: '10.5px' }}>
            {verification.legitimacyLabel} · {verification.score}/100
          </span>
        </div>
        <span className={`pill ${orgPillClass}`} style={{ fontSize: '10.5px' }}>
          {verification.orgMatchLabel}
        </span>
      </div>

      {verification.detectedRecipient && (
        <div style={{ fontSize: '11.5px', color: 'var(--on-surface-variant)' }}>
          Детектиран примач: <strong>{verification.detectedRecipient}</strong> · Работен простор:{' '}
          <strong>{verification.expectedOrg || activeOrgName}</strong>
        </div>
      )}

      {Array.isArray(verification.checks) && verification.checks.length > 0 && (
        <div className="verification-checks">
          {verification.checks.map((chk) => (
            <div key={chk.id} className="verification-check-row">
              {chk.status === 'pass' ? (
                <CheckCircle2 size={13} style={{ color: 'var(--emerald)', flexShrink: 0, marginTop: '2px' }} />
              ) : chk.status === 'fail' ? (
                <XCircle size={13} style={{ color: 'var(--error)', flexShrink: 0, marginTop: '2px' }} />
              ) : (
                <AlertTriangle size={13} style={{ color: 'var(--amber)', flexShrink: 0, marginTop: '2px' }} />
              )}
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--on-surface)' }}>{chk.label}</div>
                <div style={{ fontSize: '11px', color: 'var(--on-surface-variant)', lineHeight: '15px' }}>
                  {chk.detail}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {verification.confirmedBy && (
        <div className="mono" style={{ fontSize: '10.5px', color: 'var(--emerald)' }}>
          Потврдено од {verification.confirmedBy} ({verification.confirmedAt})
        </div>
      )}

      {!isVerified && onConfirm && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '2px' }}>
          <button type="button" className="btn btn-sm btn-emerald" onClick={onConfirm}>
            <CheckCircle2 size={12} />
            <span>Потврди дека припаѓа на „{activeOrgName || verification.expectedOrg}“</span>
          </button>
        </div>
      )}
    </div>
  );
}

export function OcrScanModal({ invoice, activeOrg, onClose, onApproveRevision, onDeleteInvoice }) {
  if (!invoice) return null;
  const isFlag = invoice.status !== 'Потврдено';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-sheet-handle" />
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <FileText size={16} style={{ flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span className="display" style={{ fontSize: '14.5px', fontWeight: 600 }}>
                  Фактура {invoice.id}
                </span>
                <span className={`pill ${isFlag ? 'pill-amber' : 'pill-emerald'}`} style={{ fontSize: '10.5px' }}>
                  {invoice.status}
                </span>
              </div>
              <div className="mono" style={{ fontSize: '11px', color: 'var(--outline)', marginTop: '2px' }}>
                {invoice.file} · {invoice.date} · Доверба {invoice.ocrConf}
              </div>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="ocr-meta-grid">
            <div style={{ gridColumn: '1 / -1' }}>
              <div className="meta-label">Добавувач и категорија</div>
              <div className="meta-val">
                {invoice.vendor}{' '}
                <span className="pill pill-neutral" style={{ marginLeft: '6px', fontSize: '10px' }}>
                  {invoice.deptFull || DEPT_LABELS[invoice.dept] || invoice.dept}
                </span>
              </div>
            </div>
            <div>
              <div className="meta-label">Извлечен ДДВ</div>
              <div className="meta-val tabular" style={{ color: isFlag ? 'var(--amber)' : 'var(--emerald)' }}>
                {invoice.vatRate}% ({formatMkd(invoice.vat)} МКД)
              </div>
            </div>
            <div>
              <div className="meta-label">Референтна стапка</div>
              <div className="meta-val tabular" style={{ color: 'var(--emerald)' }}>
                {invoice.expectedVatRate}% ({formatMkd(invoice.expectedVat)} МКД)
              </div>
            </div>
          </div>

          <div
            style={{
              border: '1px solid var(--outline-variant)',
              borderRadius: 'var(--radius-md)',
              padding: '14px 16px',
              background: 'var(--background)',
              fontSize: '12.5px',
              lineHeight: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 18px' }}>
              <span>
                <strong>Основица:</strong>{' '}
                <span className="tabular">{formatMkd(invoice.net)} МКД</span>
              </span>
              <span>
                <strong>Вкупно:</strong>{' '}
                <span className="tabular" style={{ fontWeight: 600 }}>
                  {formatMkd(isFlag ? invoice.amount : invoice.revisedAmount)} МКД
                </span>
              </span>
            </div>
            <div style={{ color: 'var(--on-surface-variant)' }}>{invoice.reviewNote}</div>
          </div>

          <VerificationSummaryPanel
            verification={invoice.verification}
            activeOrgName={activeOrg?.name}
          />
        </div>

        <div className="modal-footer">
          <div>
            {onDeleteInvoice && (
              <button
                className="btn btn-sm"
                style={{ color: 'var(--error)' }}
                onClick={() => {
                  onDeleteInvoice(invoice.id);
                  onClose();
                }}
              >
                <Trash2 size={12} /> Избриши фактура
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <button className="btn" onClick={onClose}>
              Затвори
            </button>
            {isFlag && (
              <button
                className="btn btn-emerald"
                onClick={() => {
                  onApproveRevision(invoice.id);
                  onClose();
                }}
              >
                <CheckCircle2 size={13} /> Потврди ({formatMkd(invoice.revisedAmount)} МКД)
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function FileInspectModal({ file, activeOrg, onClose, onDeleteDocument, onConfirmVerification }) {
  if (!file) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-sheet-handle" />
        <div className="modal-header">
          <div>
            <div className="display" style={{ fontSize: '14.5px', fontWeight: 600 }}>
              {file.name}
            </div>
            <div className="mono" style={{ fontSize: '11px', color: 'var(--outline)' }}>
              {file.meta} · Доверба {file.confidence}
            </div>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <VerificationSummaryPanel
            verification={file.verification}
            activeOrgName={activeOrg?.name}
            onConfirm={onConfirmVerification ? () => onConfirmVerification(file.id) : null}
          />
          <p style={{ margin: 0, fontSize: '13px', color: 'var(--on-surface-variant)' }}>{file.summary}</p>
          {file.maskedEntities && file.maskedEntities.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span className="pill pill-emerald">
                <ShieldCheck size={12} /> Маскирани PII податоци
              </span>
              {file.maskedEntities.map((tok) => (
                <span key={tok} className="pii-token">
                  {tok}
                </span>
              ))}
            </div>
          )}
          <div className="code-block file-preview-code">
            {file.rawLines.map((row) => (
              <div
                key={row.line}
                style={{
                  padding: '2px 6px',
                  borderRadius: '4px',
                  background: row.status === 'masked' ? 'var(--emerald-container)' : 'transparent',
                  color: row.status === 'masked' ? 'var(--on-emerald-container)' : 'inherit',
                  marginBottom: '2px',
                  whiteSpace: 'pre',
                }}
              >
                {row.line} | {row.text}
              </div>
            ))}
          </div>
        </div>

        <div className="modal-footer modal-footer-file">
          <div>
            {onDeleteDocument && (
              <button
                className="btn btn-sm"
                style={{ color: 'var(--error)' }}
                onClick={() => {
                  onDeleteDocument(file.id);
                  onClose();
                }}
              >
                <Trash2 size={12} /> Избриши
              </button>
            )}
          </div>
          <div className="modal-footer-actions">
            {file.hasDownload && (
              <a
                className="btn btn-sm"
                href={`/api/documents/${file.id}/anonymised`}
                style={{ textDecoration: 'none' }}
              >
                <Download size={12} /> Преземи TXT
              </a>
            )}
            <button className="btn btn-primary" onClick={onClose}>
              Готово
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
        <div className="modal-sheet-handle" />
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
            <ShieldCheck size={17} style={{ color: 'var(--emerald)' }} />
            <div>
              <div className="display" style={{ fontSize: '14.5px', fontWeight: 600 }}>
                Дневник за PII Заштита и SQL Ревизија
              </div>
              <div style={{ fontSize: '11.5px', color: 'var(--outline)' }}>
                gliner-ner анонимизација пред LLM и read-only SELECT проверка
              </div>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {logs.length === 0 ? (
            <div style={{ padding: '24px', textAlign: 'center', color: 'var(--outline)', fontSize: '12.5px' }}>
              Дневникот е празен. Прикачете документ или поставете прашање во Ревизија.
            </div>
          ) : (
            logs.map((entry) => (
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
            ))
          )}
        </div>

        <div className="modal-footer">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', color: 'var(--outline)' }}>
            <Lock size={12} /> Локално VEZILKA хостирање · SQLite трајност
          </span>
          <button className="btn btn-primary" onClick={onClose}>
            Затвори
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
    onCreate(name.trim(), domain.trim());
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal-card" style={{ maxWidth: '440px' }} onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <div className="modal-header">
          <div className="display" style={{ fontSize: '15px', fontWeight: 600 }}>
            Нова организација
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="modal-body">
          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 500 }}>
            Име на организација
            <input
              className="composer-box"
              style={{ width: '100%', padding: '9px 12px' }}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="пр. Општина Центар или Фирма ДООЕЛ"
              autoFocus
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 500 }}>
            Веб-домен (опционално)
            <input
              className="composer-box"
              style={{ width: '100%', padding: '9px 12px' }}
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="пр. kompanija.mk"
            />
          </label>
        </div>
        <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose}>
            Откажи
          </button>
          <button type="submit" className="btn btn-primary" disabled={!name.trim()}>
            Креирај простор
          </button>
        </div>
      </form>
    </div>
  );
}

function normalizeNameKey(s) {
  return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function AddMemberModal({ existingMembers = [], onAdd, onClose }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');

  const normName = normalizeNameKey(name);
  const isDuplicate =
    normName.length > 0 && existingMembers.some((m) => normalizeNameKey(m.name) === normName);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || isDuplicate) return;
    onAdd(name.trim(), role.trim() || 'Член на тимот');
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal-card" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <div className="modal-sheet-handle" />
        <div className="modal-header">
          <div className="display" style={{ fontSize: '15px', fontWeight: 600 }}>
            Додај член во тимот
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="modal-body">
          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 500 }}>
            Име и презиме
            <input
              className="composer-box"
              style={{
                width: '100%',
                padding: '9px 12px',
                borderColor: isDuplicate ? 'var(--error)' : undefined,
              }}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="пр. Елена Китановска"
              autoFocus
            />
            {isDuplicate && (
              <span style={{ fontSize: '11px', color: 'var(--error)', fontWeight: 500 }}>
                Член со ова име веќе постои во организацијата. Изберете уникатно име.
              </span>
            )}
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 500 }}>
            Улога
            <input
              className="composer-box"
              style={{ width: '100%', padding: '9px 12px' }}
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="пр. Финансиски контролор"
            />
          </label>
        </div>
        <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose}>
            Откажи
          </button>
          <button type="submit" className="btn btn-primary" disabled={!name.trim() || isDuplicate}>
            Додај член
          </button>
        </div>
      </form>
    </div>
  );
}

const MK_REGIONS = ['МК-СКП', 'МК-БТ', 'МК-ОХ', 'МК-ТЕ', 'МК-СТ', 'МК-КУ', 'МК-ВЕ'];

export function UserSettingsModal({
  member,
  existingMembers = [],
  theme,
  onToggleTheme,
  autoNormalizeAudio,
  onToggleAutoNormalizeAudio,
  onSave,
  onClose,
}) {
  const [name, setName] = useState(member?.name || '');
  const [role, setRole] = useState(member?.role || '');
  const [region, setRegion] = useState(member?.region || 'МК-СКП');

  if (!member) return null;

  const normName = normalizeNameKey(name);
  const isDuplicate =
    normName.length > 0 &&
    existingMembers.some((m) => m.id !== member.id && normalizeNameKey(m.name) === normName);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || isDuplicate) return;
    onSave(member.id, name.trim(), role.trim() || 'Член на тимот', region);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal-card" style={{ maxWidth: '470px' }} onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <div className="modal-sheet-handle" />
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
            <Settings size={16} />
            <div>
              <div className="display" style={{ fontSize: '15px', fontWeight: 600 }}>
                Поставки на корисник
              </div>
              <div style={{ fontSize: '11px', color: 'var(--outline)' }}>
                Профил, тема и аудио нормализација
              </div>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ gap: '14px' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 500 }}>
            Име и презиме
            <input
              className="composer-box"
              style={{
                width: '100%',
                padding: '9px 12px',
                borderColor: isDuplicate ? 'var(--error)' : undefined,
              }}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Вашето име и презиме"
              autoFocus
            />
            {isDuplicate && (
              <span style={{ fontSize: '11px', color: 'var(--error)', fontWeight: 500 }}>
                Веќе постои друг член со истото име. Користете уникатно име.
              </span>
            )}
          </label>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 124px', gap: '10px' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 500 }}>
              Улога
              <input
                className="composer-box"
                style={{ width: '100%', padding: '9px 12px' }}
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="пр. Финансиски контролор"
              />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 500 }}>
              Регион
              <select
                className="composer-box region-select"
                style={{
                  width: '100%',
                  padding: '9px 10px',
                  cursor: 'pointer',
                  color: 'var(--on-surface)',
                  background: 'var(--surface-lowest)',
                }}
                value={region}
                onChange={(e) => setRegion(e.target.value)}
              >
                {MK_REGIONS.map((reg) => (
                  <option key={reg} value={reg}>
                    {reg}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div
            style={{
              padding: '11px 12px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--outline-variant)',
              background: 'var(--surface-low)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
            }}
          >
            <div>
              <div style={{ fontSize: '12.5px', fontWeight: 600 }}>Изглед (Тема)</div>
              <div style={{ fontSize: '11px', color: 'var(--outline)' }}>
                Тековно: {theme === 'light' ? 'Светол режим' : 'Темен режим'}
              </div>
            </div>
            <button type="button" className="btn btn-sm" onClick={onToggleTheme}>
              {theme === 'light' ? <Moon size={12} /> : <Sun size={12} />}
              <span>{theme === 'light' ? 'Темен' : 'Светол'}</span>
            </button>
          </div>

          <label
            style={{
              padding: '11px 12px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--outline-variant)',
              background: 'var(--surface-low)',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={autoNormalizeAudio}
              onChange={(e) => onToggleAutoNormalizeAudio(e.target.checked)}
              style={{ marginTop: '3px' }}
            />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '12.5px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Volume2 size={13} style={{ color: 'var(--emerald)' }} />
                Автоматска нормализација на аудио (-0.5 dBFS)
              </div>
              <div style={{ fontSize: '11px', color: 'var(--outline)', lineHeight: '16px' }}>
                Ги засилува тивките аудио снимки во Транскрипција до оптимална гласност со лимитер без клипирање на пиковите.
              </div>
            </div>
          </label>
        </div>

        <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose}>
            Откажи
          </button>
          <button type="submit" className="btn btn-primary" disabled={!name.trim() || isDuplicate}>
            Зачувај поставки
          </button>
        </div>
      </form>
    </div>
  );
}

export function ConfirmDeleteModal({ pendingDelete, activeOrg, onConfirm, onClose }) {
  const [deleteLinkedInvoices, setDeleteLinkedInvoices] = useState(true);
  const [deleteLinkedDocument, setDeleteLinkedDocument] = useState(false);
  const [clearOrgDescription, setClearOrgDescription] = useState(false);

  if (!pendingDelete) return null;

  const { type, title, subtitle, linkedCount = 0, orgSummary = null } = pendingDelete;

  const handleConfirm = () => {
    onConfirm({
      deleteInvoices: type === 'document' ? deleteLinkedInvoices : false,
      deleteDocument: type === 'invoice' ? deleteLinkedDocument : false,
      clearOrgDescription: type === 'document' || type === 'invoice' ? clearOrgDescription : false,
    });
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-sheet-handle" />
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
            <AlertTriangle size={17} style={{ color: 'var(--error)', flexShrink: 0 }} />
            <div className="display" style={{ fontSize: '15px', fontWeight: 600 }}>
              {title}
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ gap: '12px' }}>
          <p style={{ margin: 0, fontSize: '13px', color: 'var(--on-surface-variant)', lineHeight: '20px' }}>
            {subtitle}
          </p>

          {orgSummary && (
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--surface-low)',
                border: '1px solid var(--outline-variant)',
                fontSize: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              <div>
                <strong>Организација:</strong> {orgSummary.name}
              </div>
              {orgSummary.subtitle && (
                <div>
                  <strong>Опис:</strong> {orgSummary.subtitle}
                </div>
              )}
              {orgSummary.siteDomain && (
                <div>
                  <strong>Домен:</strong> <span className="mono">{orgSummary.siteDomain}</span>
                </div>
              )}
              <div style={{ color: 'var(--outline)', marginTop: '2px' }}>
                Ќе бидат трајно избришани сите фактури од Бизнис Табла, прикачени документи, разговори, членови и транскрипти на оваа организација.
              </div>
            </div>
          )}

          {type === 'document' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '2px' }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '9px',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-md)',
                  border: clearOrgDescription ? '1px solid var(--amber-border)' : '1px solid var(--outline-variant)',
                  background: clearOrgDescription ? 'var(--amber-container)' : 'var(--surface-low)',
                  cursor: 'pointer',
                  fontSize: '12.5px',
                }}
              >
                <input
                  type="checkbox"
                  checked={deleteLinkedInvoices}
                  onChange={(e) => setDeleteLinkedInvoices(e.target.checked)}
                  style={{ marginTop: '3px' }}
                />
                <span>
                  <strong>
                    {linkedCount > 1
                      ? `Избриши ги и поврзаните фактури (${linkedCount}) од Бизнис Табла`
                      : 'Избриши ја и самата фактура од Бизнис Табла'}
                  </strong>
                  <div style={{ fontSize: '11px', color: 'var(--outline)' }}>
                    {linkedCount > 0
                      ? `Пронајдени се ${pluralMk(linkedCount, 'поврзана фактура', 'поврзани фактури')} во табелата за оваа датотека.`
                      : 'Ќе ги отстрани сите фактури поврзани со името на оваа датотека.'}
                  </div>
                </span>
              </label>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '9px',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-md)',
                  border: clearOrgDescription ? '1px solid var(--amber-border)' : '1px solid var(--outline-variant)',
                  background: clearOrgDescription ? 'var(--amber-container)' : 'var(--surface-low)',
                  cursor: 'pointer',
                  fontSize: '12.5px',
                }}
              >
                <input
                  type="checkbox"
                  checked={clearOrgDescription}
                  onChange={(e) => setClearOrgDescription(e.target.checked)}
                  style={{ marginTop: '3px' }}
                />
                <span>
                  <strong>Избриши го и целосниот опис на организацијата</strong>
                  <div style={{ fontSize: '11px', color: 'var(--outline)' }}>
                    Го чисти описот и доменот на „{activeOrg?.name || 'организацијата'}“ во SQLite.
                  </div>
                </span>
              </label>
            </div>
          )}

          {type === 'invoice' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '2px' }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '9px',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-md)',
                  border: clearOrgDescription ? '1px solid var(--amber-border)' : '1px solid var(--outline-variant)',
                  background: clearOrgDescription ? 'var(--amber-container)' : 'var(--surface-low)',
                  cursor: 'pointer',
                  fontSize: '12.5px',
                }}
              >
                <input
                  type="checkbox"
                  checked={deleteLinkedDocument}
                  onChange={(e) => setDeleteLinkedDocument(e.target.checked)}
                  style={{ marginTop: '3px' }}
                />
                <span>
                  <strong>Избриши ја и изворната датотека од Споделени датотеки</strong>
                  <div style={{ fontSize: '11px', color: 'var(--outline)' }}>
                    Ја отстранува поврзаната датотека и нејзините RAG сегменти.
                  </div>
                </span>
              </label>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '9px',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-md)',
                  border: clearOrgDescription ? '1px solid var(--amber-border)' : '1px solid var(--outline-variant)',
                  background: clearOrgDescription ? 'var(--amber-container)' : 'var(--surface-low)',
                  cursor: 'pointer',
                  fontSize: '12.5px',
                }}
              >
                <input
                  type="checkbox"
                  checked={clearOrgDescription}
                  onChange={(e) => setClearOrgDescription(e.target.checked)}
                  style={{ marginTop: '3px' }}
                />
                <span>
                  <strong>Избриши го и целосниот опис на организацијата</strong>
                  <div style={{ fontSize: '11px', color: 'var(--outline)' }}>
                    Го чисти описот и доменот на „{activeOrg?.name || 'организацијата'}“ во SQLite.
                  </div>
                </span>
              </label>
            </div>
          )}
        </div>

        <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose}>
            Откажи
          </button>
          <button
            type="button"
            className="btn"
            style={{
              background: 'var(--error)',
              color: 'var(--on-error)',
              borderColor: 'var(--error)',
            }}
            onClick={handleConfirm}
          >
            <Trash2 size={13} />
            <span>Потврди бришење</span>
          </button>
        </div>
      </div>
    </div>
  );
}
