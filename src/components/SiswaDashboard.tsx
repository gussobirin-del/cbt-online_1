import { useState, type FormEvent } from 'react';
import {
  CheckCheck,
  Clock,
  FileText,
  GraduationCap,
  KeyRound,
  Lock,
  PlayCircle,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { ExamPackage, ExamSubmission, UserAccount } from '../types/cbt';
import { formatDisplayDateTime, isExamAvailableForStudent } from '../utils/cbtLogic';

interface SiswaDashboardProps {
  student: UserAccount;
  exams: ExamPackage[];
  submissions: ExamSubmission[];
  onRefresh: () => void;
  onStartExam: (exam: ExamPackage) => void;
  onShowAlert: (title: string, message: string, tone: 'info' | 'success' | 'error') => void;
}

export function SiswaDashboard({
  student,
  exams,
  submissions,
  onRefresh,
  onStartExam,
  onShowAlert,
}: SiswaDashboardProps) {
  const [tokenExam, setTokenExam] = useState<ExamPackage | null>(null);
  const [tokenInput, setTokenInput] = useState('');

  const handleOpenTokenModal = (exam: ExamPackage) => {
    const alreadyLocked = submissions.some(
      (s) =>
        s.examId === exam.id &&
        (s.studentId === student.id || s.studentUsername === student.username) &&
        s.locked
    );

    if (alreadyLocked) {
      onShowAlert(
        'Ujian Terkunci',
        'Anda sudah menyelesaikan ujian ini sebelumnya dan jawaban Anda telah masuk ke penilaian guru.',
        'error'
      );
      onRefresh();
      return;
    }

    setTokenExam(exam);
    setTokenInput('');
  };

  const handleVerifyToken = (e: FormEvent) => {
    e.preventDefault();
    if (!tokenExam) return;

    if (tokenInput.trim().toUpperCase() !== tokenExam.token.toUpperCase()) {
      onShowAlert(
        'Token Salah',
        'Token ujian yang Anda masukkan tidak sesuai. Silakan tanyakan token yang benar kepada Guru atau Pengawas ruang.',
        'error'
      );
      return;
    }

    const chosen = tokenExam;
    setTokenExam(null);
    setTokenInput('');
    onStartExam(chosen);
  };

  return (
    <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Top Student Profile + Anti-Cheat Rules Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-5 bg-emerald-800 rounded-2xl p-5 sm:p-6 text-white flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-emerald-200">Peserta Ujian</p>
            <h1 className="text-xl sm:text-2xl font-extrabold mt-1 truncate">{student.name}</h1>
            <p className="text-emerald-100 text-xs sm:text-sm mt-1">
              NIS {student.username} <span aria-hidden="true">·</span> Kelas {student.kelas}
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
            <GraduationCap className="w-6 h-6" aria-hidden="true" />
          </div>
        </div>

        <div className="lg:col-span-7 bg-amber-50 border border-amber-200 rounded-2xl p-5 flex gap-3.5 items-start">
          <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs sm:text-sm text-amber-950 leading-relaxed">
            <h2 className="font-bold text-amber-950 mb-1">Mode Pengawasan Aktif (Anti-Curang)</h2>
            <p>
              Selama ujian berlangsung, <strong>dilarang</strong> berpindah aplikasi, membuka tab browser lain, atau keluar dari layar ujian. Sistem otomatis membunyikan alarm, mencatat pelanggaran, dan mengunci ujian jika mencapai 3 kali pelanggaran.
            </p>
          </div>
        </div>
      </div>

      {/* Exam Schedule List */}
      <section aria-labelledby="jadwal-ujian-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="jadwal-ujian-heading" className="font-bold text-slate-900 text-base sm:text-lg flex items-center gap-2">
            <FileText className="w-5 h-5 text-emerald-700" aria-hidden="true" />
            <span>Daftar Jadwal Ujian</span>
          </h2>
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-[40px] px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-emerald-700 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>

        {exams.length === 0 ? (
          <div className="bg-white border border-slate-200 p-8 rounded-2xl text-center text-slate-500 text-sm">
            Belum ada jadwal ujian yang tersedia.
          </div>
        ) : (
          <div className="space-y-3">
            {exams.map((exam) => {
              const existingSub = submissions.find(
                (s) =>
                  s.examId === exam.id &&
                  (s.studentId === student.id || s.studentUsername === student.username) &&
                  s.locked
              );

              const isAvailable = isExamAvailableForStudent(exam);
              const formattedRelease = formatDisplayDateTime(exam.releaseDate);

              if (existingSub) {
                const hasScore =
                  existingSub.score !== null &&
                  existingSub.score !== undefined &&
                  String(existingSub.score) !== '';

                return (
                  <article
                    key={exam.id}
                    className="bg-slate-50 rounded-2xl p-5 border border-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-slate-900 text-white font-bold">
                          <Lock className="w-3 h-3 text-amber-400" aria-hidden="true" />
                          <span>Sudah Selesai · Terkunci</span>
                        </span>
                        <span className="text-slate-500 font-medium">Masuk Penilaian</span>
                      </div>
                      <h3 className="font-bold text-slate-900 text-base">{exam.title}</h3>
                      <p className="text-xs text-slate-600">
                        {exam.subject} <span aria-hidden="true">·</span> Selesai pada {existingSub.submittedAt}
                      </p>
                      <p className="text-xs text-slate-600">
                        Status Nilai:{' '}
                        {hasScore ? (
                          <strong className="text-emerald-800 font-mono tabular-nums">
                            {existingSub.score} / 100
                          </strong>
                        ) : (
                          <span className="text-amber-800 font-medium">
                            Menunggu rekapitulasi nilai dari Guru
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="shrink-0">
                      <button
                        type="button"
                        disabled
                        className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 bg-slate-200 text-slate-700 font-bold rounded-xl text-xs cursor-not-allowed flex items-center justify-center gap-2 border border-slate-300"
                      >
                        <CheckCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                        <span>Terkunci (Sudah Dikerjakan)</span>
                      </button>
                    </div>
                  </article>
                );
              }

              return (
                <article
                  key={exam.id}
                  className={`bg-white rounded-2xl p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                    isAvailable ? 'border-emerald-200' : 'border-slate-200'
                  }`}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md font-bold ${
                          isAvailable
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {isAvailable ? 'Aktif / Tayang' : 'Belum Tayang'}
                      </span>
                      <span className="text-slate-500 font-medium">
                        Kelas {exam.targetClass}
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-900 text-base">{exam.title}</h3>
                    <p className="text-xs text-slate-600">
                      {exam.subject} <span aria-hidden="true">·</span> Durasi{' '}
                      <strong className="tabular-nums">{exam.duration} Menit</strong>
                    </p>
                    <p
                      className={`text-xs font-medium flex items-center gap-1.5 ${
                        isAvailable ? 'text-emerald-800' : 'text-amber-800'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Jadwal Tayang: {formattedRelease}</span>
                    </p>
                  </div>

                  <div className="shrink-0">
                    {isAvailable ? (
                      <button
                        type="button"
                        onClick={() => handleOpenTokenModal(exam)}
                        className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <KeyRound className="w-4 h-4" aria-hidden="true" />
                        <span>Kerjakan Soal</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 bg-slate-100 text-slate-500 border border-slate-200 font-bold rounded-xl text-xs cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        <Lock className="w-4 h-4" aria-hidden="true" />
                        <span>Menunggu Jadwal Tayang</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Token Verification Modal */}
      {tokenExam && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="token-modal-title"
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 id="token-modal-title" className="font-bold text-slate-900 text-lg">
                Verifikasi Token Ujian
              </h3>
              <button
                type="button"
                onClick={() => setTokenExam(null)}
                aria-label="Tutup modal token"
                className="w-9 h-9 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 mb-4">
              <p className="font-bold text-sm text-slate-900">{tokenExam.title}</p>
              <p className="text-xs text-slate-500 mt-0.5">
                {tokenExam.subject} <span aria-hidden="true">·</span> {tokenExam.duration} Menit
              </p>
            </div>

            <form onSubmit={handleVerifyToken} className="space-y-4">
              <div>
                <label
                  htmlFor="input-exam-token"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Masukkan Token dari Pengawas
                </label>
                <input
                  id="input-exam-token"
                  type="text"
                  required
                  autoFocus
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="CONTOH: MEDINA"
                  className="w-full min-h-[48px] px-4 py-2.5 text-center font-mono font-bold tracking-widest uppercase text-lg bg-slate-50 border-2 border-slate-300 rounded-xl focus:outline-none focus:border-emerald-600"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[46px] py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <PlayCircle className="w-4 h-4" aria-hidden="true" />
                <span>Mulai Mengerjakan</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
