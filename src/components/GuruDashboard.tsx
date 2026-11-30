import { useMemo, useState, type FormEvent } from 'react';
import {
  Award,
  BookOpenCheck,
  Calendar,
  CalendarCheck,
  Dices,
  Edit3,
  FileSpreadsheet,
  Link2,
  Lock,
  PauseCircle,
  Plus,
  PlusCircle,
  Rocket,
  Save,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import type { ExamPackage, ExamReleaseMode, ExamSubmission, UserAccount } from '../types/cbt';
import {
  buildRecapCsv,
  clampScore,
  formatDisplayDateTime,
  generateRandomToken,
  getOffsetDatetimeLocal,
  isExamAvailableForStudent,
  toLocalDatetimeInputValue,
} from '../utils/cbtLogic';

interface GuruDashboardProps {
  teacher: UserAccount;
  exams: ExamPackage[];
  submissions: ExamSubmission[];
  onCreateExam: (exam: ExamPackage) => void;
  onUpdateExam: (examId: string, patch: Partial<ExamPackage>) => void;
  onDeleteExam: (examId: string) => void;
  onUpdateScore: (subId: string, score: number | null) => void;
  onUnlockSubmission: (subId: string) => void;
  onShowAlert: (title: string, message: string, tone: 'info' | 'success' | 'error') => void;
  onShowToast: (message: string) => void;
}

type GuruTab = 'bank' | 'rilis' | 'rekap';

export function GuruDashboard({
  teacher,
  exams,
  submissions,
  onCreateExam,
  onUpdateExam,
  onDeleteExam,
  onUpdateScore,
  onUnlockSubmission,
  onShowAlert,
  onShowToast,
}: GuruDashboardProps) {
  const [activeTab, setActiveTab] = useState<GuruTab>('rilis');

  // Create exam form state
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [targetClass, setTargetClass] = useState('');
  const [duration, setDuration] = useState(60);
  const [token, setToken] = useState('');
  const [releaseDate, setReleaseDate] = useState(() => getOffsetDatetimeLocal(0));
  const [status, setStatus] = useState<ExamReleaseMode>('scheduled');
  const [formUrl, setFormUrl] = useState('');

  // Edit exam modal state
  const [editingExam, setEditingExam] = useState<ExamPackage | null>(null);
  const [editUrl, setEditUrl] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editToken, setEditToken] = useState('');

  // Recap filter state
  const [recapExamFilter, setRecapExamFilter] = useState('all');
  const [recapClassFilter, setRecapClassFilter] = useState('all');

  const uniqueClasses = useMemo(
    () => Array.from(new Set(submissions.map((s) => s.studentClass).filter(Boolean))),
    [submissions]
  );

  const filteredSubmissions = useMemo(
    () =>
      submissions.filter((s) => {
        const matchExam = recapExamFilter === 'all' || s.examId === recapExamFilter;
        const matchClass = recapClassFilter === 'all' || s.studentClass === recapClassFilter;
        return matchExam && matchClass;
      }),
    [submissions, recapExamFilter, recapClassFilter]
  );

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    const newExam: ExamPackage = {
      id: `ex_${Date.now()}`,
      title: title.trim(),
      subject: subject.trim(),
      targetClass: targetClass.trim(),
      duration: Number(duration) || 60,
      token: token.trim().toUpperCase(),
      releaseDate,
      formUrl: formUrl.trim(),
      status,
      createdBy: teacher.name,
    };

    onCreateExam(newExam);
    setTitle('');
    setSubject('');
    setTargetClass('');
    setDuration(60);
    setToken('');
    setReleaseDate(getOffsetDatetimeLocal(0));
    setStatus('scheduled');
    setFormUrl('');

    onShowAlert(
      'Soal & Jadwal Tersimpan',
      `Paket ujian "${newExam.title}" dijadwalkan tayang pada ${formatDisplayDateTime(newExam.releaseDate)} dengan Token: ${newExam.token}.`,
      'success'
    );
    setActiveTab('rilis');
  };

  const openEditModal = (exam: ExamPackage) => {
    setEditingExam(exam);
    setEditUrl(exam.formUrl || '');
    setEditDate(toLocalDatetimeInputValue(exam.releaseDate));
    setEditToken(exam.token || '');
  };

  const handleSaveEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!editingExam) return;

    const cleanUrl = editUrl.trim();
    const cleanToken = editToken.trim().toUpperCase();
    if (!cleanUrl || !editDate || !cleanToken) {
      onShowAlert(
        'Data Belum Lengkap',
        'Harap isi Link URL Google Form, Tanggal & Jam Rilis, serta Token Ujian.',
        'error'
      );
      return;
    }

    onUpdateExam(editingExam.id, {
      formUrl: cleanUrl,
      releaseDate: editDate,
      token: cleanToken,
      status: 'scheduled',
    });
    setEditingExam(null);
    onShowToast('Perubahan paket soal berhasil disimpan!');
  };

  const handleToggleRelease = (exam: ExamPackage) => {
    const currentlyLive = isExamAvailableForStudent(exam);
    onUpdateExam(exam.id, {
      status: currentlyLive ? 'upcoming' : 'released',
    });
    onShowToast(
      currentlyLive
        ? 'Paket soal ditahan / dinonaktifkan.'
        : 'Paket soal ditayangkan sekarang!'
    );
  };

  const handleExportExcelAndCsv = () => {
    const exportRows = filteredSubmissions.map((s) => ({
      'Nama Siswa': s.studentName,
      'NIS / Username': s.studentUsername,
      Kelas: s.studentClass,
      'Paket Ujian': s.examTitle,
      'Waktu Selesai': s.submittedAt,
      Pelanggaran: s.violations,
      Nilai: s.score !== null && s.score !== undefined ? s.score : 'Belum Dinilai',
    }));

    if (exportRows.length > 0) {
      const ws = XLSX.utils.json_to_sheet(exportRows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Rekap_Nilai');
      XLSX.writeFile(wb, `Rekap_Nilai_CBT_SMK_Medina_${new Date().toISOString().slice(0, 10)}.xlsx`);
    } else {
      const csvContent = buildRecapCsv(filteredSubmissions);
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Rekap_Nilai_CBT_SMK_Medina_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
    onShowToast('File rekap nilai berhasil diunduh!');
  };

  return (
    <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Teacher Profile Banner */}
      <div className="bg-blue-700 rounded-2xl p-5 sm:p-6 text-white flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-blue-200">Portal Pengajar</p>
          <h1 className="text-xl sm:text-2xl font-extrabold mt-1 truncate">{teacher.name}</h1>
          <p className="text-blue-100 text-xs sm:text-sm mt-1">
            NIP/User {teacher.username} <span aria-hidden="true">·</span> SMK Medina Bandung
          </p>
        </div>
        <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
          <BookOpenCheck className="w-6 h-6" aria-hidden="true" />
        </div>
      </div>

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Menu Guru"
        className="grid grid-cols-3 gap-1.5 sm:gap-2 bg-white p-1.5 rounded-2xl border border-slate-200"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'bank'}
          onClick={() => setActiveTab('bank')}
          className={`min-h-[44px] py-2 px-1.5 sm:px-3 rounded-xl text-[11px] sm:text-sm font-bold transition-colors flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'bank'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <PlusCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Buat Soal</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'rilis'}
          onClick={() => setActiveTab('rilis')}
          className={`min-h-[44px] py-2 px-1.5 sm:px-3 rounded-xl text-[11px] sm:text-sm font-bold transition-colors flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'rilis'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <CalendarCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="truncate max-w-full">Bank Soal &amp; Jadwal</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'rekap'}
          onClick={() => setActiveTab('rekap')}
          className={`min-h-[44px] py-2 px-1.5 sm:px-3 rounded-xl text-[11px] sm:text-sm font-bold transition-colors flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 whitespace-nowrap cursor-pointer ${
            activeTab === 'rekap'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="truncate max-w-full">Rekapitulasi Nilai</span>
        </button>
      </div>

      {/* Tab 1: Create Exam */}
      {activeTab === 'bank' && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
          <h2 className="font-bold text-slate-900 text-base sm:text-lg mb-1">
            Input Paket Ujian &amp; Jadwal Tayang
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mb-6">
            Atur jadwal tayang soal dan tempelkan tautan Google Form Anda. Siswa hanya dapat mengakses ujian setelah waktu tayang tiba atau status diaktifkan.
          </p>

          <form onSubmit={handleCreateSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="create-title" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Judul Ujian / Penilaian
                </label>
                <input
                  id="create-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: PAS Ganjil Pemrograman Web"
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="create-subject" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Mata Pelajaran
                </label>
                <input
                  id="create-subject"
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Contoh: Produktif RPL / TKJ"
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="create-class" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Target Kelas
                </label>
                <input
                  id="create-class"
                  type="text"
                  required
                  value={targetClass}
                  onChange={(e) => setTargetClass(e.target.value)}
                  placeholder="Contoh: XII TKJ 1 / Semua"
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="create-duration" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Durasi (Menit)
                </label>
                <input
                  id="create-duration"
                  type="number"
                  required
                  min={5}
                  max={240}
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono tabular-nums focus:ring-2 focus:ring-blue-600 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="create-token" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Token Ujian
                </label>
                <div className="flex gap-2">
                  <input
                    id="create-token"
                    type="text"
                    required
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="TOKEN123"
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-bold uppercase focus:ring-2 focus:ring-blue-600 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setToken(generateRandomToken())}
                    aria-label="Acak Token"
                    title="Acak Token"
                    className="min-h-[44px] px-3.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold shrink-0 cursor-pointer"
                  >
                    <Dices className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="create-release" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Tanggal &amp; Jam Tayang / Rilis Soal
                </label>
                <input
                  id="create-release"
                  type="datetime-local"
                  required
                  value={releaseDate}
                  onChange={(e) => setReleaseDate(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-600 focus:bg-white focus:outline-none"
                />
                <p className="text-xs text-slate-500 mt-1">
                  Soal otomatis terbuka bagi siswa saat tanggal &amp; jam ini tiba.
                </p>
              </div>
              <div>
                <label htmlFor="create-status" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Mode Rilis Kontrol
                </label>
                <select
                  id="create-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ExamReleaseMode)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-blue-600 focus:bg-white focus:outline-none"
                >
                  <option value="scheduled">Sesuai Jadwal Tayang (Otomatis)</option>
                  <option value="released">Rilis Aktif Sekarang (Buka Paksa)</option>
                  <option value="upcoming">Tahan / Nonaktifkan Sementara</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="create-url" className="block text-xs font-bold text-slate-700 mb-1.5">
                Link URL Google Form
              </label>
              <input
                id="create-url"
                type="url"
                required
                value={formUrl}
                onChange={(e) => setFormUrl(e.target.value)}
                placeholder="https://docs.google.com/forms/d/e/.../viewform"
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-600 focus:bg-white focus:outline-none"
              />
              <p className="text-xs text-slate-500 mt-1">
                Tempel tautan Kirim / Send dari Google Form. Sistem otomatis menyesuaikan mode tampilan layar penuh.
              </p>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full min-h-[46px] py-3 px-5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2 text-sm cursor-pointer"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>Simpan ke Bank Soal &amp; Jadwalkan</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Tab 2: Bank Soal & Jadwal */}
      {activeTab === 'rilis' && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-900 text-base sm:text-lg">
                Daftar Bank Soal &amp; Jadwal Tayang
              </h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Ubah tanggal tayang, tautan Google Form, token, atau aktifkan rilis soal secara langsung.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('bank')}
              className="min-h-[44px] px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Paket Soal</span>
            </button>
          </div>

          {exams.length === 0 ? (
            <div className="bg-white border border-slate-200 p-8 rounded-2xl text-center text-slate-500 text-sm">
              Belum ada soal yang dibuat. Klik &ldquo;Buat Soal&rdquo; untuk menambahkan paket ujian.
            </div>
          ) : (
            <div className="space-y-3">
              {exams.map((exam) => {
                const isLive = isExamAvailableForStudent(exam);
                const formattedDate = formatDisplayDateTime(exam.releaseDate);
                return (
                  <article
                    key={exam.id}
                    className="bg-white rounded-2xl p-5 border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`px-2.5 py-0.5 rounded-md font-bold ${
                            isLive
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {isLive ? 'Tayang / Aktif di Siswa' : 'Terjadwal / Belum Tayang'}
                        </span>
                        <span className="font-mono font-bold text-slate-700">
                          Token: {exam.token}
                        </span>
                      </div>
                      <h3 className="font-bold text-slate-900 text-base">{exam.title}</h3>
                      <p className="text-xs text-slate-600">
                        {exam.subject} <span aria-hidden="true">·</span> Kelas {exam.targetClass}{' '}
                        <span aria-hidden="true">·</span>{' '}
                        <span className="tabular-nums">{exam.duration} Menit</span>
                      </p>
                      <p className="text-xs text-slate-400 truncate max-w-xl flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{exam.formUrl}</span>
                      </p>
                      <p className="text-xs font-medium text-blue-800 flex items-center gap-1.5 pt-0.5">
                        <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Tayang: {formattedDate}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(exam)}
                        className="min-h-[44px] px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Edit Paket Soal</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleRelease(exam)}
                        className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold text-white transition-colors flex items-center gap-1.5 cursor-pointer ${
                          isLive
                            ? 'bg-amber-600 hover:bg-amber-700'
                            : 'bg-emerald-600 hover:bg-emerald-700'
                        }`}
                      >
                        {isLive ? (
                          <>
                            <PauseCircle className="w-4 h-4" aria-hidden="true" />
                            <span>Tahan / Nonaktifkan</span>
                          </>
                        ) : (
                          <>
                            <Rocket className="w-4 h-4" aria-hidden="true" />
                            <span>Tayangkan Sekarang</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onDeleteExam(exam.id);
                          onShowToast('Paket soal berhasil dihapus.');
                        }}
                        aria-label={`Hapus paket soal ${exam.title}`}
                        title="Hapus Ujian"
                        className="min-h-[44px] min-w-[44px] p-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Tab 3: Rekapitulasi Nilai */}
      {activeTab === 'rekap' && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-900 text-base sm:text-lg">
                Rekapitulasi Hasil &amp; Penilaian Ujian
              </h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Siswa yang telah menekan tombol selesai akan terkunci otomatis dan masuk ke daftar penilaian ini.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportExcelAndCsv}
              className="min-h-[44px] px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              <span>Export Excel / CSV</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div>
              <label htmlFor="recap-exam-filter" className="block text-xs font-bold text-slate-600 mb-1">
                Filter Paket Ujian
              </label>
              <select
                id="recap-exam-filter"
                value={recapExamFilter}
                onChange={(e) => setRecapExamFilter(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="all">Semua Paket Ujian</option>
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="recap-class-filter" className="block text-xs font-bold text-slate-600 mb-1">
                Filter Kelas
              </label>
              <select
                id="recap-class-filter"
                value={recapClassFilter}
                onChange={(e) => setRecapClassFilter(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="all">Semua Kelas</option>
                {uniqueClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                  <th className="py-3 px-3.5">Siswa</th>
                  <th className="py-3 px-3.5">Kelas</th>
                  <th className="py-3 px-3.5">Paket Ujian</th>
                  <th className="py-3 px-3.5 text-center">Pelanggaran</th>
                  <th className="py-3 px-3.5 text-center">Status</th>
                  <th className="py-3 px-3.5 text-center">Nilai (0-100)</th>
                  <th className="py-3 px-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filteredSubmissions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      Belum ada data siswa yang menyelesaikan ujian.
                    </td>
                  </tr>
                ) : (
                  filteredSubmissions.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-50">
                      <td className="py-3 px-3.5">
                        <p className="font-bold text-slate-900">{sub.studentName}</p>
                        <p className="text-[11px] text-slate-500 font-mono">
                          NIS {sub.studentUsername}
                        </p>
                      </td>
                      <td className="py-3 px-3.5 font-semibold text-slate-700 whitespace-nowrap">
                        {sub.studentClass}
                      </td>
                      <td className="py-3 px-3.5">
                        <p className="font-semibold text-slate-900">{sub.examTitle}</p>
                        <p className="text-[11px] text-slate-500">{sub.submittedAt}</p>
                      </td>
                      <td className="py-3 px-3.5 text-center font-mono tabular-nums font-bold">
                        <span
                          className={
                            sub.violations > 0 ? 'text-rose-700' : 'text-emerald-700'
                          }
                        >
                          {sub.violations}x
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-center">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-900 text-white rounded text-[11px] font-bold">
                          <Lock className="w-3 h-3 text-amber-400" aria-hidden="true" />
                          <span>Terkunci</span>
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-center">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          aria-label={`Nilai untuk ${sub.studentName}`}
                          value={sub.score ?? ''}
                          placeholder="-"
                          onChange={(e) => {
                            const next = clampScore(e.target.value);
                            onUpdateScore(sub.id, next);
                            onShowToast('Nilai siswa berhasil diperbarui!');
                          }}
                          className="w-16 min-h-[36px] px-2 py-1 text-center font-mono font-bold tabular-nums bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 focus:outline-none"
                        />
                      </td>
                      <td className="py-3 px-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            onUnlockSubmission(sub.id);
                            onShowToast('Kunci ujian siswa telah direset.');
                          }}
                          aria-label={`Buka kunci ujian untuk ${sub.studentName}`}
                          className="min-h-[36px] px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Unlock className="w-3 h-3" aria-hidden="true" />
                          <span>Buka Kunci</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Edit Exam Modal */}
      {editingExam && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-exam-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 backdrop-blur-sm p-4"
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <div className="flex justify-between items-center mb-4">
              <h3 id="edit-exam-modal-title" className="font-bold text-slate-900 text-base">
                Edit Paket Soal &amp; Jadwal
              </h3>
              <button
                type="button"
                onClick={() => setEditingExam(null)}
                aria-label="Tutup modal edit paket soal"
                className="w-9 h-9 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-xs font-bold text-blue-900 bg-blue-50 border border-blue-200 px-3.5 py-2.5 rounded-xl mb-4">
              {editingExam.title} <span aria-hidden="true">·</span> {editingExam.subject} ({editingExam.targetClass})
            </p>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label htmlFor="edit-exam-url" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Link URL Google Form
                </label>
                <input
                  id="edit-exam-url"
                  type={editUrl.trim() === 'DEMO_INTERNAL' ? 'text' : 'url'}
                  required
                  value={editUrl}
                  onChange={(e) => setEditUrl(e.target.value)}
                  placeholder="https://docs.google.com/forms/d/e/.../viewform"
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="edit-exam-date" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Tanggal &amp; Jam Tayang / Rilis Soal
                </label>
                <input
                  id="edit-exam-date"
                  type="datetime-local"
                  required
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="edit-exam-token" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Token Ujian
                </label>
                <div className="flex gap-2">
                  <input
                    id="edit-exam-token"
                    type="text"
                    required
                    value={editToken}
                    onChange={(e) => setEditToken(e.target.value)}
                    placeholder="CONTOH: MEDINA26"
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-mono font-bold uppercase tracking-wider focus:ring-2 focus:ring-blue-600 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setEditToken(generateRandomToken())}
                    className="min-h-[44px] px-3.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Dices className="w-4 h-4" aria-hidden="true" />
                    <span>Acak</span>
                  </button>
                </div>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingExam(null)}
                  className="flex-1 min-h-[44px] py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs sm:text-sm cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  <span>Simpan Perubahan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
