import React, { useRef, useState } from 'react';
import {
  LayoutGrid,
  FileCheck2,
  MessageSquare,
  CheckSquare,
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
  UserPlus,
  Trash2,
  Settings,
  Download,
  PanelLeftClose,
  PanelLeftOpen,
  Home,
} from 'lucide-react';
import { EXTENSIONS_META } from '../data/config';
import TaniaLogoMark from './TaniaLogo';

const EXT_ICONS = {
  dashboard: LayoutGrid,
  audit: FileCheck2,
  transcribe: Mic,
  tasks: CheckSquare,
};

function FileIcon({ type }) {
  if (type === 'csv') return <Table2 size={14} className="file-icon" />;
  if (type === 'xlsx') return <FileSpreadsheet size={14} className="file-icon" />;
  return <FileText size={14} className="file-icon" />;
}

export default function Sidebar({
  className = '',
  collapsed = false,
  onToggleCollapse,
  onGoHome,
  orgs,
  activeOrg,
  onSelectOrg,
  onOpenCreateOrg,
  onDeleteOrg,
  activeExt,
  onSelectExt,
  auditThreads,
  activeThreadId,
  onSelectThread,
  onCreateThread,
  onDeleteThread,
  files,
  onInspectFile,
  onDeleteDocument,
  onUploadFile,
  uploadingFile,
  members,
  activeMember,
  onSelectMember,
  onOpenAddMember,
  onOpenUserSettings,
  onDeleteMember,
  onOpenContextMenu,
  theme,
  onToggleTheme,
  backendLive,
}) {
  const [orgMenuOpen, setOrgMenuOpen] = useState(false);
  const [memberMenuOpen, setMemberMenuOpen] = useState(false);
  const [confirmDeleteOrgId, setConfirmDeleteOrgId] = useState(null);
  const fileInputRef = useRef(null);

  const enabledCount = activeOrg.enabledExtensions.length;

  const handleFileChange = (e) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length > 0) onUploadFile(selected);
    e.target.value = '';
  };

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''} ${className}`.trim()}>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".png,.jpg,.jpeg,.webp,.pdf,.csv,.txt,.md"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />

      {/* Избор на организација + копче за собирање на менито */}
      <div className="sidebar-brand-row" style={{ position: 'relative' }}>
        <button
          className="org-switcher-btn"
          onClick={() => {
            if (collapsed && onToggleCollapse) {
              onToggleCollapse();
              return;
            }
            setOrgMenuOpen((o) => !o);
            setMemberMenuOpen(false);
            setConfirmDeleteOrgId(null);
          }}
          title={collapsed ? `Прошири мени (${activeOrg.name})` : 'Промени, креирај или избриши организација'}
        >
          <TaniaLogoMark size={28} />
          {!collapsed && (
            <>
              <div className="org-meta">
                <div className="org-title">Tania</div>
                <div className="org-subtitle">{activeOrg.name}</div>
              </div>
              <ChevronsUpDown size={14} style={{ color: 'var(--outline)', flexShrink: 0 }} />
            </>
          )}
        </button>

        {onToggleCollapse && !collapsed && (
          <button
            className="icon-btn sidebar-collapse-btn"
            onClick={onToggleCollapse}
            title="Собери странично мени"
          >
            <PanelLeftClose size={14} />
          </button>
        )}

        {orgMenuOpen && !collapsed && (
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
              Организации
            </div>
            {orgs.map((org) => {
              const isSelected = org.id === activeOrg.id;
              const isConfirming = confirmDeleteOrgId === org.id;
              return (
                <div
                  key={org.id}
                  className="hover-reveal-row"
                  style={{ display: 'flex', alignItems: 'center', gap: '4px', paddingRight: '4px' }}
                >
                  <button
                    className="popover-item"
                    style={{ flex: 1, minWidth: 0 }}
                    onClick={() => {
                      onSelectOrg(org.id);
                      setOrgMenuOpen(false);
                      setConfirmDeleteOrgId(null);
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: '12px',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {org.name}
                      </div>
                      <div style={{ fontSize: '10.5px', color: 'var(--outline)' }}>
                        {org.enabledExtensions.length}/4 екстензии
                      </div>
                    </div>
                    {isSelected && <Check size={14} style={{ color: 'var(--emerald)', flexShrink: 0 }} />}
                  </button>

                  {orgs.length > 1 && !isSelected && (
                    <button
                      className="icon-btn hover-reveal-action"
                      style={{
                        width: '24px',
                        height: '24px',
                        color: 'var(--error)',
                      }}
                      title="Избриши организација"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOrgMenuOpen(false);
                        onDeleteOrg(org.id);
                      }}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              );
            })}
            <div style={{ height: '1px', background: 'var(--outline-variant)', margin: '5px 0' }} />
            <button
              className="popover-item"
              onClick={() => {
                setOrgMenuOpen(false);
                setConfirmDeleteOrgId(null);
                onOpenCreateOrg();
              }}
              style={{ fontWeight: 500, color: 'var(--on-surface-variant)' }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Plus size={13} /> Нова организација…
              </span>
            </button>
            {onGoHome && (
              <button
                className="popover-item"
                onClick={() => {
                  setOrgMenuOpen(false);
                  onGoHome();
                }}
                style={{ fontWeight: 500, color: 'var(--on-surface-variant)' }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Home size={13} /> Почетна страница
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Екстензии и датотеки */}
      <div className="sidebar-scroll">
        {collapsed && onToggleCollapse && (
          <button
            className="nav-item collapsed-nav-item"
            onClick={onToggleCollapse}
            title="Прошири странично мени"
          >
            <PanelLeftOpen size={15} />
          </button>
        )}
        <div>
          {!collapsed && (
            <div className="sidebar-section-header">
              <span>Екстензии</span>
              <span className="mono">{enabledCount}/4</span>
            </div>
          )}
          <nav className="nav-list">
            {EXTENSIONS_META.map((ext) => {
              const Icon = EXT_ICONS[ext.id];
              const isEnabled = activeOrg.enabledExtensions.includes(ext.id);
              const isActive = activeExt === ext.id;
              return (
                <div key={ext.id} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <button
                    className={`nav-item ${collapsed ? 'collapsed-nav-item' : ''} ${isActive ? 'active' : ''} ${!isEnabled ? 'disabled-ext' : ''}`}
                    onClick={() => onSelectExt(ext.id)}
                    title={ext.label}
                  >
                    <Icon size={15} style={{ flexShrink: 0 }} />
                    {!collapsed && (
                      <>
                        <span className="nav-item-label">{ext.label}</span>
                        {!isEnabled ? (
                          <span className="pill pill-neutral" style={{ fontSize: '10px', padding: '1px 6px' }}>
                            {ext.id === 'customer-care' ? 'Фаза 2' : 'Додај'}
                          </span>
                        ) : ext.id === 'transcribe' ? (
                          <span className="pill pill-emerald" style={{ fontSize: '10px', padding: '1px 6px' }}>
                            Активно
                          </span>
                        ) : null}
                      </>
                    )}
                  </button>

                  {/* Под-табови за секој Qwen4 разговор под Ревизија + Нова ставка */}
                  {!collapsed && ext.id === 'audit' && isEnabled && (
                    <div
                      style={{
                        marginLeft: '16px',
                        paddingLeft: '10px',
                        borderLeft: '1px solid var(--outline-variant)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '2px',
                        marginTop: '2px',
                        marginBottom: '4px',
                      }}
                    >
                      {(auditThreads || []).map((thr) => {
                        const isThrActive = activeExt === 'audit' && activeThreadId === thr.id;
                        return (
                          <div
                            key={thr.id}
                            className="hover-reveal-row"
                            style={{ display: 'flex', alignItems: 'center', gap: '2px' }}
                          >
                            <button
                              onClick={() => onSelectThread(thr.id)}
                              onContextMenu={(e) => {
                                if (!onOpenContextMenu) return;
                                e.preventDefault();
                                e.stopPropagation();
                                const items = [
                                  { label: 'Отвори ставка', icon: MessageSquare, onClick: () => onSelectThread(thr.id) },
                                  { label: 'Нова ставка', icon: Plus, onClick: () => onCreateThread() },
                                ];
                                if ((auditThreads || []).length > 1) {
                                  items.push({ divider: true });
                                  items.push({
                                    label: 'Избриши ставка',
                                    icon: Trash2,
                                    danger: true,
                                    onClick: () => onDeleteThread(thr.id),
                                  });
                                }
                                onOpenContextMenu(e, thr.title, items);
                              }}
                              title={thr.title}
                              style={{
                                flex: 1,
                                minWidth: 0,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '5px 8px',
                                borderRadius: 'var(--radius-sm)',
                                border: isThrActive
                                  ? '1px solid var(--outline-variant)'
                                  : '1px solid transparent',
                                background: isThrActive ? 'var(--surface-low)' : 'transparent',
                                color: isThrActive ? 'var(--on-surface)' : 'var(--on-surface-variant)',
                                fontSize: '11.5px',
                                fontWeight: isThrActive ? 600 : 400,
                                cursor: 'pointer',
                                textAlign: 'left',
                              }}
                            >
                              <span
                                style={{
                                  width: '5px',
                                  height: '5px',
                                  borderRadius: '9999px',
                                  background: isThrActive ? 'var(--emerald)' : 'var(--outline)',
                                  opacity: isThrActive ? 1 : 0.45,
                                  flexShrink: 0,
                                }}
                              />
                              <span
                                style={{
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {thr.title}
                              </span>
                            </button>
                            {(auditThreads || []).length > 1 && (
                              <button
                                className="icon-btn hover-reveal-action"
                                style={{ width: '22px', height: '22px', color: 'var(--outline)' }}
                                title="Избриши ставка"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteThread(thr.id);
                                }}
                              >
                                <Trash2 size={11} />
                              </button>
                            )}
                          </div>
                        );
                      })}

                      <button
                        onClick={onCreateThread}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '5px 8px',
                          marginTop: '2px',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px dashed var(--outline-variant)',
                          background: 'transparent',
                          color: 'var(--outline)',
                          fontSize: '11px',
                          fontWeight: 500,
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        <Plus size={12} />
                        <span>Нова ставка</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        <div className="sidebar-divider" />

        {collapsed ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
            <button
              className="nav-item collapsed-nav-item"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingFile}
              title={`Прикачи датотека (${files.length} споделени)`}
            >
              {uploadingFile ? <Loader2 size={15} className="spin" /> : <FolderPlus size={15} />}
            </button>
          </div>
        ) : (
        <div>
          <div className="sidebar-section-header">
            <span>Споделени датотеки</span>
            <button
              className="icon-btn"
              style={{ width: '22px', height: '22px' }}
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingFile}
              title="Прикачи скенирана фактура, PDF, CSV или TXT"
            >
              {uploadingFile ? <Loader2 size={13} className="spin" /> : <FolderPlus size={14} />}
            </button>
          </div>

          {files.length === 0 ? (
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingFile}
              style={{
                width: '100%',
                padding: '12px 10px',
                borderRadius: 'var(--radius-md)',
                border: '1px dashed var(--outline-variant)',
                background: 'transparent',
                color: 'var(--outline)',
                fontSize: '11.5px',
                lineHeight: '16px',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              Нема прикачени датотеки. Кликни за да прикачиш PNG, PDF, CSV или TXT.
            </button>
          ) : (
            <div className="file-list">
              {files.map((file) => {
                const ver = file.verification;
                const isBad = ver && (ver.orgMatchStatus === 'MISMATCH' || ver.legitimacyStatus === 'SUSPICIOUS');
                const isOk = ver && ver.orgMatchStatus === 'MATCH' && ver.legitimacyStatus === 'VERIFIED';
                return (
                  <button
                    key={file.id}
                    className="file-item"
                    onClick={() => onInspectFile(file)}
                    onContextMenu={(e) => {
                      if (!onOpenContextMenu) return;
                      e.preventDefault();
                      e.stopPropagation();
                      const items = [
                        { label: 'Прегледај и верификувај', icon: FileText, onClick: () => onInspectFile(file) },
                      ];
                      if (file.hasDownload) {
                        items.push({
                          label: 'Преземи анонимизиран TXT',
                          icon: Download,
                          onClick: () => {
                            window.location.href = `/api/documents/${encodeURIComponent(file.id)}/anonymised`;
                          },
                        });
                      }
                      items.push({ divider: true });
                      items.push({
                        label: 'Избриши документ',
                        icon: Trash2,
                        danger: true,
                        onClick: () => onDeleteDocument?.(file.id),
                      });
                      onOpenContextMenu(e, file.name, items);
                    }}
                    title="Прегледај OCR текст, верификација на примач и маскирани PII податоци"
                  >
                    <FileIcon type={file.type} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="file-name">{file.name}</div>
                      <div className="file-meta" style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span>{file.meta}</span>
                        {ver && (
                          <span
                            className={`pill ${isBad ? 'pill-error' : isOk ? 'pill-emerald' : 'pill-amber'}`}
                            style={{ fontSize: '9.5px', padding: '0 5px', lineHeight: '14px' }}
                          >
                            {isBad ? 'Друг примач' : isOk ? `Легитимен ${ver.score}%` : `Проверка ${ver.score}%`}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        )}
      </div>

      {/* Корисник и тема */}
      <div className={`sidebar-footer ${collapsed ? 'collapsed-footer' : ''}`} style={{ position: 'relative' }}>
        <button
          className="user-btn"
          onClick={() => {
            if (collapsed) {
              onOpenUserSettings?.();
              return;
            }
            setMemberMenuOpen((m) => !m);
            setOrgMenuOpen(false);
          }}
          title={collapsed ? `${activeMember.name} · Поставки` : 'Промени, додај или избриши член на тимот'}
        >
          <span className="avatar-circle">{activeMember.initials}</span>
          {!collapsed && (
            <>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="user-name">{activeMember.name}</div>
                <div
                  className="mono"
                  style={{
                    fontSize: '9.5px',
                    color: backendLive ? 'var(--emerald)' : 'var(--outline)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {backendLive ? 'VEZILKA · qwen4-13' : 'Сервер недостапен'}
                </div>
              </div>
              <span className="user-region">{activeMember.region}</span>
            </>
          )}
        </button>

        <button
          className="icon-btn"
          onClick={onOpenUserSettings}
          title="Поставки на корисник"
        >
          <Settings size={14} />
        </button>

        <button
          className="icon-btn"
          onClick={onToggleTheme}
          title={theme === 'light' ? 'Темен режим' : 'Светол режим'}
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
              Членови на тимот
            </div>
            {members.map((m) => (
              <div
                key={m.id}
                className="hover-reveal-row"
                style={{ display: 'flex', alignItems: 'center', gap: '4px', paddingRight: '4px' }}
              >
                <button
                  className="popover-item"
                  style={{ flex: 1, minWidth: 0 }}
                  onClick={() => {
                    onSelectMember(m.id);
                    setMemberMenuOpen(false);
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <span className="avatar-circle" style={{ width: '22px', height: '22px', fontSize: '9.5px' }}>
                      {m.initials}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: '12px',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {m.name}
                      </div>
                      <div style={{ fontSize: '10.5px', color: 'var(--outline)' }}>{m.role}</div>
                    </div>
                  </div>
                  {m.id === activeMember.id && <Check size={14} style={{ color: 'var(--emerald)', flexShrink: 0 }} />}
                </button>

                {members.length > 1 && m.id !== activeMember.id && (
                  <button
                    className="icon-btn hover-reveal-action"
                    style={{ width: '24px', height: '24px', color: 'var(--error)' }}
                    title={`Избриши член ${m.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setMemberMenuOpen(false);
                      onDeleteMember(m.id);
                    }}
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            ))}
            <div style={{ height: '1px', background: 'var(--outline-variant)', margin: '5px 0' }} />
            <button
              className="popover-item"
              onClick={() => {
                setMemberMenuOpen(false);
                onOpenUserSettings?.();
              }}
              style={{ fontWeight: 500, color: 'var(--on-surface-variant)' }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Settings size={13} /> Поставки на корисник…
              </span>
            </button>
            <button
              className="popover-item"
              onClick={() => {
                setMemberMenuOpen(false);
                onOpenAddMember();
              }}
              style={{ fontWeight: 500, color: 'var(--on-surface-variant)' }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <UserPlus size={13} /> Додај член…
              </span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
