import { useCallback, useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { AppHeader } from './components/AppHeader';
import { CustomModal } from './components/CustomModal';
import { ExamRoom } from './components/ExamRoom';
import { GuruDashboard } from './components/GuruDashboard';
import { LoginView } from './components/LoginView';
import { SiswaDashboard } from './components/SiswaDashboard';
import { Toast } from './components/Toast';
import {
  DEFAULT_GS_WEBAPP_URL,
  STORAGE_KEYS,
  createDefaultExams,
  defaultSubmissions,
  defaultUsers,
} from './data/defaults';
import type {
  ExamPackage,
  ExamSubmission,
  GsSyncStatus,
  ImportedAccountDraft,
  ModalState,
  UserAccount,
  UserRole,
  ViolationLog,
} from './types/cbt';
import { resolveGsWebAppUrl } from './utils/cbtLogic';

function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [users, setUsers] = useState<UserAccount[]>(() =>
    readStored(STORAGE_KEYS.USERS, defaultUsers)
  );
  const [exams, setExams] = useState<ExamPackage[]>(() =>
    readStored(STORAGE_KEYS.EXAMS, createDefaultExams())
  );
  const [submissions, setSubmissions] = useState<ExamSubmission[]>(() =>
    readStored(STORAGE_KEYS.SUBMISSIONS, defaultSubmissions)
  );
  const [violationLogs, setViolationLogs] = useState<ViolationLog[]>(() =>
    readStored(STORAGE_KEYS.LOGS, [])
  );

  const [gsWebAppUrl, setGsWebAppUrl] = useState<string>(() => {
    const resolved = resolveGsWebAppUrl(
      window.location.search,
      window.location.hash,
      localStorage.getItem(STORAGE_KEYS.GS_WEBAPP_URL),
      DEFAULT_GS_WEBAPP_URL
    );
    if (resolved) {
      localStorage.setItem(STORAGE_KEYS.GS_WEBAPP_URL, resolved);
    }
    return resolved;
  });
  const [gsSyncStatus, setGsSyncStatus] = useState<GsSyncStatus>('idle');
  const [isLoginSyncing, setIsLoginSyncing] = useState(false);

  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [activeExam, setActiveExam] = useState<ExamPackage | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>({
    isOpen: false,
    title: '',
    message: '',
    tone: 'info',
  });

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const showAlert = useCallback(
    (title: string, message: string, tone: 'info' | 'success' | 'error' = 'info') => {
      setModal({
        isOpen: true,
        title,
        message,
        tone,
      });
    },
    []
  );

  const syncPayloadToSheet = useCallback(
    async (
      targetUrl: string,
      payload: {
        users: UserAccount[];
        exams: ExamPackage[];
        submissions: ExamSubmission[];
        violationLogs: ViolationLog[];
      }
    ) => {
      if (!targetUrl) return;
      setGsSyncStatus('syncing');
      try {
        await fetch(targetUrl, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'syncAll',
            data: payload,
          }),
        });
        setGsSyncStatus('connected');
      } catch {
        setGsSyncStatus('error');
      }
    },
    []
  );

  const persistAll = useCallback(
    (
      next: {
        users?: UserAccount[];
        exams?: ExamPackage[];
        submissions?: ExamSubmission[];
        violationLogs?: ViolationLog[];
      },
      skipCloudSync = false
    ) => {
      const merged = {
        users: next.users ?? users,
        exams: next.exams ?? exams,
        submissions: next.submissions ?? submissions,
        violationLogs: next.violationLogs ?? violationLogs,
      };
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(merged.users));
      localStorage.setItem(STORAGE_KEYS.EXAMS, JSON.stringify(merged.exams));
      localStorage.setItem(STORAGE_KEYS.SUBMISSIONS, JSON.stringify(merged.submissions));
      localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(merged.violationLogs));

      if (!skipCloudSync && gsWebAppUrl) {
        void syncPayloadToSheet(gsWebAppUrl, merged);
      }
    },
    [users, exams, submissions, violationLogs, gsWebAppUrl, syncPayloadToSheet]
  );

  const loadFromGoogleSheet = useCallback(
    async (targetUrl: string, silent = true): Promise<UserAccount[] | null> => {
      if (!targetUrl) return null;
      setGsSyncStatus('syncing');
      try {
        const separator = targetUrl.includes('?') ? '&' : '?';
        const res = await fetch(`${targetUrl}${separator}action=getAll&t=${Date.now()}`);
        if (!res.ok) throw new Error('HTTP error');
        const data = (await res.json()) as {
          status?: string;
          users?: UserAccount[];
          exams?: ExamPackage[];
          submissions?: ExamSubmission[];
          violationLogs?: ViolationLog[];
        };

        if (data && data.status === 'success') {
          let latestUsers = users;
          if (Array.isArray(data.users) && data.users.length > 0) {
            latestUsers = data.users;
            setUsers(data.users);
            localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(data.users));
          }
          if (Array.isArray(data.exams) && data.exams.length > 0) {
            setExams(data.exams);
            localStorage.setItem(STORAGE_KEYS.EXAMS, JSON.stringify(data.exams));
          }
          if (Array.isArray(data.submissions)) {
            setSubmissions(data.submissions);
            localStorage.setItem(STORAGE_KEYS.SUBMISSIONS, JSON.stringify(data.submissions));
          }
          if (Array.isArray(data.violationLogs)) {
            setViolationLogs(data.violationLogs);
            localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(data.violationLogs));
          }
          setGsSyncStatus('connected');
          if (!silent) showToast('Data berhasil ditarik dari Google Sheet!');
          return latestUsers;
        }
      } catch {
        setGsSyncStatus('error');
        if (!silent) {
          showAlert(
            'Koneksi Google Sheet Gagal',
            'Pastikan URL Web App benar dan akses deployment diatur ke "Siapa saja (Anyone)".',
            'error'
          );
        }
      }
      return null;
    },
    [users, showAlert, showToast]
  );

  // Initial seed storage write
  useEffect(() => {
    persistAll({}, true);
    if (gsWebAppUrl) {
      void loadFromGoogleSheet(gsWebAppUrl, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Periodic sync every 20s when on dashboard (not during active exam)
  useEffect(() => {
    if (!gsWebAppUrl || activeExam) return;
    const interval = window.setInterval(() => {
      void loadFromGoogleSheet(gsWebAppUrl, true);
    }, 20000);
    return () => window.clearInterval(interval);
  }, [gsWebAppUrl, activeExam, loadFromGoogleSheet]);

  // --- Handlers ---
  const handleLogin = async (role: UserRole, usernameInput: string, passwordInput: string) => {
    let userPool = users;
    if (gsWebAppUrl) {
      setIsLoginSyncing(true);
      const pulled = await loadFromGoogleSheet(gsWebAppUrl, true);
      setIsLoginSyncing(false);
      if (pulled) userPool = pulled;
    }

    const found = userPool.find(
      (u) =>
        u.role === role &&
        u.username.toLowerCase() === usernameInput.trim().toLowerCase() &&
        u.password === passwordInput.trim()
    );

    if (!found) {
      showAlert(
        'Login Gagal',
        `Username atau Password untuk akses ${role.toUpperCase()} tidak cocok. Silakan periksa kembali atau hubungi IT Support SMK Medina Bandung.`,
        'error'
      );
      return;
    }

    setCurrentUser(found);
  };

  const handleLogout = () => {
    setActiveExam(null);
    setCurrentUser(null);
  };

  const handleLogViolation = useCallback(
    (examTitle: string, violationNumber: number, reason: string) => {
      if (!currentUser) return;
      const timestamp =
        new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }) + ' WIB';

      const newLog: ViolationLog = {
        id: `log_${Date.now()}`,
        studentName: currentUser.name,
        studentClass: currentUser.kelas,
        examTitle,
        violationNumber,
        reason,
        timestamp,
      };

      setViolationLogs((prev) => {
        const nextLogs = [newLog, ...prev];
        persistAll({ violationLogs: nextLogs });
        return nextLogs;
      });
    },
    [currentUser, persistAll]
  );

  const handleFinishExam = useCallback(
    ({
      isForced,
      reason,
      violations,
    }: {
      isForced: boolean;
      reason?: string;
      violations: number;
    }) => {
      if (activeExam && currentUser) {
        const nowFormatted =
          new Date().toLocaleDateString('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          }) +
          ', ' +
          new Date().toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
          }) +
          ' WIB';

        setSubmissions((prev) => {
          const existingIdx = prev.findIndex(
            (s) =>
              s.examId === activeExam.id &&
              (s.studentId === currentUser.id || s.studentUsername === currentUser.username)
          );
          const record: ExamSubmission = {
            id: existingIdx !== -1 ? prev[existingIdx].id : `sub_${Date.now()}`,
            examId: activeExam.id,
            examTitle: activeExam.title,
            studentId: currentUser.id,
            studentName: currentUser.name,
            studentUsername: currentUser.username,
            studentClass: currentUser.kelas,
            submittedAt: nowFormatted,
            violations,
            locked: true,
            score: existingIdx !== -1 ? prev[existingIdx].score : null,
          };

          const nextSubs =
            existingIdx !== -1
              ? prev.map((item, idx) => (idx === existingIdx ? record : item))
              : [record, ...prev];

          persistAll({ submissions: nextSubs });
          return nextSubs;
        });
      }

      setActiveExam(null);

      if (isForced) {
        showAlert(
          'Ujian Dihentikan & Dikunci',
          `${reason ?? ''} Status pengerjaan Anda telah dikunci dan masuk ke penilaian guru.`,
          'error'
        );
      } else {
        showAlert(
          'Ujian Selesai & Terkunci',
          'Terima kasih! Jawaban Anda telah terkunci otomatis dan masuk ke daftar rekapitulasi penilaian Guru SMK Medina Bandung.',
          'success'
        );
      }
    },
    [activeExam, currentUser, persistAll, showAlert]
  );

  const handleRequestConfirmFinish = useCallback((onConfirm: () => void) => {
    setModal({
      isOpen: true,
      title: 'Kunci & Selesaikan Ujian?',
      message:
        'Setelah menekan tombol Ya, Selesai & Kunci, akses soal Anda akan TERKUNCI PERMANEN dan data Anda langsung masuk ke rekapitulasi penilaian Guru.\n\nPastikan Anda sudah menekan tombol Kirim/Submit di Google Form!',
      tone: 'confirm',
      confirmLabel: 'Ya, Selesai & Kunci',
      cancelLabel: 'Batal',
      onConfirm,
    });
  }, []);

  // Guru Handlers
  const handleCreateExam = (exam: ExamPackage) => {
    const nextExams = [exam, ...exams];
    setExams(nextExams);
    persistAll({ exams: nextExams });
  };

  const handleUpdateExam = (examId: string, patch: Partial<ExamPackage>) => {
    const nextExams = exams.map((ex) => (ex.id === examId ? { ...ex, ...patch } : ex));
    setExams(nextExams);
    persistAll({ exams: nextExams });
  };

  const handleDeleteExam = (examId: string) => {
    const nextExams = exams.filter((ex) => ex.id !== examId);
    setExams(nextExams);
    persistAll({ exams: nextExams });
  };

  const handleUpdateScore = (subId: string, score: number | null) => {
    const nextSubs = submissions.map((s) => (s.id === subId ? { ...s, score } : s));
    setSubmissions(nextSubs);
    persistAll({ submissions: nextSubs });
  };

  const handleUnlockSubmission = (subId: string) => {
    const nextSubs = submissions.filter((s) => s.id !== subId);
    setSubmissions(nextSubs);
    persistAll({ submissions: nextSubs });
  };

  // Admin Handlers
  const handleSaveAccount = (draft: Omit<UserAccount, 'id'>, editId?: string) => {
    const nextUsers = editId
      ? users.map((u) => (u.id === editId ? { ...u, ...draft } : u))
      : [{ id: `u_${Date.now()}`, ...draft }, ...users];
    setUsers(nextUsers);
    persistAll({ users: nextUsers });
  };

  const handleDeleteAccount = (userId: string) => {
    const nextUsers = users.filter((u) => u.id !== userId);
    setUsers(nextUsers);
    persistAll({ users: nextUsers });
  };

  const handleImportAccounts = (
    imported: ImportedAccountDraft[],
    updateExisting: boolean
  ) => {
    let added = 0;
    let updated = 0;
    const nextUsers = [...users];

    imported.forEach((item, index) => {
      const existingIdx = nextUsers.findIndex(
        (u) => u.username.toLowerCase() === item.username.toLowerCase()
      );
      if (existingIdx !== -1) {
        if (updateExisting) {
          nextUsers[existingIdx] = {
            ...nextUsers[existingIdx],
            ...item,
          };
          updated++;
        }
      } else {
        nextUsers.unshift({
          id: `u_imp_${Date.now()}_${index}`,
          ...item,
        });
        added++;
      }
    });

    setUsers(nextUsers);
    persistAll({ users: nextUsers });
    return { added, updated };
  };

  const handleClearLogs = () => {
    setViolationLogs([]);
    persistAll({ violationLogs: [] });
  };

  const handleSaveGsWebAppUrl = async (url: string) => {
    setGsWebAppUrl(url);
    if (url) {
      localStorage.setItem(STORAGE_KEYS.GS_WEBAPP_URL, url);
      try {
        const u = new URL(window.location.href);
        u.searchParams.set('db', url);
        window.history.replaceState({}, '', u.toString());
      } catch {
        // ignore history error
      }
      const pulled = await loadFromGoogleSheet(url, true);
      await syncPayloadToSheet(url, {
        users: pulled ?? users,
        exams,
        submissions,
        violationLogs,
      });
      showToast('Database Google Sheet terhubung & tersimpan permanen!');
    } else {
      localStorage.removeItem(STORAGE_KEYS.GS_WEBAPP_URL);
      try {
        const u = new URL(window.location.href);
        u.searchParams.delete('db');
        window.history.replaceState({}, '', u.toString());
      } catch {
        // ignore history error
      }
      setGsSyncStatus('idle');
      showToast('Koneksi Google Sheet dinonaktifkan (Mode Lokal).');
    }
  };

  const handlePushAllToSheet = async () => {
    if (!gsWebAppUrl) {
      showAlert(
        'URL Belum Diisi',
        'Masukkan dan simpan URL Web App Google Apps Script terlebih dahulu.',
        'error'
      );
      return;
    }
    await syncPayloadToSheet(gsWebAppUrl, {
      users,
      exams,
      submissions,
      violationLogs,
    });
    showToast('Seluruh data berhasil diunggah ke Google Sheet!');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {!currentUser ? (
        <LoginView onLogin={handleLogin} isSyncing={isLoginSyncing} />
      ) : (
        <>
          <AppHeader user={currentUser} onLogout={handleLogout} />

          {currentUser.role === 'siswa' && (
            <SiswaDashboard
              student={currentUser}
              exams={exams}
              submissions={submissions}
              onRefresh={() => {
                if (gsWebAppUrl) {
                  void loadFromGoogleSheet(gsWebAppUrl, false);
                } else {
                  setExams(readStored(STORAGE_KEYS.EXAMS, createDefaultExams()));
                  setSubmissions(readStored(STORAGE_KEYS.SUBMISSIONS, defaultSubmissions));
                  showToast('Jadwal ujian diperbarui.');
                }
              }}
              onStartExam={(exam) => setActiveExam(exam)}
              onShowAlert={showAlert}
            />
          )}

          {currentUser.role === 'guru' && (
            <GuruDashboard
              teacher={currentUser}
              exams={exams}
              submissions={submissions}
              onCreateExam={handleCreateExam}
              onUpdateExam={handleUpdateExam}
              onDeleteExam={handleDeleteExam}
              onUpdateScore={handleUpdateScore}
              onUnlockSubmission={handleUnlockSubmission}
              onShowAlert={showAlert}
              onShowToast={showToast}
            />
          )}

          {currentUser.role === 'admin' && (
            <AdminDashboard
              users={users}
              violationLogs={violationLogs}
              gsWebAppUrl={gsWebAppUrl}
              gsSyncStatus={gsSyncStatus}
              onSaveAccount={handleSaveAccount}
              onDeleteAccount={handleDeleteAccount}
              onImportAccounts={handleImportAccounts}
              onClearLogs={handleClearLogs}
              onSaveGsWebAppUrl={handleSaveGsWebAppUrl}
              onPushAllToSheet={handlePushAllToSheet}
              onShowAlert={showAlert}
              onShowToast={showToast}
            />
          )}

          {activeExam && currentUser.role === 'siswa' && (
            <ExamRoom
              exam={activeExam}
              student={currentUser}
              onLogViolation={handleLogViolation}
              onFinishExam={handleFinishExam}
              onRequestConfirmFinish={handleRequestConfirmFinish}
            />
          )}
        </>
      )}

      <CustomModal
        modal={modal}
        onClose={() => setModal((prev) => ({ ...prev, isOpen: false }))}
      />
      <Toast message={toastMessage} />
    </div>
  );
}
