import { LogOut, School } from 'lucide-react';
import type { UserAccount } from '../types/cbt';

interface AppHeaderProps {
  user: UserAccount;
  onLogout: () => void;
}

export function AppHeader({ user, onLogout }: AppHeaderProps) {
  const roleLabel =
    user.role === 'siswa'
      ? `Siswa · ${user.kelas}`
      : user.role === 'guru'
        ? 'Guru Pengajar'
        : 'IT Support & Administrator';

  const accentBg =
    user.role === 'siswa'
      ? 'bg-emerald-600'
      : user.role === 'guru'
        ? 'bg-blue-600'
        : 'bg-purple-700';

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl ${accentBg} text-white flex items-center justify-center shrink-0`}
            aria-hidden="true"
          >
            <School className="w-5 h-5" />
          </div>
          <span className="text-sm sm:text-base font-bold text-slate-900 truncate">
            CBT SMK Medina Bandung
          </span>
        </div>

        <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 font-medium whitespace-nowrap">
          <span className="text-slate-900 font-semibold">{user.name}</span>
          <span aria-hidden="true">·</span>
          <span>{roleLabel}</span>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="min-h-[40px] px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Keluar</span>
        </button>
      </div>
    </header>
  );
}
