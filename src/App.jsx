import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  LayoutGrid,
  FileCheck2,
  CheckSquare,
  Mic,
  ShieldCheck,
  Download,
  Sun,
  Moon,
  ChevronsUpDown,
  X,
  Menu,
  Settings,
  Plus,
  Home,
} from 'lucide-react';
import { EXTENSIONS_META, formatMkd } from './data/config';
import Sidebar from './components/Sidebar';
import DashboardView from './components/DashboardView';
import AuditView from './components/AuditView';
import TranscribeView from './components/TranscribeView';
import TasksView from './components/TasksView';
import ContextMenu from './components/ContextMenu';
import LandingPage from './components/LandingPage';
import TaniaLogoMark from './components/TaniaLogo';
import {
  NotAddedExtensionView,
  OcrScanModal,
  FileInspectModal,
  PiiAuditModal,
  CreateOrgModal,
  AddMemberModal,
  UserSettingsModal,
  ConfirmDeleteModal,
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

const FALLBACK_ORG = {
  id: 'glavna-organizacija',
  name: 'Моја Организација',
  subtitle: 'Работен простор · Скопје',
  region: 'МК-СКП',
  enabledExtensions: ['dashboard', 'audit', 'transcribe', 'tasks'],
  widgetConnected: false,
  siteDomain: '',
};

const FALLBACK_MEMBER = {
  id: 'member-1',
  initials: 'АД',
  name: 'Администратор',
  role: 'Сопственик на просторот',
  region: 'МК-СКП',
};

export default function App() {
  const [showLanding, setShowLanding] = useState(
    () => sessionStorage.getItem('tania_in_workspace') !== '1' && window.location.hash !== '#app'
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem('tania_sidebar_collapsed') === '1'
  );
  const [theme, setTheme] = useState(() => localStorage.getItem('tania_theme') || 'light');
  const [backendLive, setBackendLive] = useState(false);

  const [orgs, setOrgs] = useState([FALLBACK_ORG]);
  const [activeOrgId, setActiveOrgId] = useState(() => localStorage.getItem('tania_org_id') || 'glavna-organizacija');
  const [members, setMembers] = useState([FALLBACK_MEMBER]);
  const [activeMemberId, setActiveMemberId] = useState(() => localStorage.getItem('tania_member_id') || 'member-1');
  const [activeExt, setActiveExt] = useState(() => localStorage.getItem('tania_ext') || 'dashboard');

  const [files, setFiles] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [auditThreads, setAuditThreads] = useState([]);
  const [activeThreadId, setActiveThreadId] = useState(() => localStorage.getItem('tania_thread_id') || null);
  const [chatByThread, setChatByThread] = useState({});
  const [recordings, setRecordings] = useState([]);
  const [selectedRecId, setSelectedRecId] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [syncedTasks, setSyncedTasks] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const [sendingChat, setSendingChat] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [activeDept, setActiveDept] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [ocrModalInvoice, setOcrModalInvoice] = useState(null);
  const [inspectFile, setInspectFile] = useState(null);
  const [piiModalOpen, setPiiModalOpen] = useState(false);
  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [userSettingsOpen, setUserSettingsOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState(null);
  const [autoNormalizeAudio, setAutoNormalizeAudio] = useState(
    () => localStorage.getItem('tania_auto_normalize') !== 'false'
  );
  const [toast, setToast] = useState(null);

  useEffect(() => {
    localStorage.setItem('tania_auto_normalize', String(autoNormalizeAudio));
  }, [autoNormalizeAudio]);

  useEffect(() => {
    localStorage.setItem('tania_sidebar_collapsed', sidebarCollapsed ? '1' : '0');
  }, [sidebarCollapsed]);

  const enterWorkspace = () => {
    sessionStorage.setItem('tania_in_workspace', '1');
    setShowLanding(false);
  };

  const openLanding = () => {
    sessionStorage.removeItem('tania_in_workspace');
    setShowLanding(true);
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('tania_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('tania_org_id', activeOrgId);
  }, [activeOrgId]);

  useEffect(() => {
    localStorage.setItem('tania_member_id', activeMemberId);
  }, [activeMemberId]);

  useEffect(() => {
    localStorage.setItem('tania_ext', activeExt);
  }, [activeExt]);

  useEffect(() => {
    if (activeThreadId) localStorage.setItem('tania_thread_id', activeThreadId);
  }, [activeThreadId]);

  const applyServerState = (state, preferredThreadId = null) => {
    if (!state) return;
    if (Array.isArray(state.organizations) && state.organizations.length > 0) {
      setOrgs(state.organizations);
      if (state.orgId && state.orgId !== activeOrgId) setActiveOrgId(state.orgId);
    }
    if (Array.isArray(state.members) && state.members.length > 0) {
      setMembers(state.members);
      if (!state.members.some((m) => m.id === activeMemberId)) {
        setActiveMemberId(state.members[0].id);
      }
    }
    if (Array.isArray(state.documents)) setFiles(state.documents);
    if (Array.isArray(state.invoices)) setInvoices(state.invoices);
    if (Array.isArray(state.auditThreads)) {
      setAuditThreads(state.auditThreads);
      const targetId = preferredThreadId || activeThreadId;
      if (targetId && state.auditThreads.some((t) => t.id === targetId)) {
        setActiveThreadId(targetId);
      } else if (state.auditThreads.length > 0) {
        setActiveThreadId(state.auditThreads[0].id);
      }
    }
    if (state.chatMessagesByThread && typeof state.chatMessagesByThread === 'object') {
      setChatByThread(state.chatMessagesByThread);
    }
    if (Array.isArray(state.auditLogs)) setAuditLogs(state.auditLogs);
    if (Array.isArray(state.recordings)) {
      setRecordings(state.recordings);
      if (state.recordings.length > 0 && !state.recordings.some((r) => r.id === selectedRecId)) {
        setSelectedRecId(state.recordings[0].id);
      } else if (state.recordings.length === 0) {
        setSelectedRecId(null);
      }
    }
    if (Array.isArray(state.tasks)) setTasks(state.tasks);
    if (Array.isArray(state.syncedTasks)) setSyncedTasks(state.syncedTasks);
    if (state.metrics) setMetrics(state.metrics);
  };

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
    }, 3600);
  };

  const activeOrg = orgs.find((o) => o.id === activeOrgId) || orgs[0] || FALLBACK_ORG;
  const activeMember = members.find((m) => m.id === activeMemberId) || members[0] || FALLBACK_MEMBER;
  const activeExtMeta = EXTENSIONS_META.find((e) => e.id === activeExt) || EXTENSIONS_META[0];
  const isExtEnabled = activeOrg.enabledExtensions.includes(activeExt);

  const handleEnableExtension = async (extId) => {
    const nextList = Array.from(new Set([...activeOrg.enabledExtensions, extId]));
    try {
      const res = await fetch(`/api/orgs/${encodeURIComponent(activeOrg.id)}/extensions`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled_extensions: nextList }),
      });
      if (res.ok) {
        const data = await res.json();
        applyServerState(data.state);
      }
    } catch {
      setOrgs((prev) =>
        prev.map((o) => (o.id === activeOrg.id ? { ...o, enabledExtensions: nextList } : o))
      );
    }
    const meta = EXTENSIONS_META.find((e) => e.id === extId);
    showToast(`Екстензијата „${meta?.label || extId}“ е додадена`);
  };

  const handleCreateOrg = async (name, domain) => {
    try {
      const res = await fetch('/api/orgs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, site_domain: domain }),
      });
      if (!res.ok) throw new Error('Грешка при креирање');
      const data = await res.json();
      setActiveOrgId(data.org.id);
      applyServerState(data.state);
      setActiveExt('dashboard');
      showToast(`Креирана организација „${name}“`);
    } catch (err) {
      showToast(`Неуспешно креирање: ${err.message}`);
    }
  };

  const handleDeleteOrg = async (orgId) => {
    try {
      const res = await fetch(`/api/orgs/${encodeURIComponent(orgId)}`, { method: 'DELETE' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `HTTP ${res.status}`);
      }
      const data = await res.json();
      setActiveOrgId(data.state.orgId);
      applyServerState(data.state);
      showToast(`Избришана организација „${data.deletedName}“`);
    } catch (err) {
      showToast(`Грешка: ${err.message}`);
    }
  };

  const handleDeleteMember = async (memberId) => {
    try {
      const res = await fetch(
        `/api/members/${encodeURIComponent(memberId)}?org_id=${encodeURIComponent(activeOrg.id)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `HTTP ${res.status}`);
      }
      const data = await res.json();
      applyServerState(data.state);
      showToast(`Избришан член „${data.deletedName}“`);
    } catch (err) {
      showToast(`Грешка: ${err.message}`);
    }
  };

  const handleDeleteRecording = async (recId) => {
    try {
      const res = await fetch(
        `/api/transcribe/${encodeURIComponent(recId)}?org_id=${encodeURIComponent(activeOrg.id)}&actor=${encodeURIComponent(activeMember.name)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      applyServerState(data.state);
      showToast(`Избришан транскрипт ${recId}`);
    } catch (err) {
      showToast(`Грешка: ${err.message}`);
    }
  };

  const handleToggleTask = async (recId, actionId) => {
    try {
      const res = await fetch(
        `/api/transcribe/${encodeURIComponent(recId)}/actions/${encodeURIComponent(actionId)}/toggle?org_id=${encodeURIComponent(activeOrg.id)}`,
        { method: 'POST' }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      applyServerState(data.state);
    } catch (err) {
      showToast(`Грешка: ${err.message}`);
    }
  };

  const handleCreateTask = async (payload) => {
    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ org_id: activeOrg.id, ...payload }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      applyServerState(data.state);
      showToast(`Додадена задача „${payload.title}“`);
    } catch (err) {
      showToast(`Грешка: ${err.message}`);
    }
  };

  const handleUpdateTask = async (taskId, patch) => {
    try {
      const res = await fetch(`/api/tasks/${encodeURIComponent(taskId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ org_id: activeOrg.id, ...patch }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      applyServerState(data.state);
    } catch (err) {
      showToast(`Грешка: ${err.message}`);
    }
  };

  const handleDeleteTask = async (taskId) => {
    try {
      const res = await fetch(
        `/api/tasks/${encodeURIComponent(taskId)}?org_id=${encodeURIComponent(activeOrg.id)}&actor=${encodeURIComponent(activeMember.name)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      applyServerState(data.state);
      showToast('Задачата е избришана');
    } catch (err) {
      showToast(`Грешка: ${err.message}`);
    }
  };

  const handleSyncFlagsToTasks = async () => {
    try {
      const res = await fetch('/api/tasks/sync-flags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ org_id: activeOrg.id, actor: activeMember.name }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      applyServerState(data.state);
      showToast(
        data.addedCount > 0
          ? `Увезени ${data.addedCount} задачи од отворени ДДВ ознаки`
          : 'Сите ДДВ ознаки веќе се додадени во Задачи'
      );
    } catch (err) {
      showToast(`Грешка: ${err.message}`);
    }
  };

  const handleAddMember = async (name, role) => {
    try {
      const res = await fetch('/api/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ org_id: activeOrg.id, name, role }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Грешка при додавање');
      }
      const data = await res.json();
      applyServerState(data.state);
      if (data.member?.id) setActiveMemberId(data.member.id);
      showToast(`Додаден член „${name}“`);
    } catch (err) {
      showToast(err.message || 'Неуспешно додавање');
    }
  };

  const handleUpdateMember = async (memberId, name, role, region) => {
    try {
      const res = await fetch(`/api/members/${encodeURIComponent(memberId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ org_id: activeOrg.id, name, role, region }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Грешка при зачувување');
      }
      const data = await res.json();
      applyServerState(data.state);
      showToast(`Поставките за „${name}“ се зачувани`);
    } catch (err) {
      showToast(err.message || 'Неуспешно зачувување');
    }
  };

  const openContextMenu = (e, title, items) => {
    setContextMenu({ x: e.clientX, y: e.clientY, title, items });
  };

  const handleGlobalContextMenu = (e) => {
    const tag = (e.target?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;
    e.preventDefault();
    openContextMenu(e, activeOrg.name, [
      { label: 'Нова ставка во Ревизија', icon: Plus, onClick: handleCreateThread },
      { label: 'Поставки на корисник', icon: Settings, onClick: () => setUserSettingsOpen(true) },
      {
        label: theme === 'light' ? 'Префрли во Темен режим' : 'Префрли во Светол режим',
        icon: theme === 'light' ? Moon : Sun,
        onClick: () => setTheme((t) => (t === 'light' ? 'dark' : 'light')),
      },
      { divider: true },
      { label: 'PII Заштита дневник', icon: ShieldCheck, onClick: () => setPiiModalOpen(true) },
      { label: 'Почетна страница', icon: Home, onClick: openLanding },
    ]);
  };

  const handleConfirmDocVerification = async (docId) => {
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(docId)}/confirm-verification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ org_id: activeOrg.id, actor: activeMember.name }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      applyServerState(data.state);
      const updated = (data.state?.documents || []).find((d) => d.id === docId);
      if (updated) setInspectFile(updated);
      showToast(`Потврдена припадност кон „${activeOrg.name}“`);
    } catch (err) {
      showToast(`Грешка при потврда: ${err.message}`);
    }
  };

  const handleApproveRevision = async (invoiceId) => {
    try {
      const res = await fetch(`/api/invoices/${encodeURIComponent(invoiceId)}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ org_id: activeOrg.id, actor: activeMember.name }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      applyServerState(data.state);
      showToast(`Фактурата ${invoiceId} е потврдена и зачувана`);
    } catch (err) {
      showToast(`Грешка при потврда: ${err.message}`);
    }
  };

  const handleCreateThread = async () => {
    try {
      const res = await fetch('/api/audit/threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ org_id: activeOrg.id, title: 'Нова ставка' }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      applyServerState(data.state, data.thread.id);
      setActiveExt('audit');
    } catch (err) {
      showToast(`Грешка: ${err.message}`);
    }
  };

  const handleDeleteThread = async (threadId) => {
    try {
      const res = await fetch(
        `/api/audit/threads/${encodeURIComponent(threadId)}?org_id=${encodeURIComponent(activeOrg.id)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      applyServerState(data.state);
      showToast('Ставката е избришана');
    } catch (err) {
      showToast(`Грешка: ${err.message}`);
    }
  };

  const handleAuditSendMessage = async (text, overrideThreadId = null) => {
    const tid = overrideThreadId || activeThreadId;
    setSendingChat(true);
    try {
      const res = await fetch('/api/audit/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          org_id: activeOrg.id,
          thread_id: tid,
          actor: activeMember.name,
          message: text,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `HTTP ${res.status}`);
      }
      const data = await res.json();
      if (data.filterDept) setActiveDept(data.filterDept);
      if (data.filterStatus) setStatusFilter(data.filterStatus);
      applyServerState(data.state, data.threadId);
    } catch (err) {
      showToast(`Грешка: ${err.message}`);
    } finally {
      setSendingChat(false);
    }
  };

  const handleUploadFile = async (inputFiles) => {
    const list = Array.isArray(inputFiles) ? inputFiles : [inputFiles];
    setUploadingFile(true);
    let okCount = 0;
    let totalInvs = 0;
    try {
      let flaggedDocId = null;
      let mismatchNote = '';
      for (const file of list) {
        if (file.size > 12 * 1024 * 1024) {
          showToast(`Датотеката ${file.name} надминува 12 MB.`);
          continue;
        }
        const form = new FormData();
        form.append('file', file);
        form.append('org_id', activeOrg.id);
        form.append('actor', activeMember.name);
        form.append('extract_invoice', 'true');
        const res = await fetch('/api/documents/upload', { method: 'POST', body: form });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(`${file.name}: ${err.detail || `HTTP ${res.status}`}`);
        }
        const data = await res.json();
        applyServerState(data.state);
        okCount += 1;
        totalInvs += data.createdInvoicesCount || 0;
        const ver = data.verification;
        if (ver && (ver.orgMatchStatus === 'MISMATCH' || ver.legitimacyStatus === 'SUSPICIOUS')) {
          flaggedDocId = data.documentId;
          mismatchNote = ver.orgMatchLabel || ver.legitimacyLabel;
          const uploadedDoc = (data.state?.documents || []).find((d) => d.id === data.documentId);
          if (uploadedDoc && list.length === 1) {
            setInspectFile(uploadedDoc);
          }
        }
      }
      if (okCount > 0) {
        const extra = totalInvs > 0 ? ` · Додадени ${totalInvs} фактури во Бизнис Табла` : '';
        if (flaggedDocId && mismatchNote) {
          showToast(`Внимание (${mismatchNote}) — проверете ја верификацијата${extra}`);
        } else {
          showToast(
            okCount === 1
              ? `Зачувано и верификувано ${list[0].name}${extra}`
              : `Зачувани ${okCount} датотеки${extra}`
          );
        }
      }
    } catch (err) {
      showToast(`Неуспешно прикачување: ${err.message}`);
    } finally {
      setUploadingFile(false);
    }
  };

  const requestDeleteDocument = (docId) => {
    const doc = files.find((f) => f.id === docId);
    const linkedCount = doc ? invoices.filter((i) => i.file === doc.name).length : 0;
    setPendingDelete({
      type: 'document',
      id: docId,
      linkedCount,
      title: `Бришење на документ`,
      subtitle: `Дали сте сигурни дека сакате трајно да ја избришете датотеката „${doc?.name || docId}“? Изберете дополнителни опции подолу:`,
    });
  };

  const requestDeleteInvoice = (invoiceId) => {
    const inv = invoices.find((i) => i.id === invoiceId);
    setPendingDelete({
      type: 'invoice',
      id: invoiceId,
      title: `Бришење на фактура ${invoiceId}`,
      subtitle: `Дали сте сигурни дека сакате да ја отстраните фактурата за „${inv?.vendor || invoiceId}“ од Бизнис Табла?`,
    });
  };

  const requestDeleteOrg = (orgId) => {
    const org = orgs.find((o) => o.id === orgId);
    setPendingDelete({
      type: 'org',
      id: orgId,
      orgSummary: org,
      title: `Бришење на организација`,
      subtitle: `Оваа акција е неповратна и ќе ги избрише сите податоци на организацијата.`,
    });
  };

  const requestDeleteMember = (memberId) => {
    const m = members.find((x) => x.id === memberId);
    setPendingDelete({
      type: 'member',
      id: memberId,
      title: `Бришење на член`,
      subtitle: `Дали сте сигурни дека сакате да го отстраните членот „${m?.name || memberId}“ од „${activeOrg.name}“?`,
    });
  };

  const requestDeleteThread = (threadId) => {
    const t = auditThreads.find((x) => x.id === threadId);
    setPendingDelete({
      type: 'thread',
      id: threadId,
      title: `Бришење на ставка`,
      subtitle: `Дали сте сигурни дека сакате да ја избришете ставката „${t?.title || 'Ставка'}“? Прикачените документи и фактури остануваат зачувани.`,
    });
  };

  const requestDeleteRecording = (recId) => {
    const r = recordings.find((x) => x.id === recId);
    setPendingDelete({
      type: 'recording',
      id: recId,
      title: `Бришење на транскрипт`,
      subtitle: `Дали сте сигурни дека сакате трајно да го избришете транскриптот „${r?.title || recId}“ и зачуваната TXT датотека?`,
    });
  };

  const handleConfirmDelete = async (opts) => {
    if (!pendingDelete) return;
    const { type, id } = pendingDelete;
    if (type === 'document') {
      await handleDeleteDocument(id, opts.deleteInvoices, opts.clearOrgDescription);
    } else if (type === 'invoice') {
      await handleDeleteInvoice(id, opts.deleteDocument, opts.clearOrgDescription);
    } else if (type === 'org') {
      await handleDeleteOrg(id);
    } else if (type === 'member') {
      await handleDeleteMember(id);
    } else if (type === 'thread') {
      await handleDeleteThread(id);
    } else if (type === 'recording') {
      await handleDeleteRecording(id);
    }
  };

  const handleDeleteDocument = async (docId, deleteInvoices = false, clearOrgDescription = false) => {
    try {
      const res = await fetch(
        `/api/documents/${encodeURIComponent(docId)}?org_id=${encodeURIComponent(activeOrg.id)}&actor=${encodeURIComponent(activeMember.name)}&delete_invoices=${deleteInvoices}&clear_org_description=${clearOrgDescription}`,
        { method: 'DELETE' }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      applyServerState(data.state);
      const extra = data.deletedInvoicesCount > 0 ? ` (+ ${data.deletedInvoicesCount} фактури)` : '';
      showToast(`Документот е избришан${extra}`);
    } catch (err) {
      showToast(`Грешка при бришење: ${err.message}`);
    }
  };

  const handleDeleteInvoice = async (invoiceId, deleteDocument = false, clearOrgDescription = false) => {
    try {
      const res = await fetch(
        `/api/invoices/${encodeURIComponent(invoiceId)}?org_id=${encodeURIComponent(activeOrg.id)}&actor=${encodeURIComponent(activeMember.name)}&delete_document=${deleteDocument}&clear_org_description=${clearOrgDescription}`,
        { method: 'DELETE' }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      applyServerState(data.state);
      showToast(`Фактурата ${invoiceId} е избришана`);
    } catch (err) {
      showToast(`Грешка при бришење: ${err.message}`);
    }
  };

  const handleClearChat = async () => {
    try {
      const url = activeThreadId
        ? `/api/audit/chat?org_id=${encodeURIComponent(activeOrg.id)}&thread_id=${encodeURIComponent(activeThreadId)}`
        : `/api/audit/chat?org_id=${encodeURIComponent(activeOrg.id)}`;
      const res = await fetch(url, { method: 'DELETE' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      applyServerState(data.state, activeThreadId);
      showToast('Разговорот е исчистен');
    } catch (err) {
      showToast(`Грешка: ${err.message}`);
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
      showToast(`Зачуван транскрипт ${data.savedFile}`);
    } catch (err) {
      showToast(`Неуспешна транскрипција: ${err.message}`);
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleSendRecToAudit = async (rec) => {
    try {
      const res = await fetch('/api/audit/threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ org_id: activeOrg.id, title: `${rec.id}: ${rec.title}` }),
      });
      if (res.ok) {
        const data = await res.json();
        applyServerState(data.state, data.thread.id);
        setActiveExt('audit');
        handleAuditSendMessage(
          `Сумирај ги клучните одлуки и задачи од зачуваниот транскрипт ${rec.id} (${rec.title}).`,
          data.thread.id
        );
        return;
      }
    } catch {
      // Fallback below
    }
    setActiveExt('audit');
    handleAuditSendMessage(
      `Сумирај ги клучните одлуки и задачи од зачуваниот транскрипт ${rec.id} (${rec.title}).`
    );
  };

  const handleInspectFileByName = (citationLabel) => {
    const baseName = String(citationLabel).split(' · ')[0].trim();
    const match = files.find((f) => f.name === baseName);
    if (match) setInspectFile(match);
  };

  const handleExportCsv = () => {
    window.location.href = `/api/invoices/export.csv?org_id=${encodeURIComponent(activeOrg.id)}`;
  };

  const handleExportReport = () => {
    const payables = metrics?.totalPayables ?? 0;
    const net = metrics?.totalNet ?? 0;
    const vat = metrics?.reconciledVat ?? 0;
    const content = [
      `TANIA — ФИНАНСИСКИ И РЕВИЗИСКИ ИЗВЕШТАЈ (${activeOrg.name})`,
      `Подготвено за: ${activeMember.name}`,
      `------------------------------------------------------------`,
      `Вкупни обврски:       ${formatMkd(payables)} МКД`,
      `Вкупна основица:      ${formatMkd(net)} МКД`,
      `Пресметан ДДВ:        ${formatMkd(vat)} МКД`,
      `Евидентирани фактури: ${metrics?.totalInvoicesCount ?? 0}`,
      `Прикачени документи:  ${metrics?.totalDocumentsCount ?? 0}`,
      `Напомена: AI ДДВ ознаките служат за преглед и потврда со сметководител.`,
    ].join('\n');
    downloadTextFile('tania_izvestaj.txt', content);
    showToast('Извештајот е преземен');
  };

  const handleExportRecTxt = (rec) => {
    window.location.href = `/api/transcribe/${encodeURIComponent(rec.id)}/download`;
  };

  const activeThread = auditThreads.find((t) => t.id === activeThreadId) || auditThreads[0] || null;
  const activeMessages = activeThread ? chatByThread[activeThread.id] || [] : [];

  const mobileNavTabs = [
    { id: 'dashboard', label: 'Преглед', Icon: LayoutGrid },
    { id: 'audit', label: 'Ревизија', Icon: FileCheck2 },
    { id: 'transcribe', label: 'Снимки', Icon: Mic },
    { id: 'tasks', label: 'Задачи', Icon: CheckSquare },
  ];

  const renderSidebarProps = (closeOnAction = false) => ({
    onGoHome: () => {
      openLanding();
      if (closeOnAction) setMobileMenuOpen(false);
    },
    orgs,
    activeOrg,
    onSelectOrg: (id) => {
      setActiveOrgId(id);
      setActiveThreadId(null);
      setActiveDept(null);
      setStatusFilter('ALL');
      if (closeOnAction) setMobileMenuOpen(false);
    },
    onOpenCreateOrg: () => {
      setCreateOrgOpen(true);
      if (closeOnAction) setMobileMenuOpen(false);
    },
    onDeleteOrg: (orgId) => {
      requestDeleteOrg(orgId);
      if (closeOnAction) setMobileMenuOpen(false);
    },
    activeExt,
    onSelectExt: (extId) => {
      setActiveExt(extId);
      if (closeOnAction) setMobileMenuOpen(false);
    },
    auditThreads,
    activeThreadId: activeThread?.id || null,
    onSelectThread: (tid) => {
      setActiveThreadId(tid);
      setActiveExt('audit');
      if (closeOnAction) setMobileMenuOpen(false);
    },
    onCreateThread: () => {
      handleCreateThread();
      if (closeOnAction) setMobileMenuOpen(false);
    },
    onDeleteThread: (tid) => {
      requestDeleteThread(tid);
      if (closeOnAction) setMobileMenuOpen(false);
    },
    files,
    onInspectFile: (file) => {
      setInspectFile(file);
      if (closeOnAction) setMobileMenuOpen(false);
    },
    onDeleteDocument: (docId) => {
      requestDeleteDocument(docId);
      if (closeOnAction) setMobileMenuOpen(false);
    },
    onUploadFile: handleUploadFile,
    uploadingFile,
    members,
    activeMember,
    onSelectMember: (mId) => {
      setActiveMemberId(mId);
      if (closeOnAction) setMobileMenuOpen(false);
    },
    onOpenAddMember: () => {
      setAddMemberOpen(true);
      if (closeOnAction) setMobileMenuOpen(false);
    },
    onOpenUserSettings: () => {
      setUserSettingsOpen(true);
      if (closeOnAction) setMobileMenuOpen(false);
    },
    onDeleteMember: (mId) => {
      requestDeleteMember(mId);
      if (closeOnAction) setMobileMenuOpen(false);
    },
    onOpenContextMenu: openContextMenu,
    theme,
    onToggleTheme: () => setTheme((t) => (t === 'light' ? 'dark' : 'light')),
    backendLive,
  });

  if (showLanding) {
    return (
      <LandingPage
        onEnterWorkspace={enterWorkspace}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
      />
    );
  }

  return (
    <div className="app-shell" onContextMenu={handleGlobalContextMenu}>
      {/* Desktop Collapsible Sidebar */}
      <Sidebar
        className="desktop-sidebar"
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        {...renderSidebarProps(false)}
      />

      {/* Mobile Sticky Frosted Top Bar */}
      <header className="mobile-topbar">
        <button
          className="mobile-brand-btn"
          onClick={() => setMobileMenuOpen(true)}
          title="Отвори мени, организации и споделени датотеки"
        >
          <Menu size={17} style={{ color: 'var(--on-surface-variant)', flexShrink: 0 }} />
          <TaniaLogoMark size={28} />
          <div className="mobile-brand-text">
            <div className="mobile-brand-title-row">
              <span>Tania</span>
              <ChevronsUpDown size={11} style={{ color: 'var(--outline)' }} />
            </div>
            <div className="mobile-brand-sub">{activeOrg.name}</div>
          </div>
        </button>

        <div className="mobile-topbar-actions">
          <button
            className="mobile-pii-pill"
            onClick={() => setPiiModalOpen(true)}
            title="PII Заштита и SQL Ревизија"
          >
            <ShieldCheck size={12} />
            <span>PII</span>
          </button>

          {activeExt === 'dashboard' && isExtEnabled && (
            <button className="btn btn-sm" onClick={handleExportReport} style={{ padding: '4px 8px' }}>
              <Download size={12} />
              <span>Извештај</span>
            </button>
          )}

          {activeExt === 'audit' && isExtEnabled && (
            <button
              className="btn btn-sm"
              onClick={handleExportCsv}
              disabled={invoices.length === 0}
              style={{ padding: '4px 8px' }}
            >
              <Download size={12} />
              <span>CSV</span>
            </button>
          )}

          <button
            className="icon-btn mobile-theme-btn"
            onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            title={theme === 'light' ? 'Темен режим' : 'Светол режим'}
          >
            {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="mobile-drawer-backdrop" onClick={() => setMobileMenuOpen(false)}>
          <div className="mobile-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <Sidebar {...renderSidebarProps(true)} />
            <button
              className="mobile-only-close"
              onClick={() => setMobileMenuOpen(false)}
              title="Затвори мени"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {!isExtEnabled ? (
        <NotAddedExtensionView
          extension={activeExtMeta}
          org={activeOrg}
          onEnable={handleEnableExtension}
        />
      ) : activeExt === 'dashboard' ? (
        <DashboardView
          activeOrg={activeOrg}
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
          auditThreads={auditThreads}
          activeThread={activeThread}
          onSelectThread={(tid) => setActiveThreadId(tid)}
          invoices={invoices}
          metrics={metrics}
          messages={activeMessages}
          sendingChat={sendingChat}
          uploadingFile={uploadingFile}
          backendLive={backendLive}
          activeDept={activeDept}
          setActiveDept={setActiveDept}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          onSendMessage={handleAuditSendMessage}
          onCreateThread={handleCreateThread}
          onClearChat={handleClearChat}
          onUploadFile={handleUploadFile}
          onInspectScan={setOcrModalInvoice}
          onApproveRevision={handleApproveRevision}
          onDeleteInvoice={requestDeleteInvoice}
          onInspectFileByName={handleInspectFileByName}
          onOpenPiiAudit={() => setPiiModalOpen(true)}
          onExportCsv={handleExportCsv}
          onOpenContextMenu={openContextMenu}
        />
      ) : activeExt === 'tasks' ? (
        <TasksView
          activeOrg={activeOrg}
          activeMember={activeMember}
          members={members}
          tasks={tasks}
          syncedTasks={syncedTasks}
          openFlagsCount={metrics?.openFlags ?? 0}
          onCreateTask={handleCreateTask}
          onUpdateTask={handleUpdateTask}
          onDeleteTask={handleDeleteTask}
          onSyncFlags={handleSyncFlagsToTasks}
          onToggleSyncedTask={handleToggleTask}
          onNavigateExt={setActiveExt}
          onOpenPiiAudit={() => setPiiModalOpen(true)}
          onOpenContextMenu={openContextMenu}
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
          onDeleteRecording={requestDeleteRecording}
          onActionNavigate={(act) => setActiveExt(act.targetExt || 'audit')}
          onOpenPiiAudit={() => setPiiModalOpen(true)}
          autoNormalizeAudio={autoNormalizeAudio}
          onOpenContextMenu={openContextMenu}
        />
      )}

      <OcrScanModal
        invoice={ocrModalInvoice}
        activeOrg={activeOrg}
        onClose={() => setOcrModalInvoice(null)}
        onApproveRevision={handleApproveRevision}
        onDeleteInvoice={requestDeleteInvoice}
      />
      <FileInspectModal
        file={inspectFile}
        activeOrg={activeOrg}
        onClose={() => setInspectFile(null)}
        onDeleteDocument={requestDeleteDocument}
        onConfirmVerification={handleConfirmDocVerification}
      />
      {piiModalOpen && <PiiAuditModal logs={auditLogs} onClose={() => setPiiModalOpen(false)} />}
      {createOrgOpen && <CreateOrgModal onCreate={handleCreateOrg} onClose={() => setCreateOrgOpen(false)} />}
      {addMemberOpen && (
        <AddMemberModal
          existingMembers={members}
          onAdd={handleAddMember}
          onClose={() => setAddMemberOpen(false)}
        />
      )}
      {userSettingsOpen && (
        <UserSettingsModal
          member={activeMember}
          existingMembers={members}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          autoNormalizeAudio={autoNormalizeAudio}
          onToggleAutoNormalizeAudio={setAutoNormalizeAudio}
          onSave={handleUpdateMember}
          onClose={() => setUserSettingsOpen(false)}
        />
      )}
      {pendingDelete && (
        <ConfirmDeleteModal
          pendingDelete={pendingDelete}
          activeOrg={activeOrg}
          onConfirm={handleConfirmDelete}
          onClose={() => setPendingDelete(null)}
        />
      )}

      <ContextMenu menu={contextMenu} onClose={() => setContextMenu(null)} />

      {/* Mobile Sticky Bottom Navigation Bar */}
      <nav className="mobile-bottom-nav" aria-label="Главна навигација">
        {mobileNavTabs.map(({ id, label, Icon }) => {
          const isActive = activeExt === id;
          const isEnabled = activeOrg.enabledExtensions.includes(id);
          return (
            <button
              key={id}
              className={`mobile-nav-item ${isActive ? 'active' : ''} ${!isEnabled ? 'disabled-ext' : ''}`}
              onClick={() => setActiveExt(id)}
            >
              <Icon size={18} />
              <span>{label}</span>
              {id === 'transcribe' && isEnabled && <span className="mobile-nav-dot" />}
            </button>
          );
        })}
      </nav>

      {toast && (
        <div className="toast">
          <CheckCircle2 size={14} style={{ color: 'var(--emerald)' }} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
