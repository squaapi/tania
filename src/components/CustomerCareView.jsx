import React, { useState } from 'react';
import {
  ShieldCheck,
  FileText,
  FileSpreadsheet,
  Paperclip,
  ArrowUp,
  Code2,
  CheckCircle2,
} from 'lucide-react';

const FILTERS = ['All', 'Urgent', 'Billing', 'Resolved'];

export default function CustomerCareView({
  activeOrg,
  tickets,
  selectedTicketId,
  onSelectTicket,
  onInsertReply,
  onResolveTicket,
  onEscalateTicket,
  onOpenPiiAudit,
  onInspectFileByName,
  onJumpToAudit,
  onOpenWidgetModal,
}) {
  const [filter, setFilter] = useState('All');
  const [draft, setDraft] = useState('');

  const openCount = 8 + tickets.filter((t) => !t.resolved).length;

  const filteredTickets = tickets.filter((t) => {
    if (filter === 'All') return true;
    if (filter === 'Urgent') return t.priority === 'High' || t.escalated;
    if (filter === 'Billing') return t.category === 'Billing';
    if (filter === 'Resolved') return t.resolved;
    return true;
  });

  const activeTicket =
    tickets.find((t) => t.id === selectedTicketId) || filteredTickets[0] || tickets[0];

  const handleSend = (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !activeTicket) return;
    onInsertReply(activeTicket.id, text);
    setDraft('');
  };

  return (
    <div className="main-area">
      <div className="split-workspace">
        {/* Ticket Rail */}
        <section className="list-rail">
          <div className="rail-header">
            <div className="rail-header-row">
              <span className="topbar-title" style={{ fontSize: '15px' }}>
                Support Tickets
              </span>
              <span className="mono" style={{ fontSize: '10.5px', color: 'var(--outline)' }}>
                {openCount} Open · 99.2% SLA
              </span>
            </div>
            <div className="filter-pills">
              {FILTERS.map((f) => (
                <button
                  key={f}
                  className={`filter-pill ${filter === f ? 'active' : ''}`}
                  onClick={() => setFilter(f)}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="rail-list">
            {filteredTickets.length === 0 ? (
              <div style={{ padding: '24px 16px', fontSize: '12px', color: 'var(--outline)', textAlign: 'center' }}>
                No tickets match the “{filter}” filter.
              </div>
            ) : (
              filteredTickets.map((t) => {
                const isActive = activeTicket && t.id === activeTicket.id;
                return (
                  <button
                    key={t.id}
                    className={`rail-item ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      onSelectTicket(t.id);
                      setDraft('');
                    }}
                  >
                    <div className="rail-item-top">
                      <span className="mono" style={{ fontSize: '11px', color: 'var(--outline)' }}>
                        {t.id} · {t.company}
                      </span>
                      {t.resolved ? (
                        <span className="pill pill-emerald" style={{ fontSize: '10px', padding: '1px 6px' }}>
                          Resolved
                        </span>
                      ) : t.priority === 'High' || t.escalated ? (
                        <span className="pill pill-amber" style={{ fontSize: '10px', padding: '1px 6px' }}>
                          {t.escalated ? 'Escalated' : 'High'}
                        </span>
                      ) : t.priority === 'Normal' ? (
                        <span className="pill pill-emerald" style={{ fontSize: '10px', padding: '1px 6px' }}>
                          Normal
                        </span>
                      ) : (
                        <span className="pill pill-neutral" style={{ fontSize: '10px', padding: '1px 6px' }}>
                          Low
                        </span>
                      )}
                    </div>
                    <div className="rail-item-title">{t.title}</div>
                    <div className="rail-item-foot">
                      <span>
                        {t.category} · {t.resolved ? 'Closed' : t.sla}
                      </span>
                      <span>{t.timeAgo}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* 1-Line Website Chat Embed Control */}
          <div className="rail-footer-widget">
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '11.5px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>Website Chat Widget</span>
                <span
                  className={`pill ${activeOrg.widgetConnected ? 'pill-emerald' : 'pill-amber'}`}
                  style={{ fontSize: '9.5px', padding: '0px 5px' }}
                >
                  {activeOrg.widgetConnected ? 'Connected' : 'Not Added'}
                </span>
              </div>
              <div className="mono" style={{ fontSize: '10px', color: 'var(--outline)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {activeOrg.siteDomain}
              </div>
            </div>
            <button className="btn btn-sm" onClick={onOpenWidgetModal}>
              <Code2 size={12} />
              <span>1-Line Embed</span>
            </button>
          </div>
        </section>

        {/* Ticket Detail Pane */}
        {activeTicket && (
          <section className="detail-pane">
            <header className="topbar" style={{ padding: '0 22px' }}>
              <div className="topbar-left">
                <span className="mono" style={{ fontSize: '12px', color: 'var(--outline)' }}>
                  {activeTicket.id}
                </span>
                <span style={{ color: 'var(--outline-variant)' }}>·</span>
                <span className="topbar-title" style={{ fontSize: '15px' }}>
                  {activeTicket.companyFull}
                </span>
                <button className="shield-pill" onClick={onOpenPiiAudit}>
                  <ShieldCheck size={13} />
                  <span>PII Shield Active · {activeTicket.maskedCount} masked</span>
                </button>
              </div>
              <div className="topbar-right">
                <button
                  className="btn"
                  onClick={() => onEscalateTicket(activeTicket.id)}
                  disabled={activeTicket.resolved}
                >
                  {activeTicket.escalated ? 'Escalated' : 'Escalate'}
                </button>
                <button
                  className="btn btn-primary"
                  onClick={() => onResolveTicket(activeTicket.id)}
                >
                  {activeTicket.resolved ? (
                    <>
                      <CheckCircle2 size={13} /> Resolved
                    </>
                  ) : (
                    'Resolve Ticket'
                  )}
                </button>
              </div>
            </header>

            <div className="chat-scroll" style={{ padding: '20px 26px', gap: '16px' }}>
              {/* Metadata Strip Card */}
              <div className="card meta-strip">
                <div>
                  <div className="meta-label">Requester</div>
                  <div className="meta-val">
                    {activeTicket.requester}{' '}
                    <span className="mono" style={{ fontWeight: 400, color: 'var(--outline)', fontSize: '11.5px' }}>
                      {activeTicket.maskedEmail}
                    </span>
                  </div>
                </div>
                <div>
                  <div className="meta-label">Business Unit</div>
                  <div className="meta-val">{activeTicket.businessUnit}</div>
                </div>
                <div>
                  <div className="meta-label">Linked Invoice</div>
                  <button
                    onClick={onJumpToAudit}
                    className="meta-val mono"
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      textDecoration: 'underline',
                      textUnderlineOffset: '2px',
                    }}
                    title="Open in Audit workspace"
                  >
                    {activeTicket.linkedInvoice} · {activeTicket.linkedAmount}
                  </button>
                </div>
                <div>
                  <div className="meta-label">SLA Target</div>
                  <div
                    className="meta-val mono"
                    style={{
                      color: activeTicket.resolved
                        ? 'var(--emerald)'
                        : activeTicket.priority === 'High'
                        ? 'var(--amber)'
                        : 'var(--on-surface)',
                    }}
                  >
                    {activeTicket.resolved ? 'Met · Closed' : activeTicket.slaRemaining}
                  </div>
                </div>
              </div>

              {/* Conversation Messages */}
              {activeTicket.messages.map((msg) => (
                <div key={msg.id} className="card card-padded" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                      <span className="avatar-circle">{msg.initials}</span>
                      <span className="display" style={{ fontSize: '13.5px', fontWeight: 600 }}>
                        {msg.author}
                      </span>
                      <span style={{ fontSize: '12px', color: 'var(--outline)' }}>{msg.org}</span>
                    </div>
                    <span className="mono" style={{ fontSize: '11px', color: 'var(--outline)' }}>
                      {msg.time}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '13.5px', lineHeight: '22px', color: 'var(--on-surface)' }}>
                    {msg.text}
                  </p>
                </div>
              ))}

              {/* AI Suggested Reply Card */}
              <div className="card card-padded" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className="brand-mark brand-mark-sm">T</span>
                    <span className="display" style={{ fontSize: '13.5px', fontWeight: 600 }}>
                      Tania · Suggested Reply
                    </span>
                  </div>
                  <span className="pill pill-emerald">{activeTicket.suggestedReply.badge}</span>
                </div>

                <p style={{ margin: 0, fontSize: '13.5px', lineHeight: '22px', color: 'var(--on-surface)' }}>
                  {activeTicket.suggestedReply.text}
                </p>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap',
                    paddingTop: '4px',
                  }}
                >
                  <div className="citation-row">
                    {activeTicket.suggestedReply.citations.map((cit) => (
                      <button
                        key={cit}
                        className="citation-chip"
                        onClick={() => onInspectFileByName(cit)}
                      >
                        {cit.includes('.xlsx') ? (
                          <FileSpreadsheet size={12} style={{ color: 'var(--outline)' }} />
                        ) : (
                          <FileText size={12} style={{ color: 'var(--outline)' }} />
                        )}
                        <span>{cit}</span>
                      </button>
                    ))}
                  </div>
                  <button
                    className="btn btn-sm"
                    onClick={() => setDraft(activeTicket.suggestedReply.text)}
                  >
                    Insert Draft
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Reply Composer */}
            <form className="composer-dock" style={{ padding: '12px 26px 18px' }} onSubmit={handleSend}>
              <div className="composer-box">
                <Paperclip size={15} style={{ color: 'var(--outline)', flexShrink: 0 }} />
                <input
                  className="composer-input"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={`Reply to ${activeTicket.requesterFull} (${activeTicket.id})...`}
                />
                <button type="submit" className="send-btn" title="Send reply (offline demo)">
                  <ArrowUp size={15} />
                </button>
              </div>
            </form>
          </section>
        )}
      </div>
    </div>
  );
}
