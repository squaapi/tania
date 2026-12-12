import React, { useState } from 'react';
import {
  CheckSquare,
  Square,
  Plus,
  Trash2,
  ShieldCheck,
  Sparkles,
  Calendar,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  Mic,
} from 'lucide-react';
import { pluralMk } from '../data/config';

const PRIORITIES = ['Висок', 'Среден', 'Низок'];
const STATUSES = ['Отворена', 'Во тек', 'Завршена'];

export default function TasksView({
  activeOrg,
  activeMember,
  members = [],
  tasks = [],
  syncedTasks = [],
  openFlagsCount = 0,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onSyncFlags,
  onToggleSyncedTask,
  onNavigateExt,
  onOpenPiiAudit,
  onOpenContextMenu,
}) {
  const [title, setTitle] = useState('');
  const [assignee, setAssignee] = useState(activeMember?.name || 'Администратор');
  const [priority, setPriority] = useState('Среден');
  const [dueDate, setDueDate] = useState('');
  const [filter, setFilter] = useState('ALL'); // ALL | OPEN | IN_PROGRESS | DONE | SYNCED

  const openCount = tasks.filter((t) => t.status === 'Отворена').length;
  const inProgCount = tasks.filter((t) => t.status === 'Во тек').length;
  const doneCount = tasks.filter((t) => t.status === 'Завршена').length;
  const totalAll = tasks.length + syncedTasks.length;
  const doneAll = doneCount + syncedTasks.filter((s) => s.done).length;
  const progressPct = totalAll > 0 ? Math.round((doneAll / totalAll) * 100) : 0;

  const filteredTasks = tasks.filter((t) => {
    if (filter === 'OPEN') return t.status === 'Отворена';
    if (filter === 'IN_PROGRESS') return t.status === 'Во тек';
    if (filter === 'DONE') return t.status === 'Завршена';
    if (filter === 'SYNCED') return false;
    return true;
  });

  const showSyncedSection = (filter === 'ALL' || filter === 'SYNCED') && syncedTasks.length > 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    onCreateTask({
      title: title.trim(),
      assignee: assignee || activeMember?.name || 'Администратор',
      priority,
      due_date: dueDate,
    });
    setTitle('');
    setDueDate('');
  };

  const priorityPillClass = (p) =>
    p === 'Висок' ? 'pill-error' : p === 'Среден' ? 'pill-amber' : 'pill-neutral';

  return (
    <div className="main-area">
      <header className="topbar desktop-only-topbar">
        <div className="topbar-left">
          <span className="topbar-title">Задачи</span>
          <span className="pill-mono hide-compact-desktop">{activeOrg.name}</span>
          <span className="pill pill-emerald tabular" style={{ fontSize: '10.5px' }}>
            {progressPct}% завршено
          </span>
        </div>
        <div className="topbar-right">
          {openFlagsCount > 0 && (
            <button className="btn btn-sm" onClick={onSyncFlags}>
              <Sparkles size={13} style={{ color: 'var(--amber)' }} />
              <span>Увези ДДВ ознаки ({openFlagsCount})</span>
            </button>
          )}
          <button className="shield-pill" onClick={onOpenPiiAudit}>
            <ShieldCheck size={14} />
            <span>PII Заштита активна</span>
          </button>
        </div>
      </header>

      <div className="view-scroll">
        <div className="welcome-row">
          <div>
            <div
              className="mobile-only mono"
              style={{
                fontSize: '10.5px',
                color: 'var(--outline)',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                marginBottom: '4px',
              }}
            >
              Задачи · {progressPct}% завршено
            </div>
            <h1 className="welcome-title">Тимски задачи и следење</h1>
            <p className="welcome-sub">
              Управувајте со обврски, рокови, ДДВ проверки од Ревизија и извлечени одлуки од Транскрипција.
            </p>
          </div>
          {openFlagsCount > 0 && (
            <button className="btn btn-sm mobile-only" onClick={onSyncFlags}>
              <Sparkles size={12} style={{ color: 'var(--amber)' }} />
              <span>Увези ДДВ ознаки ({openFlagsCount})</span>
            </button>
          )}
        </div>

        {/* 4 KPI картички */}
        <div className="kpi-grid-4">
          <div className="card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Вкупно задачи</span>
              <span className="pill pill-neutral tabular kpi-badge">{progressPct}%</span>
            </div>
            <div className="kpi-value-row">
              <span className="kpi-value tabular">{totalAll}</span>
            </div>
          </div>

          <div className="card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Отворени</span>
              <span className="pill pill-amber kpi-badge">За работа</span>
            </div>
            <div className="kpi-value-row">
              <span className="kpi-value tabular">{openCount}</span>
            </div>
          </div>

          <div className="card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Во тек</span>
              <span className="pill pill-neutral kpi-badge">Активни</span>
            </div>
            <div className="kpi-value-row">
              <span className="kpi-value tabular">{inProgCount}</span>
            </div>
          </div>

          <div className="card kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">Завршени</span>
              <span className="pill pill-emerald kpi-badge">SQLite</span>
            </div>
            <div className="kpi-value-row">
              <span className="kpi-value tabular">{doneAll}</span>
            </div>
          </div>
        </div>

        {/* Брзо креирање задача */}
        <form className="card card-padded task-create-form" onSubmit={handleSubmit}>
          <div className="task-form-grid">
            <input
              className="composer-box task-title-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Додај нова задача (пр. Испрати ДДВ пријава до петок)…"
            />

            <select
              className="composer-box task-field"
              style={{ color: 'var(--on-surface)', background: 'var(--surface-lowest)' }}
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
              title="Додели на член"
            >
              {members.map((m) => (
                <option key={m.id} value={m.name}>
                  {m.name}
                </option>
              ))}
            </select>

            <select
              className="composer-box task-field"
              style={{ color: 'var(--on-surface)', background: 'var(--surface-lowest)' }}
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              title="Приоритет"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  Приоритет: {p}
                </option>
              ))}
            </select>

            <input
              type="date"
              className="composer-box task-field"
              style={{ color: 'var(--on-surface)', background: 'var(--surface-lowest)' }}
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              title="Краен рок (опционално)"
            />

            <button type="submit" className="btn btn-primary task-add-btn" disabled={!title.trim()}>
              <Plus size={14} />
              <span>Додај</span>
            </button>
          </div>
        </form>

        {/* Филтри */}
        <div className="card" style={{ overflow: 'hidden', marginTop: '14px' }}>
          <div
            style={{
              padding: '12px 16px',
              borderBottom: '1px solid var(--outline-variant)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              flexWrap: 'wrap',
            }}
          >
            <div className="filter-pills">
              <button className={`filter-pill ${filter === 'ALL' ? 'active' : ''}`} onClick={() => setFilter('ALL')}>
                Сите ({totalAll})
              </button>
              <button className={`filter-pill ${filter === 'OPEN' ? 'active' : ''}`} onClick={() => setFilter('OPEN')}>
                Отворени ({openCount})
              </button>
              <button
                className={`filter-pill ${filter === 'IN_PROGRESS' ? 'active' : ''}`}
                onClick={() => setFilter('IN_PROGRESS')}
              >
                Во тек ({inProgCount})
              </button>
              <button className={`filter-pill ${filter === 'DONE' ? 'active' : ''}`} onClick={() => setFilter('DONE')}>
                Завршени ({doneCount})
              </button>
              {syncedTasks.length > 0 && (
                <button
                  className={`filter-pill ${filter === 'SYNCED' ? 'active' : ''}`}
                  onClick={() => setFilter('SYNCED')}
                >
                  Од Транскрипција ({syncedTasks.length})
                </button>
              )}
            </div>
            <span className="tabular" style={{ fontSize: '11px', color: 'var(--outline)' }}>
              {pluralMk(filteredTasks.length, 'задача', 'задачи')}
            </span>
          </div>

          {filteredTasks.length === 0 && !showSyncedSection ? (
            <div style={{ padding: '36px 20px', textAlign: 'center', color: 'var(--outline)', fontSize: '12.5px' }}>
              Нема задачи во овој преглед. Додадете нова задача погоре или увезете отворени ДДВ ознаки од Ревизија.
            </div>
          ) : (
            <div className="task-list">
              {filteredTasks.map((task) => {
                const isDone = task.status === 'Завршена';
                return (
                  <div
                    key={task.id}
                    className={`task-row ${isDone ? 'is-done' : ''}`}
                    onContextMenu={(e) => {
                      if (!onOpenContextMenu) return;
                      e.preventDefault();
                      e.stopPropagation();
                      onOpenContextMenu(e, task.title, [
                        {
                          label: isDone ? 'Врати во Отворена' : 'Означи како завршена',
                          icon: CheckCircle2,
                          onClick: () => onUpdateTask(task.id, { status: isDone ? 'Отворена' : 'Завршена' }),
                        },
                        {
                          label: 'Префрли „Во тек“',
                          icon: Clock,
                          onClick: () => onUpdateTask(task.id, { status: 'Во тек' }),
                        },
                        { divider: true },
                        {
                          label: 'Избриши задача',
                          icon: Trash2,
                          danger: true,
                          onClick: () => onDeleteTask(task.id),
                        },
                      ]);
                    }}
                  >
                    <button
                      type="button"
                      className="task-check-btn"
                      onClick={() => onUpdateTask(task.id, { status: isDone ? 'Отворена' : 'Завршена' })}
                      title={isDone ? 'Означи како отворена' : 'Означи како завршена'}
                    >
                      {isDone ? (
                        <CheckSquare size={17} style={{ color: 'var(--emerald)' }} />
                      ) : (
                        <Square size={17} style={{ color: 'var(--outline)' }} />
                      )}
                    </button>

                    <div className="task-row-body">
                      <div className="task-row-title">{task.title}</div>
                      {task.notes && <div className="task-row-notes">{task.notes}</div>}
                      <div className="task-row-meta">
                        <span className={`pill ${priorityPillClass(task.priority)}`} style={{ fontSize: '10px', padding: '1px 6px' }}>
                          {task.priority}
                        </span>
                        <span className="pill pill-neutral" style={{ fontSize: '10px', padding: '1px 6px' }}>
                          {task.assignee}
                        </span>
                        {task.dueDate && (
                          <span className="mono" style={{ fontSize: '10.5px', color: 'var(--outline)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <Calendar size={10} /> {task.dueDate}
                          </span>
                        )}
                        {task.sourceType === 'Ревизија' && (
                          <button
                            type="button"
                            className="pill pill-amber"
                            style={{ fontSize: '10px', padding: '1px 6px', cursor: 'pointer' }}
                            onClick={() => onNavigateExt?.('audit')}
                          >
                            Ревизија · {task.sourceRef} <ArrowUpRight size={10} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="task-row-actions">
                      <select
                        className="task-status-select"
                        value={task.status}
                        onChange={(e) => onUpdateTask(task.id, { status: e.target.value })}
                        title="Промени статус"
                      >
                        {STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ color: 'var(--error)' }}
                        onClick={() => onDeleteTask(task.id)}
                        title="Избриши задача"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}

              {showSyncedSection && (
                <>
                  <div className="task-sub-header">
                    <Mic size={12} style={{ color: 'var(--emerald)' }} />
                    <span>Извлечени задачи од Транскрипција ({syncedTasks.length})</span>
                  </div>
                  {syncedTasks.map((st) => (
                    <div key={`${st.recId}-${st.id}`} className={`task-row ${st.done ? 'is-done' : ''}`}>
                      <button
                        type="button"
                        className="task-check-btn"
                        onClick={() => onToggleSyncedTask(st.recId, st.id)}
                      >
                        {st.done ? (
                          <CheckSquare size={17} style={{ color: 'var(--emerald)' }} />
                        ) : (
                          <Square size={17} style={{ color: 'var(--outline)' }} />
                        )}
                      </button>
                      <div className="task-row-body">
                        <div className="task-row-title">{st.label}</div>
                        <div className="task-row-meta">
                          <span className="pill pill-emerald" style={{ fontSize: '10px', padding: '1px 6px' }}>
                            Транскрипција · {st.recId}
                          </span>
                          <span className="mono" style={{ fontSize: '10.5px', color: 'var(--outline)' }}>
                            {st.recTitle}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onNavigateExt?.('transcribe')}
                      >
                        <span>Снимка</span>
                        <ArrowUpRight size={11} />
                      </button>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
