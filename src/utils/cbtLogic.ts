import type { ExamPackage, ExamSubmission, ImportedAccountDraft, UserRole } from '../types/cbt';

export function getOffsetDatetimeLocal(minutesOffset = 0, baseMs = Date.now()): string {
  const target = new Date(baseMs + minutesOffset * 60000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}T${pad(target.getHours())}:${pad(target.getMinutes())}`;
}

export function toLocalDatetimeInputValue(dateString?: string): string {
  if (!dateString) return getOffsetDatetimeLocal(0);
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(dateString)) {
    return dateString.slice(0, 16);
  }
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return getOffsetDatetimeLocal(0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatDisplayDateTime(isoString?: string): string {
  if (!isoString) return 'Belum dijadwalkan';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  const datePart = d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart} · ${timePart} WIB`;
}

export function isExamAvailableForStudent(exam: ExamPackage, nowMs = Date.now()): boolean {
  if (exam.status === 'released') return true;
  if (exam.status === 'upcoming') return false;
  if (!exam.releaseDate) return true;
  const releaseMs = new Date(exam.releaseDate).getTime();
  if (Number.isNaN(releaseMs)) return false;
  return releaseMs <= nowMs;
}

export function formatGoogleFormEmbedUrl(url?: string): string {
  if (!url || url.trim() === '' || url.trim() === 'DEMO_INTERNAL') {
    return 'DEMO_INTERNAL';
  }
  let cleanUrl = url.trim();
  if (cleanUrl.includes('docs.google.com/forms') && !cleanUrl.includes('embedded=true')) {
    cleanUrl += (cleanUrl.includes('?') ? '&' : '?') + 'embedded=true';
  }
  return cleanUrl;
}

export function generateRandomToken(length = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let token = '';
  for (let i = 0; i < length; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
}

export function formatTimerSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function clampScore(rawVal: string): number | null {
  if (rawVal.trim() === '') return null;
  const parsed = Number(rawVal);
  if (Number.isNaN(parsed)) return null;
  return Math.max(0, Math.min(100, Math.round(parsed)));
}

export function normalizeImportedRows(rawRows: Array<Record<string, unknown>>): ImportedAccountDraft[] {
  const normalized: ImportedAccountDraft[] = [];

  for (const row of rawRows) {
    const cleanMap: Record<string, string> = {};
    for (const key of Object.keys(row)) {
      cleanMap[String(key).trim().toLowerCase()] = String(row[key] ?? '').trim();
    }

    const rawRole = (cleanMap['peran akun'] || cleanMap['peran'] || cleanMap['role'] || '').toLowerCase();
    const name = cleanMap['nama lengkap'] || cleanMap['nama'] || cleanMap['name'] || '';
    const username = cleanMap['username'] || cleanMap['nis'] || cleanMap['nip'] || '';
    const password = cleanMap['password'] || cleanMap['kata sandi'] || cleanMap['sandi'] || '';
    const rawClass = cleanMap['kelas'] || cleanMap['class'] || '';

    if (!name || !username || !password) continue;

    let role: UserRole = 'siswa';
    if (rawRole.includes('guru') || rawRole.includes('teacher')) role = 'guru';
    else if (rawRole.includes('admin')) role = 'admin';
    else role = 'siswa';

    const kelas = role === 'siswa' ? (rawClass && rawClass !== '-' ? rawClass : 'Umum') : '-';

    normalized.push({ role, name, username, password, kelas });
  }

  return normalized;
}

export function extractGoogleSheetCsvUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  const idMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!idMatch) return null;
  const sheetId = idMatch[1];
  const gidMatch = trimmed.match(/[#&?]gid=([0-9]+)/);
  const gidParam = gidMatch ? `&gid=${gidMatch[1]}` : '';
  return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv${gidParam}`;
}

export function buildRecapCsv(submissions: ExamSubmission[]): string {
  const headers = ['Nama Siswa', 'NIS/Username', 'Kelas', 'Paket Ujian', 'Waktu Selesai', 'Pelanggaran', 'Nilai'];
  const escapeCell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const rows = submissions.map((s) => [
    escapeCell(s.studentName),
    escapeCell(s.studentUsername),
    escapeCell(s.studentClass),
    escapeCell(s.examTitle),
    escapeCell(s.submittedAt),
    String(s.violations),
    s.score !== null && s.score !== undefined ? String(s.score) : 'Belum Dinilai',
  ]);
  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function resolveGsWebAppUrl(
  search: string,
  hash: string,
  storedUrl: string | null,
  defaultUrl: string
): string {
  try {
    const searchParams = new URLSearchParams(search);
    const paramDb = searchParams.get('db');
    if (paramDb && paramDb.startsWith('https://')) {
      return paramDb.trim();
    }
    if (hash && hash.includes('db=')) {
      const hashParams = new URLSearchParams(hash.replace(/^#/, ''));
      const hashDb = hashParams.get('db');
      if (hashDb && hashDb.startsWith('https://')) {
        return hashDb.trim();
      }
    }
  } catch {
    // ignore malformed URL params
  }
  return storedUrl || defaultUrl;
}
