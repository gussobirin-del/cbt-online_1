import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  GraduationCap,
  IdCard,
  Lock,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import type { UserRole } from '../types/cbt';

interface LoginViewProps {
  onLogin: (role: UserRole, username: string, password: string) => Promise<void>;
  isSyncing?: boolean;
}

export function LoginView({ onLogin, isSyncing = false }: LoginViewProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('siswa');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const roleMeta: Record<
    UserRole,
    { label: string; inputLabel: string; activeClass: string; buttonClass: string }
  > = {
    siswa: {
      label: 'Siswa',
      inputLabel: 'NIS / Username Siswa',
      activeClass: 'bg-emerald-600 text-white shadow-sm',
      buttonClass: 'bg-emerald-600 hover:bg-emerald-700',
    },
    guru: {
      label: 'Guru',
      inputLabel: 'NIP / Username Guru',
      activeClass: 'bg-blue-600 text-white shadow-sm',
      buttonClass: 'bg-blue-600 hover:bg-blue-700',
    },
    admin: {
      label: 'Admin',
      inputLabel: 'Username Administrator',
      activeClass: 'bg-purple-700 text-white shadow-sm',
      buttonClass: 'bg-purple-700 hover:bg-purple-800',
    },
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onLogin(selectedRole, username, password);
  };

  const fillDemo = (role: UserRole, demoUser: string, demoPass: string) => {
    setSelectedRole(role);
    setUsername(demoUser);
    setPassword(demoPass);
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-900 text-slate-900 p-4 sm:p-8 lg:p-12">
      <div className="flex-1 flex items-center justify-center">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 bg-white rounded-3xl overflow-hidden shadow-2xl border border-slate-200">
          {/* Left Panel: Institutional Context */}
          <div className="lg:col-span-5 bg-emerald-800 text-white p-5 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 lg:block">
                <div className="w-11 h-11 lg:w-12 lg:h-12 rounded-2xl bg-white text-emerald-800 flex items-center justify-center lg:mb-5 shadow-sm shrink-0">
                  <GraduationCap className="w-6 h-6 lg:w-7 lg:h-7" aria-hidden="true" />
                </div>
                <div>
                  <h1 className="text-lg sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-balance">
                    CBT Online SMK Medina Bandung
                  </h1>
                </div>
              </div>
              <p className="text-emerald-100 text-xs sm:text-sm mt-2.5 lg:mt-3 leading-relaxed">
                Sistem Ujian Berbasis Komputer untuk pelaksanaan evaluasi belajar siswa secara terstruktur, aman, dan mendukung perangkat ponsel maupun desktop.
              </p>
            </div>

            <div className="hidden lg:block mt-8 pt-6 border-t border-emerald-700/70 space-y-3 text-sm text-emerald-50">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Pengawasan anti-curang otomatis mendeteksi perpindahan tab dan aplikasi selama sesi ujian.</span>
              </div>
              <div className="flex items-start gap-3">
                <BookOpen className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Terintegrasi dengan jadwal rilis soal, verifikasi token pengawas, serta rekapitulasi nilai.</span>
              </div>
              <div className="flex items-start gap-3">
                <UserCog className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Mendukung impor akun Excel / Google Sheet dan sinkronisasi database sekolah.</span>
              </div>
            </div>
          </div>

          {/* Right Panel: Login Form */}
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
            <div className="max-w-md w-full mx-auto">
              <h2 className="text-lg font-bold text-slate-900">Masuk ke Portal Ujian</h2>
              <p className="text-xs text-slate-500 mt-1 mb-5">
                Pilih peran akses Anda lalu masukkan kredensial akun yang terdaftar.
              </p>

              {/* Role Switcher */}
              <div
                role="tablist"
                aria-label="Pilih Akses Masuk"
                className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1.5 rounded-2xl mb-6"
              >
                {(['siswa', 'guru', 'admin'] as UserRole[]).map((role) => {
                  const isActive = selectedRole === role;
                  return (
                    <button
                      key={role}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setSelectedRole(role)}
                      className={`min-h-[44px] py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? roleMeta[role].activeClass
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {roleMeta[role].label}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-username"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    {roleMeta[selectedRole].inputLabel}
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 pointer-events-none">
                      <IdCard className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <input
                      id="login-username"
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Masukkan username..."
                      className="w-full min-h-[44px] pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    Kata Sandi / Password
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 pointer-events-none">
                      <Lock className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password..."
                      className="w-full min-h-[44px] pl-10 pr-11 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSyncing}
                  className={`w-full min-h-[46px] py-3 px-5 text-white font-bold rounded-xl shadow-md transition-colors flex items-center justify-center gap-2 text-sm cursor-pointer disabled:opacity-60 ${roleMeta[selectedRole].buttonClass}`}
                >
                  <span>{isSyncing ? 'Menyinkronkan Data...' : 'Masuk Aplikasi'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>

              {/* Demo Credentials */}
              <div className="mt-6 pt-5 border-t border-slate-100">
                <p className="text-xs text-slate-500 text-center mb-2.5">
                  Akun demo untuk pengujian cepat:
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => fillDemo('siswa', 'siswa', 'siswa123')}
                    className="min-h-[36px] px-3 py-1.5 bg-emerald-50 text-emerald-800 rounded-lg border border-emerald-200 hover:bg-emerald-100 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Demo Siswa
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemo('guru', 'guru', 'guru123')}
                    className="min-h-[36px] px-3 py-1.5 bg-blue-50 text-blue-800 rounded-lg border border-blue-200 hover:bg-blue-100 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Demo Guru
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemo('admin', 'admin', 'admin123')}
                    className="min-h-[36px] px-3 py-1.5 bg-purple-50 text-purple-800 rounded-lg border border-purple-200 hover:bg-purple-100 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Demo Admin
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="text-slate-400 text-xs mt-6 text-center">
        &copy; 2026 IT Support &amp; Kurikulum SMK Medina Bandung
      </footer>
    </div>
  );
}
