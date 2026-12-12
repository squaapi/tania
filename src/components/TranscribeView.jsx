import React, { useRef, useState, useEffect } from 'react';
import {
  ShieldCheck,
  Mic,
  Upload,
  Play,
  Pause,
  Download,
  Send,
  Loader2,
  FileText,
} from 'lucide-react';
import { formatTime } from '../data/mockData';

const WAVE_HEIGHTS = [
  10, 14, 24, 16, 28, 20, 32, 22, 18, 26, 30, 16, 22, 14, 20, 26, 18, 12, 24, 16,
  20, 14, 18, 28, 20, 14, 16, 22, 12, 18, 24, 14, 16, 20, 12, 16, 10, 14, 18, 12,
];

function renderTextWithPiiTokens(text, onOpenPiiAudit) {
  const parts = String(text || '').split(/(\[[A-Z0-9_]+\])/g);
  return parts.map((part, idx) => {
    if (/^\[[A-Z0-9_]+\]$/.test(part)) {
      return (
        <button key={idx} className="pii-token" onClick={onOpenPiiAudit} style={{ margin: '0 2px' }}>
          {part}
        </button>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export default function TranscribeView({
  recordings,
  selectedRecId,
  onSelectRec,
  onUploadAudio,
  uploadingAudio,
  onExportTxt,
  onSendToAudit,
  onActionNavigate,
  onOpenPiiAudit,
}) {
  const activeRec = recordings.find((r) => r.id === selectedRecId) || recordings[0];
  const audioInputRef = useRef(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(activeRec?.initialSec || 0);
  const [speed, setSpeed] = useState(1.0);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentSec(activeRec?.initialSec || 0);
  }, [activeRec?.id]);

  useEffect(() => {
    if (!isPlaying || !activeRec) return undefined;
    const interval = setInterval(() => {
      setCurrentSec((prev) => {
        if (prev + speed >= activeRec.durationSec) {
          setIsPlaying(false);
          return activeRec.durationSec;
        }
        return prev + speed;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isPlaying, speed, activeRec?.durationSec]);

  if (!activeRec) return null;

  const progressRatio = Math.min(1, currentSec / Math.max(1, activeRec.durationSec));
  const playheadIdx = Math.floor(progressRatio * (WAVE_HEIGHTS.length - 1));

  const cycleSpeed = () => {
    const speeds = [1.0, 1.25, 1.5, 2.0];
    setSpeed(speeds[(speeds.indexOf(speed) + 1) % speeds.length]);
  };

  const handleAudioChange = (e) => {
    const file = e.target.files?.[0];
    if (file) onUploadAudio(file);
    e.target.value = '';
  };

  return (
    <div className="main-area">
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*,.wav,.mp3,.m4a,.ogg,.webm"
        style={{ display: 'none' }}
        onChange={handleAudioChange}
      />

      <div className="split-workspace">
        {/* Session Rail */}
        <section className="list-rail">
          <div className="rail-header">
            <div className="rail-header-row">
              <div>
                <div className="topbar-title" style={{ fontSize: '15px' }}>
                  Transcribe
                </div>
                <div className="mono" style={{ fontSize: '10.5px', color: 'var(--outline)', marginTop: '2px' }}>
                  {recordings.length} Saved · Whisper MK / Role AI
                </div>
              </div>
              <button
                className="btn btn-sm btn-primary"
                onClick={() => audioInputRef.current?.click()}
                disabled={uploadingAudio}
              >
                {uploadingAudio ? <Loader2 size={12} className="spin" /> : <Upload size={12} />}
                <span>{uploadingAudio ? 'Transcribing…' : 'Upload Audio'}</span>
              </button>
            </div>
            <div style={{ fontSize: '11px', color: 'var(--outline)', lineHeight: '16px' }}>
              Whisper ASR + <span className="mono">gliner-ner</span> PII Shield + LLM role attribution, saved to{' '}
              <span className="mono">.stack-data/transcripts/</span>.
            </div>
          </div>

          <div className="rail-list">
            {recordings.map((rec) => {
              const isActive = rec.id === activeRec.id;
              return (
                <button
                  key={rec.id}
                  className={`rail-item ${isActive ? 'active' : ''}`}
                  onClick={() => onSelectRec(rec.id)}
                >
                  <div className="rail-item-top">
                    <span className="mono" style={{ fontSize: '11px', color: 'var(--outline)' }}>
                      {rec.id} · {rec.langs}
                    </span>
                    <span className="pill pill-emerald" style={{ fontSize: '10px', padding: '1px 6px' }}>
                      {rec.status}
                    </span>
                  </div>
                  <div className="rail-item-title">{rec.title}</div>
                  <div className="rail-item-foot">
                    <span>
                      {rec.duration} · {rec.speakers}
                    </span>
                    <span>{rec.dateLabel}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Recording Detail Pane */}
        <section className="detail-pane">
          <header className="topbar" style={{ padding: '0 22px' }}>
            <div className="topbar-left">
              <span className="mono" style={{ fontSize: '12px', color: 'var(--outline)' }}>
                {activeRec.id}
              </span>
              <span style={{ color: 'var(--outline-variant)' }}>·</span>
              <span className="topbar-title" style={{ fontSize: '15px' }}>
                {activeRec.title}
              </span>
              <button className="shield-pill" onClick={onOpenPiiAudit}>
                <ShieldCheck size={13} />
                <span>PII Shield Active · {activeRec.maskedCount} masked</span>
              </button>
            </div>
            <div className="topbar-right">
              <button className="btn" onClick={() => onExportTxt(activeRec)}>
                <Download size={13} />
                <span>Download Saved TXT</span>
              </button>
              <button className="btn btn-primary" onClick={() => onSendToAudit(activeRec)}>
                <Send size={12} />
                <span>Send to Audit</span>
              </button>
            </div>
          </header>

          <div className="view-scroll" style={{ padding: '20px 26px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {activeRec.savedFile && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11.5px', color: 'var(--outline)' }}>
                <FileText size={13} />
                <span>
                  Saved on server: <span className="mono">.stack-data/transcripts/{activeRec.savedFile}</span>
                </span>
              </div>
            )}

            <div className="card audio-card">
              <button className="play-btn" onClick={() => setIsPlaying((p) => !p)}>
                {isPlaying ? <Pause size={16} /> : <Play size={16} style={{ marginLeft: '2px' }} />}
              </button>

              <span className="mono" style={{ fontSize: '12px', color: 'var(--on-surface-variant)', minWidth: '94px' }}>
                {formatTime(currentSec)} / {activeRec.duration}
              </span>

              <div className="waveform">
                {WAVE_HEIGHTS.map((height, idx) => {
                  const isPlayed = idx < playheadIdx;
                  const isHead = idx === playheadIdx;
                  return (
                    <div
                      key={idx}
                      className={`wave-bar ${isHead ? 'head' : isPlayed ? 'played' : ''}`}
                      style={{ height: `${height}px` }}
                      onClick={() =>
                        setCurrentSec(Math.round((idx / (WAVE_HEIGHTS.length - 1)) * activeRec.durationSec))
                      }
                    />
                  );
                })}
              </div>

              <button className="pill-mono" style={{ cursor: 'pointer' }} onClick={cycleSpeed}>
                {speed.toFixed(speed % 1 === 0 ? 1 : 2)}x
              </button>
            </div>

            <div className="card card-padded" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className="display" style={{ fontSize: '13.5px', fontWeight: 600 }}>
                  Extracted Decisions &amp; Action Items
                </span>
                <span className="pill pill-emerald">{activeRec.actions.length} Synced</span>
              </div>

              <div className="action-chips-grid">
                {activeRec.actions.map((act) => (
                  <button key={act.id} className="action-chip-card" onClick={() => onActionNavigate(act)}>
                    <span>{act.label}</span>
                    <span className="mono" style={{ fontSize: '11px', color: 'var(--outline)', flexShrink: 0 }}>
                      {act.targetLabel}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="card" style={{ overflow: 'hidden' }}>
              {activeRec.turns.map((turn, idx) => {
                const nextSec = activeRec.turns[idx + 1]?.sec ?? activeRec.durationSec + 1;
                const isActiveTurn = currentSec >= turn.sec && currentSec < nextSec;
                return (
                  <div
                    key={turn.id}
                    className={`transcript-turn ${isActiveTurn ? 'active-turn' : ''}`}
                    onClick={() => setCurrentSec(turn.sec)}
                    style={{ cursor: 'pointer' }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        marginBottom: '6px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span className="display" style={{ fontSize: '13.5px', fontWeight: 600 }}>
                          {turn.speaker}
                        </span>
                        {turn.role && (
                          <span className="pill pill-neutral" style={{ fontSize: '10.5px', padding: '1px 7px' }}>
                            {turn.role}
                          </span>
                        )}
                        {turn.keyDecision && (
                          <span className="pill pill-amber" style={{ fontSize: '10.5px', padding: '1px 7px' }}>
                            Key Decision
                          </span>
                        )}
                      </div>
                      <span className="mono" style={{ fontSize: '11px', color: 'var(--outline)' }}>
                        {turn.time}
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: '13.5px', lineHeight: '22px', color: 'var(--on-surface)' }}>
                      {renderTextWithPiiTokens(turn.text, onOpenPiiAudit)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
