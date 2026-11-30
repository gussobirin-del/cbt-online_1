import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRecapCsv,
  clampScore,
  extractGoogleSheetCsvUrl,
  formatGoogleFormEmbedUrl,
  formatTimerSeconds,
  generateRandomToken,
  isExamAvailableForStudent,
  normalizeImportedRows,
  resolveGsWebAppUrl,
} from './cbtLogic';
import type { ExamPackage } from '../types/cbt';

const baseExam: ExamPackage = {
  id: 'ex1',
  title: 'PAS Jaringan',
  subject: 'AIJ',
  targetClass: 'XII TKJ 1',
  duration: 60,
  token: 'TKJ2026',
  releaseDate: '2026-11-29T10:00',
  formUrl: 'https://docs.google.com/forms/d/e/test/viewform',
  status: 'scheduled',
  createdBy: 'Guru Demo',
};

test('isExamAvailableForStudent respects released, upcoming, and scheduled timestamps', () => {
  assert.equal(isExamAvailableForStudent({ ...baseExam, status: 'released' }), true);
  assert.equal(isExamAvailableForStudent({ ...baseExam, status: 'upcoming' }), false);

  const pastNow = new Date('2026-11-29T09:00').getTime();
  const futureNow = new Date('2026-11-29T11:00').getTime();
  assert.equal(isExamAvailableForStudent(baseExam, pastNow), false);
  assert.equal(isExamAvailableForStudent(baseExam, futureNow), true);
});

test('formatGoogleFormEmbedUrl appends embedded=true for Google Forms and preserves DEMO_INTERNAL', () => {
  assert.equal(formatGoogleFormEmbedUrl('DEMO_INTERNAL'), 'DEMO_INTERNAL');
  assert.equal(formatGoogleFormEmbedUrl(''), 'DEMO_INTERNAL');
  assert.equal(
    formatGoogleFormEmbedUrl('https://docs.google.com/forms/d/e/abc/viewform'),
    'https://docs.google.com/forms/d/e/abc/viewform?embedded=true'
  );
  assert.equal(
    formatGoogleFormEmbedUrl('https://docs.google.com/forms/d/e/abc/viewform?usp=sf_link'),
    'https://docs.google.com/forms/d/e/abc/viewform?usp=sf_link&embedded=true'
  );
  assert.equal(
    formatGoogleFormEmbedUrl('https://docs.google.com/forms/d/e/abc/viewform?embedded=true'),
    'https://docs.google.com/forms/d/e/abc/viewform?embedded=true'
  );
});

test('generateRandomToken generates uppercase alphanumeric tokens of expected length', () => {
  const token = generateRandomToken(6);
  assert.equal(token.length, 6);
  assert.match(token, /^[A-Z0-9]{6}$/);
});

test('formatTimerSeconds formats countdown minutes and seconds accurately', () => {
  assert.equal(formatTimerSeconds(3600), '60:00');
  assert.equal(formatTimerSeconds(65), '01:05');
  assert.equal(formatTimerSeconds(-5), '00:00');
});

test('clampScore clamps between 0 and 100 and handles empty input', () => {
  assert.equal(clampScore(''), null);
  assert.equal(clampScore('88'), 88);
  assert.equal(clampScore('150'), 100);
  assert.equal(clampScore('-10'), 0);
  assert.equal(clampScore('abc'), null);
});

test('normalizeImportedRows parses flexible Indonesian and English headers', () => {
  const rows = [
    { 'Peran Akun': 'Siswa', 'Nama Lengkap': 'Andi', Username: '2026101', Password: '123', Kelas: 'XII TKJ 1' },
    { role: 'Guru', name: 'Pak Budi', nip: 'guru2', sandi: 'guru123', kelas: 'XII TKJ 1' },
    { 'peran akun': 'Admin', 'nama lengkap': 'IT', username: 'admin2', password: 'abc' },
    { 'nama lengkap': 'Invalid Row Missing Pass', username: 'x' },
  ];
  const parsed = normalizeImportedRows(rows);
  assert.equal(parsed.length, 3);
  assert.deepEqual(parsed[0], { role: 'siswa', name: 'Andi', username: '2026101', password: '123', kelas: 'XII TKJ 1' });
  assert.deepEqual(parsed[1], { role: 'guru', name: 'Pak Budi', username: 'guru2', password: 'guru123', kelas: '-' });
  assert.deepEqual(parsed[2], { role: 'admin', name: 'IT', username: 'admin2', password: 'abc', kelas: '-' });
});

test('extractGoogleSheetCsvUrl extracts sheet ID and optional gid', () => {
  assert.equal(
    extractGoogleSheetCsvUrl('https://docs.google.com/spreadsheets/d/1AbCDef_123/edit#gid=456'),
    'https://docs.google.com/spreadsheets/d/1AbCDef_123/export?format=csv&gid=456'
  );
  assert.equal(extractGoogleSheetCsvUrl('https://example.com/not-a-sheet'), null);
});

test('buildRecapCsv escapes fields and formats score fallback', () => {
  const csv = buildRecapCsv([
    {
      id: 's1',
      examId: 'ex1',
      examTitle: 'PAS "Jaringan"',
      studentId: 'u4',
      studentName: 'Dimas Pratama',
      studentUsername: '2026002',
      studentClass: 'XII TKJ 1',
      submittedAt: '25 Nov 2026, 08:42 WIB',
      violations: 1,
      locked: true,
      score: null,
    },
  ]);
  assert.match(csv, /^Nama Siswa,NIS\/Username,Kelas/);
  assert.match(csv, /"PAS ""Jaringan"""/);
  assert.match(csv, /Belum Dinilai$/);
});

test('resolveGsWebAppUrl prioritizes query param then hash then stored', () => {
  assert.equal(
    resolveGsWebAppUrl('?db=https://script.google.com/exec', '', 'https://old', ''),
    'https://script.google.com/exec'
  );
  assert.equal(
    resolveGsWebAppUrl('', '#db=https://script.google.com/hash', null, ''),
    'https://script.google.com/hash'
  );
  assert.equal(resolveGsWebAppUrl('', '', 'https://stored', ''), 'https://stored');
});
