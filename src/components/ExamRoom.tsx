import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, ShieldAlert } from 'lucide-react';
import type { ExamPackage, UserAccount } from '../types/cbt';
import { MAX_VIOLATIONS } from '../data/defaults';
import { playViolationAlarm } from '../utils/alarm';
import { formatGoogleFormEmbedUrl, formatTimerSeconds } from '../utils/cbtLogic';

interface ExamRoomProps {
  exam: ExamPackage;
  student: UserAccount;
  onLogViolation: (examTitle: string, violationNumber: number, reason: string) => void;
  onFinishExam: (params: { isForced: boolean; reason?: string; violations: number }) => void;
  onRequestConfirmFinish: (onConfirm: () => void) => void;
}

export function ExamRoom({
  exam,
  student,
  onLogViolation,
  onFinishExam,
  onRequestConfirmFinish,
}: ExamRoomProps) {
  const [remainingSeconds, setRemainingSeconds] = useState(() => exam.duration * 60);
  const [violations, setViolations] = useState(0);
  const [showCheatWarning, setShowCheatWarning] = useState(false);
  const [demoAnswers, setDemoAnswers] = useState<{ q1: string; q2: string }>({ q1: '', q2: '' });

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const lastViolationTimeRef = useRef(0);
  const violationsRef = useRef(0);
  const finishedRef = useRef(false);

  const embedUrl = formatGoogleFormEmbedUrl(exam.formUrl);
  const isInternalDemo = embedUrl === 'DEMO_INTERNAL';

  const triggerFinish = useCallback(
    (isForced: boolean, reason?: string, finalViolations?: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
      } catch {
        // ignore fullscreen exit restrictions
      }
      onFinishExam({
        isForced,
        reason,
        violations: finalViolations ?? violationsRef.current,
      });
    },
    [onFinishExam]
  );

  const triggerCheatDetection = useCallback(
    (reason: string) => {
      if (finishedRef.current) return;
      const now = Date.now();
      if (now - lastViolationTimeRef.current < 1500) return;
      lastViolationTimeRef.current = now;

      const nextCount = violationsRef.current + 1;
      violationsRef.current = nextCount;
      setViolations(nextCount);
      playViolationAlarm();
      onLogViolation(exam.title, nextCount, reason);

      if (nextCount >= MAX_VIOLATIONS) {
        triggerFinish(
          true,
          `Anda telah melakukan pelanggaran sebanyak ${MAX_VIOLATIONS} kali (${reason}).`,
          nextCount
        );
        return;
      }

      setShowCheatWarning(true);
    },
    [exam.title, onLogViolation, triggerFinish]
  );

  // Try entering fullscreen when exam room mounts
  useEffect(() => {
    try {
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {
      // ignore fullscreen restrictions
    }
  }, []);

  // Countdown timer
  useEffect(() => {
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          triggerFinish(true, 'Waktu ujian telah habis.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [triggerFinish]);

  // Anti-cheat listeners (visibilitychange & blur)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        triggerCheatDetection('Membuka aplikasi lain atau berpindah tab browser.');
      }
    };

    const handleWindowBlur = () => {
      if (document.activeElement !== iframeRef.current) {
        triggerCheatDetection('Keluar dari fokus layar ujian.');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [triggerCheatDetection]);

  const handleAcknowledgeWarning = () => {
    setShowCheatWarning(false);
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-40 bg-slate-100 flex flex-col exam-no-select">
      {/* Exam Focus Top Bar */}
      <header className="bg-slate-900 text-white px-4 sm:px-6 py-3 flex items-center justify-between gap-3 shrink-0 border-b border-slate-800">
        <div className="min-w-0">
          <h1 className="text-xs sm:text-sm font-bold truncate">{exam.title}</h1>
          <p className="text-[11px] sm:text-xs text-slate-300 truncate">
            {student.name} <span aria-hidden="true">·</span> {student.kelas}
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div
            aria-label={`Pelanggaran ${violations} dari ${MAX_VIOLATIONS}`}
            className="px-2.5 py-1.5 bg-rose-950 border border-rose-500 text-rose-200 rounded-lg text-xs font-mono font-bold tabular-nums flex items-center gap-1.5"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
            <span>
              {violations}/{MAX_VIOLATIONS}
            </span>
          </div>

          <div
            aria-label="Sisa waktu ujian"
            className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg font-mono font-bold tabular-nums text-xs sm:text-sm flex items-center gap-1.5"
          >
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{formatTimerSeconds(remainingSeconds)}</span>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 w-full bg-white relative overflow-y-auto">
        {isInternalDemo ? (
          <div className="max-w-3xl mx-auto p-4 sm:p-6 lg:p-8 space-y-5">
            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-xs sm:text-sm text-blue-950 leading-relaxed">
              <strong>Mode Simulasi Soal Bawaan:</strong> Soal ini tampil karena paket ujian demo menggunakan mode internal. Jika Guru memasukkan tautan <strong>Google Form</strong>, formulir ujian akan tampil penuh di area ini.
            </div>

            <fieldset className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <legend className="text-xs font-bold text-slate-500 px-1">Soal No. 1</legend>
              <p className="font-semibold text-slate-900 text-sm sm:text-base">
                Perangkat jaringan yang berfungsi untuk menghubungkan dua atau lebih jaringan yang berbeda segmen IP adalah...
              </p>
              <div className="space-y-2 pt-1 text-sm">
                {[
                  { val: 'A', label: 'A. Switch Unmanaged' },
                  { val: 'B', label: 'B. Router' },
                  { val: 'C', label: 'C. Access Point' },
                ].map((opt) => (
                  <label
                    key={opt.val}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors min-h-[44px] ${
                      demoAnswers.q1 === opt.val
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-950 font-medium'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="q1"
                      value={opt.val}
                      checked={demoAnswers.q1 === opt.val}
                      onChange={() => setDemoAnswers((prev) => ({ ...prev, q1: opt.val }))}
                      className="w-4 h-4 accent-emerald-600"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <legend className="text-xs font-bold text-slate-500 px-1">Soal No. 2</legend>
              <p className="font-semibold text-slate-900 text-sm sm:text-base">
                Fitur pengawasan anti-curang mendeteksi perpindahan tab atau aplikasi. Pilih pernyataan komitmen kejujuran ujian Anda di bawah ini:
              </p>
              <div className="space-y-2 pt-1 text-sm">
                {[
                  { val: 'A', label: 'A. Siap, saya mengerti aturan ujian' },
                  { val: 'B', label: 'B. Saya akan menjaga kejujuran saat ujian' },
                ].map((opt) => (
                  <label
                    key={opt.val}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors min-h-[44px] ${
                      demoAnswers.q2 === opt.val
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-950 font-medium'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="q2"
                      value={opt.val}
                      checked={demoAnswers.q2 === opt.val}
                      onChange={() => setDemoAnswers((prev) => ({ ...prev, q2: opt.val }))}
                      className="w-4 h-4 accent-emerald-600"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        ) : (
          <iframe
            ref={iframeRef}
            title={`Formulir Ujian ${exam.title}`}
            src={embedUrl}
            className="w-full h-full border-0"
            allowFullScreen
          />
        )}
      </div>

      {/* Footer Submit Bar */}
      <footer className="bg-white border-t border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-4 shrink-0">
        <p className="text-xs text-slate-500 hidden sm:block">
          Pastikan Anda sudah menekan tombol <strong>Kirim / Submit</strong> di dalam form sebelum menyelesaikan sesi.
        </p>
        <button
          type="button"
          onClick={() => onRequestConfirmFinish(() => triggerFinish(false))}
          className="w-full sm:w-auto ml-auto min-h-[44px] px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          <span>Selesai Mengerjakan Soal</span>
        </button>
      </footer>

      {/* Fullscreen Red Anti-Cheat Warning Overlay */}
      {showCheatWarning && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="cheat-warning-heading"
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center warning-overlay text-white p-6 text-center"
        >
          <div className="max-w-md w-full bg-red-950/90 border-2 border-red-400 rounded-3xl p-6 sm:p-8 shadow-2xl">
            <div className="w-16 h-16 rounded-full bg-red-600 border-4 border-white mx-auto flex items-center justify-center mb-4">
              <AlertTriangle className="w-8 h-8 text-white" aria-hidden="true" />
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold tracking-wider uppercase text-yellow-300">
              Peringatan!
            </p>
            <h2 id="cheat-warning-heading" className="text-lg sm:text-xl font-bold mt-1 mb-3">
              Pelanggaran Terdeteksi
            </h2>
            <p className="text-sm text-red-100 mb-5 leading-relaxed">
              Anda terdeteksi <strong>membuka aplikasi lain, berpindah tab, atau keluar dari layar ujian</strong>. Aktivitas ini telah dicatat dan dikirim ke Pengawas / Admin SMK Medina Bandung.
            </p>
            <div className="bg-red-900/90 border border-red-500 rounded-2xl p-4 mb-6">
              <p className="text-xs uppercase tracking-wider text-red-200">Status Pelanggaran Anda</p>
              <p className="text-2xl font-extrabold text-white mt-1 tabular-nums">
                Pelanggaran ke-{violations} dari {MAX_VIOLATIONS}
              </p>
              <p className="text-xs text-yellow-200 mt-1">
                Jika mencapai {MAX_VIOLATIONS} kali, ujian akan otomatis dikunci &amp; dikumpulkan.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAcknowledgeWarning}
              className="w-full min-h-[48px] py-3 px-6 bg-white text-red-800 hover:bg-yellow-300 hover:text-red-950 font-extrabold rounded-xl shadow-lg transition-colors text-sm sm:text-base cursor-pointer"
            >
              Saya Mengerti &amp; Kembali Ujian
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
