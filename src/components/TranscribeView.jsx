import React, { useRef, useState, useEffect } from 'react';
import {
  ShieldCheck,
  Upload,
  Play,
  Pause,
  Download,
  Send,
  Loader2,
  FileText,
  Mic,
  Trash2,
  ArrowUpRight,
} from 'lucide-react';
import { formatTime, pluralMk } from '../data/config';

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
  onDeleteRecording,
  onActionNavigate,
  onOpenPiiAudit,
}) {
  const activeRec = recordings.find((r) => r.id === selectedRecId) || recordings[0] || null;
  const audioInputRef = useRef(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [speed, setSpeed] = useState(1.0);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentSec(0);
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

  const handleAudioChange = (e) => {
    const file = e.target.files?.[0];
    if (file) onUploadAudio(file);
    e.target.value = '';
  };

  const progressRatio = activeRec ? Math.min(1, currentSec / Math.max(1, activeRec.durationSec)) : 0;
  const playheadIdx = currentSec > 0 ? Math.floor(progressRatio * (WAVE_HEIGHTS.length - 1)) : -1;

  const cycleSpeed = () => {
    const speeds = [1.0, 1.25, 1.5, 2.0];
    setSpeed(speeds[(speeds.indexOf(speed) + 1) % speeds.length]);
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

      <div className="split-workspace transcribe-split-workspace">
        <section className="list-rail">
          <div className="rail-header">
            <div className="rail-header-row">
              <div>
                <div className="topbar-title" style={{ fontSize: '15px' }}>
                  Транскрипција
                </div>
                <div className="mono" style={{ fontSize: '10.5px', color: 'var(--outline)', marginTop: '2px' }}>
                  {pluralMk(recordings.length, 'зачувана', 'зачувани')} · Whisper MK
                </div>
              </div>
              <button
                className="btn btn-sm btn-primary"
                onClick={() => audioInputRef.current?.click()}
                disabled={uploadingAudio}
              >
                {uploadingAudio ? <Loader2 size={12} className="spin" /> : <Upload size={12} />}
                <span>{uploadingAudio ? 'Обработка…' : 'Прикачи аудио'}</span>
              </button>
            </div>
            <div style={{ fontSize: '11px', color: 'var(--outline)', lineHeight: '16px' }}>
              Whisper ASR, автоматска PII заштита, AI препознавање на улоги и трајно зачувување.
            </div>
          </div>

          <div className="rail-list">
            {recordings.length === 0 ? (
              <div style={{ padding: '24px 16px', fontSize: '12px', color: 'var(--outline)', textAlign: 'center' }}>
                Сè уште нема зачувани транскрипти.
              </div>
            ) : (
              recordings.map((rec) => {
                const isActive = activeRec && rec.id === activeRec.id;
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
              })
            )}
          </div>
        </section>

        {!activeRec ? (
          <section className="detail-pane">
            <header className="topbar desktop-only-topbar" style={{ padding: '0 22px' }}>
              <span className="topbar-title">Транскрипција и Препознавање на улоги</span>
              <button className="shield-pill" onClick={onOpenPiiAudit}>
                <ShieldCheck size={13} />
                <span>PII Заштита активна</span>
              </button>
            </header>
            <div className="not-added-wrap">
              <div className="not-added-card">
                <Mic size={26} style={{ color: 'var(--primary)' }} />
                <h2 className="display" style={{ margin: 0, fontSize: '19px', fontWeight: 600 }}>
                  Прикачете аудио снимка (.wav / .mp3)
                </h2>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--on-surface-variant)', lineHeight: '20px' }}>
                  Tania користи VEZILKA <strong>Whisper</strong> за македонска транскрипција,{' '}
                  <span className="mono">gliner-ner</span> за маскирање лични податоци,{' '}
                  <span className="mono">qwen4-13</span> за препознавање улоги и автоматски ја зачувува датотеката во{' '}
                  <span className="mono">.stack-data/transcripts/</span>.
                </p>
                <button
                  className="btn btn-primary"
                  onClick={() => audioInputRef.current?.click()}
                  disabled={uploadingAudio}
                >
                  {uploadingAudio ? <Loader2 size={14} className="spin" /> : <Upload size={14} />}
                  <span>{uploadingAudio ? 'Транскрибирање…' : 'Прикачи прва аудио снимка'}</span>
                </button>
              </div>
            </div>
          </section>
        ) : (
          <section className="detail-pane">
            <header className="topbar transcribe-detail-topbar" style={{ padding: '0 22px' }}>
              <div className="topbar-left">
                <span className="pill-mono" style={{ flexShrink: 0 }}>
                  {activeRec.id}
                </span>
                <span className="topbar-title" style={{ fontSize: '15px' }} title={activeRec.title}>
                  {activeRec.title}
                </span>
                <button className="shield-pill" style={{ whiteSpace: 'nowrap', flexShrink: 0 }} onClick={onOpenPiiAudit}>
                  <ShieldCheck size={13} style={{ flexShrink: 0 }} />
                  <span>PII · {activeRec.maskedCount} маскирани</span>
                </button>
              </div>
              <div className="topbar-right">
                {onDeleteRecording && (
                  <button
                    className="btn-danger-icon"
                    onClick={() => onDeleteRecording(activeRec.id)}
                    title="Избриши зачуван транскрипт"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
                <button className="btn" onClick={() => onExportTxt(activeRec)}>
                  <Download size={13} />
                  <span>Преземи TXT</span>
                </button>
                <button className="btn btn-primary" onClick={() => onSendToAudit(activeRec)}>
                  <Send size={12} />
                  <span>Испрати во Ревизија</span>
                </button>
              </div>
            </header>

            <div className="view-scroll transcribe-scroll" style={{ padding: '20px 26px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {activeRec.savedFile && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11.5px', color: 'var(--outline)' }}>
                  <FileText size={13} style={{ flexShrink: 0 }} />
                  <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    Зачуван транскрипт: <span className="mono">{activeRec.savedFile}</span>
                  </span>
                </div>
              )}

              <div className="card audio-card">
                <button className="play-btn" onClick={() => setIsPlaying((p) => !p)}>
                  {isPlaying ? <Pause size={16} /> : <Play size={16} style={{ marginLeft: '2px' }} />}
                </button>

                <span className="mono audio-time-label" style={{ fontSize: '12px', color: 'var(--on-surface-variant)', minWidth: '94px' }}>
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
                    Извлечени одлуки и задачи
                  </span>
                  <span className="pill pill-emerald">{activeRec.actions.length} задачи</span>
                </div>

                <div className="action-chips-grid">
                  {activeRec.actions.map((act) => (
                    <button key={act.id} className="action-chip-card" onClick={() => onActionNavigate(act)}>
                      <span>{act.label}</span>
                      <span
                        className="mono"
                        style={{
                          fontSize: '11px',
                          color: 'var(--outline)',
                          flexShrink: 0,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                        }}
                      >
                        {act.targetLabel}
                        <ArrowUpRight size={12} />
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="card" style={{ overflow: 'hidden' }}>
                {(() => {
                  const speakerPalette = ['var(--primary)', 'var(--emerald)', 'var(--amber)', 'var(--secondary)'];
                  const speakerOrder = [];
                  return activeRec.turns.map((turn, idx) => {
                    const spKey = String(turn.speaker || 'Говорник 1');
                    if (!speakerOrder.includes(spKey)) speakerOrder.push(spKey);
                    const dotColor = speakerPalette[speakerOrder.indexOf(spKey) % speakerPalette.length];
                    const nextSec = activeRec.turns[idx + 1]?.sec ?? activeRec.durationSec + 1;
                    const isActiveTurn = currentSec >= turn.sec && currentSec < nextSec;
                    return (
                      <div
                        key={turn.id}
                        className={`transcript-turn ${isActiveTurn ? 'active-turn' : ''}`}
                        onClick={() => setCurrentSec(turn.sec)}
                        style={{ cursor: 'pointer', borderLeft: `3px solid ${dotColor}` }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            justifyContent: 'space-between',
                            gap: '10px',
                            marginBottom: '6px',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span
                              style={{
                                width: '8px',
                                height: '8px',
                                borderRadius: '9999px',
                                background: dotColor,
                                display: 'inline-block',
                              }}
                            />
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
                                Клучна одлука
                              </span>
                            )}
                            {isActiveTurn && currentSec > 0 && (
                              <span className="pill pill-emerald" style={{ fontSize: '10px', padding: '1px 6px' }}>
                                Активен дел
                              </span>
                            )}
                          </div>
                          <span className="mono" style={{ fontSize: '11px', color: 'var(--outline)', flexShrink: 0, marginTop: '2px' }}>
                            {turn.time}
                          </span>
                        </div>
                        <p style={{ margin: 0, fontSize: '13.5px', lineHeight: '22px', color: 'var(--on-surface)' }}>
                          {renderTextWithPiiTokens(turn.text, onOpenPiiAudit)}
                        </p>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
