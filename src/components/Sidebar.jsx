import React, { useRef, useState } from 'react';
import {
  LayoutGrid,
  FileCheck2,
  MessageSquare,
  Mic,
  ChevronsUpDown,
  FolderPlus,
  FileText,
  Table2,
  FileSpreadsheet,
  Check,
  Sun,
  Moon,
  Plus,
  Loader2,
} from 'lucide-react';
import { EXTENSIONS_META } from '../data/mockData';

const EXT_ICONS = {
  dashboard: LayoutGrid,
  audit: FileCheck2,
  'customer-care': MessageSquare,
  transcribe: Mic,
};

function FileIcon({ type }) {
  if (type === 'csv') return <Table2 size={14} className="file-icon" />;
  if (type === 'xlsx') return <FileSpreadsheet size={14} className="file-icon" />;
  return <FileText size={14} className="file-icon" />;
}

export default function Sidebar({
  orgs,
  activeOrg,
  onSelectOrg,
  onOpenCreateOrg,
  activeExt,
  onSelectExt,
  files,
  onInspectFile,
  onUploadFile,
  uploadingFile,
  members,
  activeMember,
  onSelectMember,
  theme,
  onToggleTheme,
  backendLive,
}) {
  const [orgMenuOpen, setOrgMenuOpen] = useState(false);
  const [memberMenuOpen, setMemberMenuOpen] = useState(false);
  const fileInputRef = useRef(null);

  const enabledCount = activeOrg.enabledExtensions.length;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
    }
    e.target.value = '';
  };

  return (
    <aside className="sidebar">
      <input
        ref={fileInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp,.pdf,.csv,.txt,.md"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />

      {/* Organization Switcher */}
      <div style={{ position: 'relative' }}>
        <button
          className="org-switcher-btn"
          onClick={() => {
            setOrgMenuOpen((o) => !o);
            setMemberMenuOpen(false);
          }}
          title="Switch organization or create workspace"
        >
          <span className="brand-mark">T</span>
          <div className="org-meta">
            <div className="org-title">Tania</div>
            <div className="org-subtitle">{activeOrg.name}</div>
          </div>
          <ChevronsUpDown size={14} style={{ color: 'var(--outline)', flexShrink: 0 }} />
        </button>

        {orgMenuOpen && (
          <div className="popover" style={{ top: '58px' }}>
            <div
              style={{
                padding: '6px 10px 4px',
                fontSize: '10px',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: 'var(--outline)',
              }}
            >
              Organizations
            </div>
            {orgs.map((org) => {
              const isSelected = org.id === activeOrg.id;
              return (
                <button
                  key={org.id}
                  className="popover-item"
                  onClick={() => {
                    onSelectOrg(org.id);
                    setOrgMenuOpen(false);
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '12px' }}>{org.name}</div>
                    <div style={{ fontSize: '10.5px', color: 'var(--outline)' }}>
                      {org.enabledExtensions.length}/4 extensions
                    </div>
                  </div>
                  {isSelected && <Check size={14} style={{ color: 'var(--emerald)' }} />}
                </button>
              );
            })}
            <div style={{ height: '1px', background: 'var(--outline-variant)', margin: '5px 0' }} />
            <button
              className="popover-item"
              onClick={() => {
                setOrgMenuOpen(false);
                onOpenCreateOrg();
              }}
              style={{ fontWeight: 500, color: 'var(--on-surface-variant)' }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Plus size={13} /> New Organization…
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Scrollable Middle */}
      <div className="sidebar-scroll">
        {/* Extensions */}
        <div>
          <div className="sidebar-section-header">
            <span>Extensions</span>
            <span className="mono">{enabledCount}/4</span>
          </div>
          <nav className="nav-list">
            {EXTENSIONS_META.map((ext) => {
              const Icon = EXT_ICONS[ext.id];
              const isEnabled = activeOrg.enabledExtensions.includes(ext.id);
              const isActive = activeExt === ext.id;
              return (
                <button
                  key={ext.id}
                  className={`nav-item ${isActive ? 'active' : ''} ${!isEnabled ? 'disabled-ext' : ''}`}
                  onClick={() => onSelectExt(ext.id)}
                >
                  <Icon size={15} style={{ flexShrink: 0 }} />
                  <span className="nav-item-label">{ext.label}</span>
                  {!isEnabled ? (
                    <span className="pill pill-neutral" style={{ fontSize: '10px', padding: '1px 6px' }}>
                      {ext.id === 'customer-care' ? 'Later' : 'Add'}
                    </span>
                  ) : ext.id === 'transcribe' ? (
                    <span className="pill pill-emerald" style={{ fontSize: '10px', padding: '1px 6px' }}>
                      Live
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="sidebar-divider" />

        {/* Shared Files */}
        <div>
          <div className="sidebar-section-header">
            <span>Shared Files</span>
            <button
              className="icon-btn"
              style={{ width: '22px', height: '22px' }}
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingFile}
              title="Upload Macedonian scan, PDF, CSV, or TXT (OCR + PII Shield)"
            >
              {uploadingFile ? <Loader2 size={13} className="spin" /> : <FolderPlus size={14} />}
            </button>
          </div>
          <div className="file-list">
            {files.map((file) => (
              <button
                key={file.id}
                className="file-item"
                onClick={() => onInspectFile(file)}
                title="Inspect indexed document, OCR text, and masked PII"
              >
                <FileIcon type={file.type} />
                <div style={{ minWidth: 0 }}>
                  <div className="file-name">{file.name}</div>
                  <div className="file-meta">{file.meta}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Footer User & Theme */}
      <div className="sidebar-footer" style={{ position: 'relative' }}>
        <button
          className="user-btn"
          onClick={() => {
            setMemberMenuOpen((m) => !m);
            setOrgMenuOpen(false);
          }}
          title="Switch active team member"
        >
          <span className="avatar-circle">{activeMember.initials}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="user-name">{activeMember.name}</div>
            <div className="mono" style={{ fontSize: '9.5px', color: backendLive ? 'var(--emerald)' : 'var(--outline)' }}>
              {backendLive ? 'VEZILKA Live · qwen4-13' : 'Offline Preview'}
            </div>
          </div>
          <span className="user-region">{activeMember.region}</span>
        </button>

        <button
          className="icon-btn"
          onClick={onToggleTheme}
          title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
        >
          {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
        </button>

        {memberMenuOpen && (
          <div className="popover" style={{ bottom: '58px' }}>
            <div
              style={{
                padding: '6px 10px 4px',
                fontSize: '10px',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: 'var(--outline)',
              }}
            >
              Team Members
            </div>
            {members.map((m) => (
              <button
                key={m.id}
                className="popover-item"
                onClick={() => {
                  onSelectMember(m.id);
                  setMemberMenuOpen(false);
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span className="avatar-circle" style={{ width: '22px', height: '22px', fontSize: '9.5px' }}>
                    {m.initials}
                  </span>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '12px' }}>{m.name}</div>
                    <div style={{ fontSize: '10.5px', color: 'var(--outline)' }}>{m.role}</div>
                  </div>
                </div>
                {m.id === activeMember.id && <Check size={14} style={{ color: 'var(--emerald)' }} />}
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
