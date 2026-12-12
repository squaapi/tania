import React, { useRef, useState, useEffect, useCallback } from 'react';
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
  Volume2,
} from 'lucide-react';
import { formatTime, pluralMk } from '../data/config';

const FALLBACK_WAVE_HEIGHTS = [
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

function analyzeAudioBuffer(buffer, bars = 40) {
  const numCh = buffer.numberOfChannels;
  let peak = 0;
  for (let ch = 0; ch < numCh; ch += 1) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < data.length; i += 1) {
      const v = Math.abs(data[i]);
      if (v > peak) peak = v;
    }
  }
  // Peak-normalize up to 0.94 (-0.5 dBFS) without clipping, max 16x (+24 dB)
  const targetPeak = 0.94;
  const gain = peak > 0.0008 ? Math.min(16.0, Math.max(1.0, targetPeak / peak)) : 1.0;
  const gainDb = gain > 1.02 ? Number((20 * Math.log10(gain)).toFixed(1)) : 0;

  // Build real 40-bar visual waveform from channel 0
  const ch0 = buffer.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(ch0.length / bars));
  const rawBars = [];
  let maxRms = 0.001;
  for (let b = 0; b < bars; b += 1) {
    let sumSq = 0;
    const start = b * blockSize;
    const end = Math.min(ch0.length, start + blockSize);
    for (let i = start; i < end; i += 1) {
      sumSq += ch0[i] * ch0[i];
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - start));
    rawBars.push(rms);
    if (rms > maxRms) maxRms = rms;
  }
  const heights = rawBars.map((r) => Math.max(7, Math.min(32, Math.round((r / maxRms) * 30) + 4)));
  return { gain, gainDb, heights };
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
  autoNormalizeAudio = true,
  onOpenContextMenu,
}) {
  const activeRec = recordings.find((r) => r.id === selectedRecId) || recordings[0] || null;
  const audioInputRef = useRef(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [speed, setSpeed] = useState(1.0);
  const [waveHeights, setWaveHeights] = useState(FALLBACK_WAVE_HEIGHTS);
  const [audioDuration, setAudioDuration] = useState(0);
  const [appliedGainDb, setAppliedGainDb] = useState(0);
  const [audioReady, setAudioReady] = useState(false);

  // Web Audio API refs for true peak-normalized, non-clipping playback
  const audioCtxRef = useRef(null);
  const audioBufferRef = useRef(null);
  const sourceNodeRef = useRef(null);
  const gainNodeRef = useRef(null);
  const computedGainRef = useRef(1.0);
  const playStartCtxTimeRef = useRef(0);
  const playStartOffsetRef = useRef(0);
  const rafRef = useRef(null);

  const stopAudioSource = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.onended = null;
        sourceNodeRef.current.stop();
        sourceNodeRef.current.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      sourceNodeRef.current = null;
    }
  }, []);

  // Load & decode real audio buffer when selected recording changes
  useEffect(() => {
    let cancelled = false;
    stopAudioSource();
    setIsPlaying(false);
    setCurrentSec(0);
    setAudioReady(false);
    setWaveHeights(FALLBACK_WAVE_HEIGHTS);
    setAudioDuration(activeRec?.durationSec || 0);
    setAppliedGainDb(activeRec?.audioGainDb || 0);
    audioBufferRef.current = null;
    computedGainRef.current = 1.0;

    async function loadAudio() {
      if (!activeRec?.hasAudio || !activeRec?.audioUrl) return;
      try {
        const res = await fetch(activeRec.audioUrl);
        if (!res.ok || cancelled) return;
        const arr = await res.arrayBuffer();
        if (cancelled) return;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const decoded = await audioCtxRef.current.decodeAudioData(arr.slice(0));
        if (cancelled) return;
        audioBufferRef.current = decoded;
        const { gain, gainDb, heights } = analyzeAudioBuffer(decoded, 40);
        computedGainRef.current = gain;
        setWaveHeights(heights);
        setAudioDuration(Math.max(1, decoded.duration));
        const totalBoostDb = Number(((activeRec.audioGainDb || 0) + (autoNormalizeAudio ? gainDb : 0)).toFixed(1));
        setAppliedGainDb(totalBoostDb);
        setAudioReady(true);
      } catch {
        if (!cancelled) setAudioReady(false);
      }
    }

    loadAudio();
    return () => {
      cancelled = true;
      stopAudioSource();
    };
  }, [activeRec?.id, activeRec?.audioUrl, activeRec?.hasAudio, activeRec?.audioGainDb, autoNormalizeAudio, stopAudioSource]);

  const effectiveDuration = Math.max(1, audioDuration || activeRec?.durationSec || 1);

  const startRealPlayback = useCallback(
    async (offsetSec, rateVal) => {
      const buf = audioBufferRef.current;
      const ctx = audioCtxRef.current;
      if (!buf || !ctx) return false;
      stopAudioSource();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      const source = ctx.createBufferSource();
      source.buffer = buf;
      source.playbackRate.value = rateVal;

      const gainNode = ctx.createGain();
      gainNode.gain.value = autoNormalizeAudio ? computedGainRef.current : 1.0;

      // Brickwall lookahead-style limiter so peaks NEVER clip past -0.5 dBFS
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -1.5;
      limiter.knee.value = 3.0;
      limiter.ratio.value = 20.0;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.08;

      source.connect(gainNode);
      gainNode.connect(limiter);
      limiter.connect(ctx.destination);

      const safeOffset = Math.max(0, Math.min(offsetSec, Math.max(0, buf.duration - 0.05)));
      playStartCtxTimeRef.current = ctx.currentTime;
      playStartOffsetRef.current = safeOffset;
      sourceNodeRef.current = source;
      gainNodeRef.current = gainNode;

      source.onended = () => {
        if (sourceNodeRef.current === source) {
          sourceNodeRef.current = null;
          setIsPlaying(false);
          setCurrentSec(buf.duration);
        }
      };

      source.start(0, safeOffset);

      const tick = () => {
        if (!sourceNodeRef.current || !audioCtxRef.current) return;
        const elapsed = (audioCtxRef.current.currentTime - playStartCtxTimeRef.current) * rateVal;
        const pos = Math.min(buf.duration, playStartOffsetRef.current + elapsed);
        setCurrentSec(pos);
        if (pos < buf.duration) {
          rafRef.current = requestAnimationFrame(tick);
        }
      };
      rafRef.current = requestAnimationFrame(tick);
      return true;
    },
    [autoNormalizeAudio, stopAudioSource]
  );

  // Fallback simulated timer ONLY when recording has no audio file saved (legacy recordings)
  useEffect(() => {
    if (!isPlaying || !activeRec || audioReady) return undefined;
    const interval = setInterval(() => {
      setCurrentSec((prev) => {
        if (prev + speed >= effectiveDuration) {
          setIsPlaying(false);
          return effectiveDuration;
        }
        return prev + speed;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isPlaying, speed, effectiveDuration, activeRec, audioReady]);

  // Update gain live when autoNormalizeAudio changes
  useEffect(() => {
    if (gainNodeRef.current && audioCtxRef.current) {
      gainNodeRef.current.gain.setTargetAtTime(
        autoNormalizeAudio ? computedGainRef.current : 1.0,
        audioCtxRef.current.currentTime,
        0.02
      );
    }
  }, [autoNormalizeAudio]);

  const togglePlay = async () => {
    if (!activeRec) return;
    if (isPlaying) {
      stopAudioSource();
      setIsPlaying(false);
      return;
    }
    const nextStart = currentSec >= effectiveDuration - 0.15 ? 0 : currentSec;
    if (audioReady) {
      const ok = await startRealPlayback(nextStart, speed);
      if (ok) {
        setIsPlaying(true);
        return;
      }
    }
    setCurrentSec(nextStart);
    setIsPlaying(true);
  };

  const seekTo = async (targetSec) => {
    const clamped = Math.max(0, Math.min(effectiveDuration, targetSec));
    setCurrentSec(clamped);
    if (isPlaying && audioReady) {
      await startRealPlayback(clamped, speed);
    }
  };

  const cycleSpeed = async () => {
    const speeds = [1.0, 1.25, 1.5, 2.0];
    const nextSpeed = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
    setSpeed(nextSpeed);
    if (isPlaying && audioReady) {
      await startRealPlayback(currentSec, nextSpeed);
    }
  };

  const handleAudioChange = (e) => {
    const file = e.target.files?.[0];
    if (file) onUploadAudio(file);
    e.target.value = '';
  };

  const progressRatio = activeRec ? Math.min(1, currentSec / effectiveDuration) : 0;
  const playheadIdx = currentSec > 0 ? Math.floor(progressRatio * (waveHeights.length - 1)) : -1;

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
              Whisper ASR, автоматска нормализација на звук без клипирање, PII заштита и препознавање улоги.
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
                    onContextMenu={(e) => {
                      if (!onOpenContextMenu) return;
                      e.preventDefault();
                      e.stopPropagation();
                      onOpenContextMenu(e, rec.title, [
                        { label: 'Преземи TXT', icon: Download, onClick: () => onExportTxt(rec) },
                        { label: 'Испрати во Ревизија', icon: Send, onClick: () => onSendToAudit(rec) },
                        { divider: true },
                        { label: 'Избриши транскрипт', icon: Trash2, danger: true, onClick: () => onDeleteRecording?.(rec.id) },
                      ]);
                    }}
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
                  Прикачете аудио снимка (.wav / .mp3 / .m4a)
                </h2>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--on-surface-variant)', lineHeight: '20px' }}>
                  Tania автоматски го нормализира нивото на звукот без клипирање, користи VEZILKA{' '}
                  <strong>Whisper</strong> за македонска транскрипција, маскира лични податоци и препознава улоги.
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
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                {activeRec.savedFile ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11.5px', color: 'var(--outline)', minWidth: 0 }}>
                    <FileText size={13} style={{ flexShrink: 0 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      Зачуван транскрипт: <span className="mono">{activeRec.savedFile}</span>
                    </span>
                  </div>
                ) : <div />}

                {audioReady && (
                  <span
                    className={`pill ${autoNormalizeAudio ? 'pill-emerald' : 'pill-neutral'} mono`}
                    style={{ fontSize: '10.5px' }}
                    title="Пик-нормализација до -0.5 dBFS со лимитер против клипирање"
                  >
                    <Volume2 size={11} />
                    {autoNormalizeAudio
                      ? appliedGainDb > 0
                        ? `Нормализирано +${appliedGainDb} dB (без клипирање)`
                        : 'Оптимално ниво (-0.5 dBFS)'
                      : 'Оригинално аудио ниво'}
                  </span>
                )}
              </div>

              <div className="card audio-card">
                <button className="play-btn" onClick={togglePlay} title={isPlaying ? 'Паузирај' : 'Пушти аудио'}>
                  {isPlaying ? <Pause size={16} /> : <Play size={16} style={{ marginLeft: '2px' }} />}
                </button>

                <span className="mono audio-time-label" style={{ fontSize: '12px', color: 'var(--on-surface-variant)', minWidth: '94px' }}>
                  {formatTime(currentSec)} / {formatTime(effectiveDuration)}
                </span>

                <div className="waveform">
                  {waveHeights.map((height, idx) => {
                    const isPlayed = idx < playheadIdx;
                    const isHead = idx === playheadIdx;
                    return (
                      <div
                        key={idx}
                        className={`wave-bar ${isHead ? 'head' : isPlayed ? 'played' : ''}`}
                        style={{ height: `${height}px` }}
                        onClick={() => seekTo((idx / Math.max(1, waveHeights.length - 1)) * effectiveDuration)}
                      />
                    );
                  })}
                </div>

                <button className="pill-mono" style={{ cursor: 'pointer' }} onClick={cycleSpeed} title="Брзина на репродукција">
                  {speed.toFixed(speed % 1 === 0 ? 1 : 2)}x
                </button>
              </div>

              <div className="card card-padded" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span className="display" style={{ fontSize: '13.5px', fontWeight: 600 }}>
                    Извлечени одлуки и задачи
                  </span>
                  <span className="pill pill-emerald">{pluralMk(activeRec.actions.length, 'задача', 'задачи')}</span>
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
                    const nextSec = activeRec.turns[idx + 1]?.sec ?? effectiveDuration + 1;
                    const isActiveTurn = currentSec >= turn.sec && currentSec < nextSec;
                    return (
                      <div
                        key={turn.id}
                        className={`transcript-turn ${isActiveTurn && currentSec > 0 ? 'active-turn' : ''}`}
                        onClick={() => seekTo(turn.sec)}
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
