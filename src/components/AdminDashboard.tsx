import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  Copy,
  Database,
  Download,
  Edit3,
  FileSpreadsheet,
  FileUp,
  Plug,
  RefreshCw,
  Share2,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { APPS_SCRIPT_CODE } from '../data/defaults';
import type {
  GsSyncStatus,
  ImportedAccountDraft,
  UserAccount,
  UserRole,
  ViolationLog,
} from '../types/cbt';
import { extractGoogleSheetCsvUrl, normalizeImportedRows } from '../utils/cbtLogic';

interface AdminDashboardProps {
  users: UserAccount[];
  violationLogs: ViolationLog[];
  gsWebAppUrl: string;
  gsSyncStatus: GsSyncStatus;
  onSaveAccount: (draft: Omit<UserAccount, 'id'>, editId?: string) => void;
  onDeleteAccount: (userId: string) => void;
  onImportAccounts: (accounts: ImportedAccountDraft[], updateExisting: boolean) => { added: number; updated: number };
  onClearLogs: () => void;
  onSaveGsWebAppUrl: (url: string) => Promise<void>;
  onPushAllToSheet: () => Promise<void>;
  onShowAlert: (title: string, message: string, tone: 'info' | 'success' | 'error') => void;
  onShowToast: (message: string) => void;
}

type AdminTab = 'accounts' | 'logs';
type ImportSourceMode = 'file' | 'sheet';

export function AdminDashboard({
  users,
  violationLogs,
  gsWebAppUrl,
  gsSyncStatus,
  onSaveAccount,
  onDeleteAccount,
  onImportAccounts,
  onClearLogs,
  onSaveGsWebAppUrl,
  onPushAllToSheet,
  onShowAlert,
  onShowToast,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('accounts');
  const [userFilter, setUserFilter] = useState<'all' | 'siswa' | 'guru'>('all');

  // Account Form State
  const [editUserId, setEditUserId] = useState<string>('');
  const [role, setRole] = useState<UserRole>('siswa');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [kelas, setKelas] = useState('');

  // Import Excel / Sheet Modal State
  const [showImportModal, setShowImportModal] = useState(false);
  const [importMode, setImportMode] = useState<ImportSourceMode>('file');
  const [selectedFileName, setSelectedFileName] = useState('');
  const [sheetUrlInput, setSheetUrlInput] = useState('');
  const [isFetchingSheet, setIsFetchingSheet] = useState(false);
  const [parsedAccounts, setParsedAccounts] = useState<ImportedAccountDraft[]>([]);
  const [updateExisting, setUpdateExisting] = useState(true);

  // Google Sheet DB Config Modal State
  const [showDbModal, setShowDbModal] = useState(false);
  const [dbUrlDraft, setDbUrlDraft] = useState(gsWebAppUrl);

  const filteredUsers = useMemo(() => {
    if (userFilter === 'all') return users;
    return users.filter((u) => u.role === userFilter);
  }, [users, userFilter]);

  const resetAccountForm = () => {
    setEditUserId('');
    setRole('siswa');
    setName('');
    setUsername('');
    setPassword('');
    setKelas('');
  };

  const handleAccountSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanKelas = role === 'siswa' ? kelas.trim() || 'Umum' : '-';
    onSaveAccount(
      {
        role,
        name: name.trim(),
        username: username.trim(),
        password: password.trim(),
        kelas: cleanKelas,
      },
      editUserId || undefined
    );
    onShowToast(
      editUserId ? 'Akun pengguna berhasil diperbarui!' : 'Akun pengguna baru berhasil ditambahkan!'
    );
    resetAccountForm();
  };

  const handleEditUser = (u: UserAccount) => {
    setEditUserId(u.id);
    setRole(u.role);
    setName(u.name);
    setUsername(u.username);
    setPassword(u.password);
    setKelas(u.kelas === '-' ? '' : u.kelas);
  };

  const handleOpenImportModal = () => {
    setParsedAccounts([]);
    setSelectedFileName('');
    setSheetUrlInput('');
    setImportMode('file');
    setShowImportModal(true);
  };

  const handleDownloadTemplate = () => {
    const sampleRows = [
      { 'peran akun': 'siswa', 'nama lengkap': 'Andi Wijaya', username: '2026101', password: '123', kelas: 'XII TKJ 1' },
      { 'peran akun': 'siswa', 'nama lengkap': 'Nadia Putri', username: '2026102', password: '123', kelas: 'XII RPL 1' },
      { 'peran akun': 'guru', 'nama lengkap': 'Drs. Hendra Kusuma', username: 'guru2', password: 'guru123', kelas: '-' },
      { 'peran akun': 'admin', 'nama lengkap': 'Staff IT Medina', username: 'admin2', password: 'admin123', kelas: '-' },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template_Akun');
    XLSX.writeFile(wb, 'Template_Impor_Akun_CBT_SMK_Medina.xlsx');
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFileName(file.name);

    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const buf = new Uint8Array(ev.target?.result as ArrayBuffer);
        const wb = XLSX.read(buf, { type: 'array' });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
        const normalized = normalizeImportedRows(rows);
        if (normalized.length === 0) {
          setParsedAccounts([]);
          onShowAlert(
            'Data Tidak Ditemukan',
            'Pastikan file memiliki header kolom: peran akun, nama lengkap, username, password, kelas dan minimal 1 baris data valid.',
            'error'
          );
          return;
        }
        setParsedAccounts(normalized);
      } catch {
        onShowAlert(
          'Gagal Membaca File',
          'Format file tidak dapat dibaca. Gunakan file .xlsx, .xls, atau .csv yang valid.',
          'error'
        );
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleFetchGoogleSheet = async () => {
    const csvUrl = extractGoogleSheetCsvUrl(sheetUrlInput);
    if (!csvUrl) {
      onShowAlert(
        'URL Tidak Valid',
        'Masukkan link URL Google Spreadsheet yang valid.',
        'error'
      );
      return;
    }

    setIsFetchingSheet(true);
    try {
      const response = await fetch(csvUrl);
      if (!response.ok) throw new Error('HTTP error');
      const csvText = await response.text();
      if (csvText.trim().startsWith('<!DOCTYPE html')) {
        throw new Error('Sheet private');
      }
      const wb = XLSX.read(csvText, { type: 'string' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
      const normalized = normalizeImportedRows(rows);
      if (normalized.length === 0) {
        setParsedAccounts([]);
        onShowAlert(
          'Data Tidak Ditemukan',
          'Pastikan sheet memiliki kolom: peran akun, nama lengkap, username, password, kelas.',
          'error'
        );
      } else {
        setParsedAccounts(normalized);
      }
    } catch {
      onShowAlert(
        'Gagal Mengambil Google Sheet',
        'Pastikan akses berbagi Google Sheet diatur ke "Siapa saja yang memiliki link dapat melihat (Viewer)", atau unduh sebagai .xlsx / .csv lalu unggah pada tab Upload File.',
        'error'
      );
    } finally {
      setIsFetchingSheet(false);
    }
  };

  const handleConfirmImport = () => {
    if (parsedAccounts.length === 0) return;
    const { added, updated } = onImportAccounts(parsedAccounts, updateExisting);
    setShowImportModal(false);
    onShowToast(`Impor selesai: ${added} akun baru, ${updated} diperbarui!`);
  };

  const copyText = async (value: string, successMsg: string) => {
    try {
      await navigator.clipboard.writeText(value);
      onShowToast(successMsg);
    } catch {
      const el = document.createElement('textarea');
      el.value = value;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      onShowToast(successMsg);
    }
  };

  const handleCopyShareLink = () => {
    const targetDb = dbUrlDraft.trim() || gsWebAppUrl;
    if (!targetDb) {
      onShowAlert(
        'URL Belum Diisi',
        'Masukkan dan hubungkan URL Web App Google Apps Script terlebih dahulu.',
        'error'
      );
      return;
    }
    const urlObj = new URL(window.location.href);
    urlObj.searchParams.set('db', targetDb);
    void copyText(
      urlObj.toString(),
      'Link Akses HP (Siswa & Guru) berhasil disalin!'
    );
  };

  const dbStatusLabel =
    !gsWebAppUrl
      ? 'Mode Lokal (Google Sheet Belum Terhubung)'
      : gsSyncStatus === 'syncing'
        ? 'Menyinkronkan ke Google Sheet...'
        : gsSyncStatus === 'error'
          ? 'Gagal Sinkronisasi (Cek URL / Izin Sheet)'
          : 'Terhubung ke Database Google Sheet';

  const roleTextStyle: Record<UserRole, string> = {
    admin: 'text-purple-800 bg-purple-50 border-purple-200',
    guru: 'text-blue-800 bg-blue-50 border-blue-200',
    siswa: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  };

  return (
    <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Admin Header Banner */}
      <div className="bg-slate-900 rounded-2xl p-5 sm:p-6 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-purple-300">IT Support &amp; Administrator</p>
          <h1 className="text-xl sm:text-2xl font-extrabold">Manajemen CBT SMK Medina Bandung</h1>
          <p className="text-slate-300 text-xs sm:text-sm">
            Kelola akun pengguna, impor data massal, pantau pelanggaran ujian, dan sinkronkan ke Google Sheets.
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-3 text-xs">
            <span className="text-slate-300 font-medium">{dbStatusLabel}</span>
            <button
              type="button"
              onClick={() => {
                setDbUrlDraft(gsWebAppUrl);
                setShowDbModal(true);
              }}
              className="min-h-[36px] px-3.5 py-1.5 bg-white text-slate-900 hover:bg-slate-100 rounded-lg font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              <span>Database Google Sheet &amp; Script</span>
            </button>
          </div>
        </div>
        <div className="hidden sm:flex w-12 h-12 rounded-2xl bg-white/10 items-center justify-center shrink-0">
          <Shield className="w-6 h-6 text-purple-300" aria-hidden="true" />
        </div>
      </div>

      {/* Admin Tabs */}
      <div
        role="tablist"
        aria-label="Menu Administrator"
        className="grid grid-cols-2 gap-2 bg-white p-1.5 rounded-2xl border border-slate-200"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'accounts'}
          onClick={() => setActiveTab('accounts')}
          className={`min-h-[44px] py-2 px-4 rounded-xl text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'accounts'
              ? 'bg-purple-700 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="truncate">Kelola Akun Siswa &amp; Guru</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'logs'}
          onClick={() => setActiveTab('logs')}
          className={`min-h-[44px] py-2 px-4 rounded-xl text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'logs'
              ? 'bg-purple-700 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Log Pelanggaran</span>
          <span className="font-mono tabular-nums px-1.5 py-0.5 rounded bg-rose-600 text-white text-[11px]">
            {violationLogs.length}
          </span>
        </button>
      </div>

      {/* Tab 1: Account Management */}
      {activeTab === 'accounts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Add/Edit Account Form */}
          <section className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
            <h2 className="font-bold text-slate-900 text-base mb-4 flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-purple-700" aria-hidden="true" />
              <span>{editUserId ? 'Edit Akun Pengguna' : 'Tambah Akun Baru'}</span>
            </h2>

            <form onSubmit={handleAccountSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="acc-role" className="block text-xs font-bold text-slate-700 mb-1">
                  Peran Akun
                </label>
                <select
                  id="acc-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-purple-600 focus:bg-white focus:outline-none"
                >
                  <option value="siswa">Siswa</option>
                  <option value="guru">Guru</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              <div>
                <label htmlFor="acc-name" className="block text-xs font-bold text-slate-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  id="acc-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Ahmad Fauzi"
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="acc-username" className="block text-xs font-bold text-slate-700 mb-1">
                  Username / NIS / NIP
                </label>
                <input
                  id="acc-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Contoh: 20261001"
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono focus:ring-2 focus:ring-purple-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="acc-password" className="block text-xs font-bold text-slate-700 mb-1">
                  Password
                </label>
                <input
                  id="acc-password"
                  type="text"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 3 karakter"
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono focus:ring-2 focus:ring-purple-600 focus:bg-white focus:outline-none"
                />
              </div>

              {role === 'siswa' && (
                <div>
                  <label htmlFor="acc-class" className="block text-xs font-bold text-slate-700 mb-1">
                    Kelas (Khusus Siswa)
                  </label>
                  <input
                    id="acc-class"
                    type="text"
                    value={kelas}
                    onChange={(e) => setKelas(e.target.value)}
                    placeholder="Contoh: XI TKJ 2"
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-purple-600 focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              <div className="pt-2 flex gap-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] py-2.5 px-4 bg-purple-700 hover:bg-purple-800 text-white font-bold rounded-xl text-sm transition-colors cursor-pointer"
                >
                  Simpan Akun
                </button>
                {editUserId && (
                  <button
                    type="button"
                    onClick={resetAccountForm}
                    className="min-h-[44px] px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-sm cursor-pointer"
                  >
                    Batal
                  </button>
                )}
              </div>
            </form>
          </section>

          {/* User Directory */}
          <section className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-bold text-slate-900 text-base">
                Daftar Pengguna Terdaftar ({filteredUsers.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenImportModal}
                  className="min-h-[38px] px-3.5 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Impor Excel / Google Sheet</span>
                </button>
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                  {(['all', 'siswa', 'guru'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setUserFilter(f)}
                      className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                        userFilter === f
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {f === 'all' ? 'Semua' : f === 'siswa' ? 'Siswa' : 'Guru'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl max-h-[540px] overflow-y-auto">
              {filteredUsers.length === 0 ? (
                <div className="p-8 text-center text-slate-500 text-sm">
                  Tidak ada akun untuk filter ini.
                </div>
              ) : (
                filteredUsers.map((u) => (
                  <div
                    key={u.id}
                    className="p-3.5 sm:px-4 hover:bg-slate-50 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded border text-[11px] font-bold uppercase ${roleTextStyle[u.role]}`}
                        >
                          {u.role}
                        </span>
                        <h3 className="font-bold text-slate-900 text-sm truncate">{u.name}</h3>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        User: <strong className="font-mono text-slate-800">{u.username}</strong>{' '}
                        <span aria-hidden="true">·</span> Pass:{' '}
                        <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-slate-800">
                          {u.password}
                        </code>
                        {u.role === 'siswa' && (
                          <>
                            {' '}
                            <span aria-hidden="true">·</span> Kelas{' '}
                            <strong className="text-slate-800">{u.kelas}</strong>
                          </>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditUser(u)}
                        aria-label={`Edit akun ${u.name}`}
                        title="Edit Akun"
                        className="min-h-[38px] min-w-[38px] p-2 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-lg flex items-center justify-center cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteAccount(u.id);
                          onShowToast('Akun pengguna telah dihapus.');
                        }}
                        aria-label={`Hapus akun ${u.name}`}
                        title="Hapus Akun"
                        className="min-h-[38px] min-w-[38px] p-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* Tab 2: Violation Logs */}
      {activeTab === 'logs' && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-900 text-base sm:text-lg">
                Log Deteksi Kecurangan Siswa
              </h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Daftar siswa yang terdeteksi membuka aplikasi lain atau keluar dari layar ujian.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClearLogs();
                onShowToast('Log pelanggaran telah dibersihkan.');
              }}
              className="min-h-[40px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold self-start sm:self-auto cursor-pointer"
            >
              Bersihkan Log
            </button>
          </div>

          {violationLogs.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-sm border border-dashed border-slate-200 rounded-2xl">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" aria-hidden="true" />
              Belum ada pelanggaran ujian yang tercatat. Semua peserta tertib.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto">
              {violationLogs.map((log) => (
                <article
                  key={log.id}
                  className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-xs font-bold text-rose-900">
                      Pelanggaran ke-{log.violationNumber} <span aria-hidden="true">·</span>{' '}
                      <span className="text-slate-900">
                        {log.studentName} ({log.studentClass})
                      </span>
                    </p>
                    <p className="text-xs text-rose-800 font-medium mt-1">{log.reason}</p>
                    <p className="text-xs text-slate-600 mt-0.5">Ujian: {log.examTitle}</p>
                  </div>
                  <div className="text-xs font-mono font-bold tabular-nums text-rose-800 shrink-0">
                    {log.timestamp}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Modal: Impor Akun Excel / Google Sheet */}
      {showImportModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 backdrop-blur-sm p-4"
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-5 sm:p-6 border border-slate-200 max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center mb-4 shrink-0">
              <h3 id="import-modal-title" className="font-bold text-slate-900 text-base flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                <span>Impor Akun dari Excel / Google Sheet</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                aria-label="Tutup modal impor akun"
                className="w-9 h-9 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-4 pr-1 flex-1">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-emerald-950 space-y-1">
                  <p className="font-bold">Format Header Kolom Wajib:</p>
                  <p className="font-mono text-[11px] bg-white px-2.5 py-1 rounded border border-emerald-200 inline-block">
                    peran akun | nama lengkap | username | password | kelas
                  </p>
                  <p className="text-emerald-800">
                    Isi <strong>peran akun</strong> dengan: <code>siswa</code>, <code>guru</code>, atau <code>admin</code>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="min-h-[40px] px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Unduh Template Excel</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setImportMode('file')}
                  className={`min-h-[40px] py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                    importMode === 'file' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <FileUp className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Upload File Excel / CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('sheet')}
                  className={`min-h-[40px] py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                    importMode === 'sheet' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Link URL Google Sheet</span>
                </button>
              </div>

              {importMode === 'file' ? (
                <div className="space-y-2">
                  <label
                    htmlFor="excel-upload-input"
                    className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-slate-300 hover:border-emerald-600 rounded-xl cursor-pointer bg-slate-50 hover:bg-emerald-50/40 transition-colors p-4 text-center"
                  >
                    <FileUp className="w-6 h-6 text-emerald-700 mb-1.5" aria-hidden="true" />
                    <span className="text-xs font-semibold text-slate-800">
                      {selectedFileName
                        ? `File terpilih: ${selectedFileName}`
                        : 'Klik untuk memilih file Excel (.xlsx, .xls) atau CSV'}
                    </span>
                    <span className="text-[11px] text-slate-500 mt-0.5">
                      Mendukung data ratusan akun siswa &amp; guru sekaligus
                    </span>
                    <input
                      id="excel-upload-input"
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
              ) : (
                <div className="space-y-2">
                  <label htmlFor="sheet-url-input" className="block text-xs font-bold text-slate-700">
                    Tempel Link URL Google Sheet
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      id="sheet-url-input"
                      type="url"
                      value={sheetUrlInput}
                      onChange={(e) => setSheetUrlInput(e.target.value)}
                      placeholder="https://docs.google.com/spreadsheets/d/..."
                      className="flex-1 min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-600 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isFetchingSheet}
                      onClick={handleFetchGoogleSheet}
                      className="min-h-[44px] px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isFetchingSheet ? 'animate-spin' : ''}`} aria-hidden="true" />
                      <span>{isFetchingSheet ? 'Memuat...' : 'Muat Data Sheet'}</span>
                    </button>
                  </div>
                  <p className="text-xs text-slate-500">
                    Pastikan akses berbagi Google Sheet diatur ke <strong>&ldquo;Siapa saja yang memiliki link dapat melihat (Viewer)&rdquo;</strong>.
                  </p>
                </div>
              )}

              {parsedAccounts.length > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      {parsedAccounts.length} akun valid siap diimpor
                    </span>
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={updateExisting}
                        onChange={(e) => setUpdateExisting(e.target.checked)}
                        className="rounded accent-purple-700"
                      />
                      <span>Perbarui jika username sudah ada</span>
                    </label>
                  </div>

                  <div className="max-h-48 overflow-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-100 text-slate-700 font-bold sticky top-0">
                        <tr>
                          <th className="py-2 px-3">Peran</th>
                          <th className="py-2 px-3">Nama Lengkap</th>
                          <th className="py-2 px-3">Username</th>
                          <th className="py-2 px-3">Password</th>
                          <th className="py-2 px-3">Kelas</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 bg-white">
                        {parsedAccounts.map((acc, idx) => (
                          <tr key={`${acc.username}-${idx}`}>
                            <td className="py-1.5 px-3 font-bold uppercase">{acc.role}</td>
                            <td className="py-1.5 px-3 font-medium text-slate-900">{acc.name}</td>
                            <td className="py-1.5 px-3 font-mono">{acc.username}</td>
                            <td className="py-1.5 px-3 font-mono">{acc.password}</td>
                            <td className="py-1.5 px-3">{acc.kelas}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-2.5 pt-4 mt-3 border-t border-slate-100 shrink-0">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="flex-1 min-h-[44px] py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs sm:text-sm cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={parsedAccounts.length === 0}
                onClick={handleConfirmImport}
                className="flex-1 min-h-[44px] py-2.5 bg-purple-700 hover:bg-purple-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold rounded-xl text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Impor Sekarang</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Konfigurasi Database Google Sheets & Apps Script */}
      {showDbModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gs-db-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4"
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-5 sm:p-6 border border-slate-200 max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center mb-4 shrink-0">
              <h3 id="gs-db-modal-title" className="font-bold text-slate-900 text-base flex items-center gap-2">
                <Database className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                <span>Integrasi Database Google Sheets (Real-Time)</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowDbModal(false)}
                aria-label="Tutup modal konfigurasi database"
                className="w-9 h-9 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-4 pr-1 flex-1 text-xs">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <label htmlFor="gs-webapp-url" className="block font-bold text-slate-800">
                  URL Web App Google Apps Script
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="gs-webapp-url"
                    type="url"
                    value={dbUrlDraft}
                    onChange={(e) => setDbUrlDraft(e.target.value)}
                    placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                    className="flex-1 min-h-[44px] px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={() => void onSaveGsWebAppUrl(dbUrlDraft.trim())}
                    className="min-h-[44px] px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Plug className="w-4 h-4" aria-hidden="true" />
                    <span>Hubungkan &amp; Sinkronkan</span>
                  </button>
                </div>

                <p className="text-slate-600">
                  Semua data Akun, Bank Soal, Hasil/Nilai Ujian, dan Log Pelanggaran otomatis tersimpan ke 4 tab sheet.
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="min-h-[38px] px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Salin Link Akses HP (Siswa &amp; Guru)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onPushAllToSheet()}
                    className="min-h-[38px] px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Upload Data Saat Ini ke Sheet</span>
                  </button>
                </div>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-1.5 text-amber-950">
                <p className="font-bold text-xs">Cara Membuat Database di Google Sheet:</p>
                <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                  <li>
                    Buka <strong>Google Sheets</strong> baru di Google Drive sekolah (misal nama file:{' '}
                    <code>DB_CBT_SMK_Medina</code>).
                  </li>
                  <li>
                    Klik menu <strong>Ekstensi (Extensions) &rarr; Apps Script</strong>.
                  </li>
                  <li>
                    Hapus seluruh kode bawaan, tempel kode <strong>Apps Script</strong> di bawah ini, lalu klik{' '}
                    <strong>Simpan</strong>.
                  </li>
                  <li>
                    Klik <strong>Terapkan (Deploy) &rarr; Deployment baru</strong>.
                  </li>
                  <li>
                    Pilih jenis: <strong>Aplikasi web (Web app)</strong> · Jalankan sebagai:{' '}
                    <strong>Saya (Me)</strong> · Yang memiliki akses: <strong>Siapa saja (Anyone)</strong>.
                  </li>
                  <li>
                    Klik <strong>Terapkan</strong>, izinkan akses, lalu salin <strong>URL Aplikasi Web</strong> ke kolom di atas.
                  </li>
                </ol>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-800">
                    Source Code Database Google Apps Script (Code.gs)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        APPS_SCRIPT_CODE,
                        'Kode Google Apps Script berhasil disalin!'
                      )
                    }
                    className="min-h-[36px] px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Salin Kode Script</span>
                  </button>
                </div>
                <textarea
                  readOnly
                  aria-label="Source code Google Apps Script"
                  rows={9}
                  value={APPS_SCRIPT_CODE}
                  className="w-full p-3 bg-slate-900 text-emerald-300 font-mono text-[11px] rounded-xl border border-slate-700 focus:outline-none select-all"
                />
              </div>
            </div>

            <div className="pt-4 mt-3 border-t border-slate-100 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setShowDbModal(false)}
                className="min-h-[44px] px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs sm:text-sm cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
