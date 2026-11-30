import type { ExamPackage, ExamSubmission, UserAccount } from '../types/cbt';
import { getOffsetDatetimeLocal } from '../utils/cbtLogic';

export const STORAGE_KEYS = {
  USERS: 'cbt_medina_users_v2',
  EXAMS: 'cbt_medina_exams_v2',
  LOGS: 'cbt_medina_logs_v2',
  SUBMISSIONS: 'cbt_medina_submissions_v2',
  GS_WEBAPP_URL: 'cbt_medina_gs_webapp_url_v1',
} as const;

export const DEFAULT_GS_WEBAPP_URL = '';
export const MAX_VIOLATIONS = 3;

export const defaultUsers: UserAccount[] = [
  { id: 'u1', role: 'admin', name: 'IT Support Medina', username: 'admin', password: 'password123'.replace('password123', 'admin123'), kelas: '-' },
  { id: 'u2', role: 'guru', name: 'Budi Santoso, S.Kom', username: 'guru', password: 'password123'.replace('password123', 'guru123'), kelas: '-' },
  { id: 'u3', role: 'siswa', name: 'Rina Marlina', username: 'siswa', password: 'password123'.replace('password123', 'siswa123'), kelas: 'XII TKJ 1' },
  { id: 'u4', role: 'siswa', name: 'Dimas Pratama', username: '2026002', password: '123', kelas: 'XII TKJ 1' },
  { id: 'u5', role: 'siswa', name: 'Siti Nurhaliza', username: '2026003', password: '123', kelas: 'XII RPL 1' },
  { id: 'u6', role: 'siswa', name: 'Fajar Nugraha', username: '2026004', password: '123', kelas: 'XII RPL 1' },
];

export function createDefaultExams(): ExamPackage[] {
  return [
    {
      id: 'ex1',
      title: 'Simulasi Ujian CBT (Tes Anti-Curang)',
      subject: 'Dasar Kompetensi Kejuruan',
      targetClass: 'Semua Kelas',
      duration: 45,
      token: 'MEDINA',
      releaseDate: getOffsetDatetimeLocal(-60),
      formUrl: 'DEMO_INTERNAL',
      status: 'released',
      createdBy: 'Budi Santoso, S.Kom',
    },
    {
      id: 'ex2',
      title: 'Penilaian Akhir Semester (PAS) Jaringan',
      subject: 'Administrasi Infrastruktur Jaringan',
      targetClass: 'XII TKJ 1',
      duration: 60,
      token: 'TKJ2026',
      releaseDate: getOffsetDatetimeLocal(1440),
      formUrl: 'https://docs.google.com/forms/d/e/1FAIpQLSfD4_example_form/viewform?embedded=true',
      status: 'scheduled',
      createdBy: 'Budi Santoso, S.Kom',
    },
  ];
}

export const defaultSubmissions: ExamSubmission[] = [
  {
    id: 'sub_demo_1',
    examId: 'ex1',
    examTitle: 'Simulasi Ujian CBT (Tes Anti-Curang)',
    studentId: 'u4',
    studentName: 'Dimas Pratama',
    studentUsername: '2026002',
    studentClass: 'XII TKJ 1',
    submittedAt: '25 Nov 2026, 08:42 WIB',
    violations: 0,
    locked: true,
    score: 88,
  },
  {
    id: 'sub_demo_2',
    examId: 'ex1',
    examTitle: 'Simulasi Ujian CBT (Tes Anti-Curang)',
    studentId: 'u5',
    studentName: 'Siti Nurhaliza',
    studentUsername: '2026003',
    studentClass: 'XII RPL 1',
    submittedAt: '25 Nov 2026, 08:45 WIB',
    violations: 1,
    locked: true,
    score: null,
  },
];

export const APPS_SCRIPT_CODE = `/**
 * DATABASE CBT MOBILE - SMK MEDINA BANDUNG
 * Otomatis membuat 4 Sheet: Users, Exams, Submissions, ViolationLogs
 */
function doGet(e) {
  return handleRequest(e);
}

function doPost(e) {
  return handleRequest(e);
}

function handleRequest(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheetsExist(ss);

  var action = (e.parameter && e.parameter.action) ? e.parameter.action : 'getAll';
  var payload = null;

  if (e.postData && e.postData.contents) {
    try {
      var parsed = JSON.parse(e.postData.contents);
      if (parsed.action) action = parsed.action;
      payload = parsed.data;
    } catch (err) {}
  }

  if (action === 'syncAll' && payload) {
    if (payload.users) writeSheetData(ss.getSheetByName('Users'), ['id','role','name','username','password','kelas'], payload.users);
    if (payload.exams) writeSheetData(ss.getSheetByName('Exams'), ['id','title','subject','targetClass','duration','token','releaseDate','formUrl','status','createdBy'], payload.exams);
    if (payload.submissions) writeSheetData(ss.getSheetByName('Submissions'), ['id','examId','examTitle','studentId','studentName','studentUsername','studentClass','submittedAt','violations','locked','score'], payload.submissions);
    if (payload.violationLogs) writeSheetData(ss.getSheetByName('ViolationLogs'), ['id','studentName','studentClass','examTitle','violationNumber','reason','timestamp'], payload.violationLogs);
    return jsonResponse({ status: 'success', message: 'Seluruh database berhasil disinkronkan ke Google Sheets' });
  }

  var result = {
    status: 'success',
    users: readSheetData(ss.getSheetByName('Users')),
    exams: readSheetData(ss.getSheetByName('Exams')),
    submissions: readSheetData(ss.getSheetByName('Submissions')),
    violationLogs: readSheetData(ss.getSheetByName('ViolationLogs'))
  };
  return jsonResponse(result);
}

function ensureSheetsExist(ss) {
  var schemas = {
    'Users': ['id','role','name','username','password','kelas'],
    'Exams': ['id','title','subject','targetClass','duration','token','releaseDate','formUrl','status','createdBy'],
    'Submissions': ['id','examId','examTitle','studentId','studentName','studentUsername','studentClass','submittedAt','violations','locked','score'],
    'ViolationLogs': ['id','studentName','studentClass','examTitle','violationNumber','reason','timestamp']
  };
  Object.keys(schemas).forEach(function(sheetName) {
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      sheet.appendRow(schemas[sheetName]);
      sheet.getRange(1, 1, 1, schemas[sheetName].length).setFontWeight('bold').setBackground('#e2e8f0');
    } else if (sheet.getLastRow() === 0) {
      sheet.appendRow(schemas[sheetName]);
    }
  });
}

function writeSheetData(sheet, headers, rowsArray) {
  sheet.clearContents();
  sheet.appendRow(headers);
  sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#e2e8f0');
  if (!rowsArray || rowsArray.length === 0) return;
  var values = rowsArray.map(function(obj) {
    return headers.map(function(h) {
      var val = obj[h];
      return (val === null || val === undefined) ? '' : val;
    });
  });
  sheet.getRange(2, 1, values.length, headers.length).setValues(values);
}

function readSheetData(sheet) {
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];
  var headers = data[0];
  var list = [];
  for (var i = 1; i < data.length; i++) {
    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      var key = headers[j];
      var val = data[i][j];
      if (key === 'duration' || key === 'violations' || key === 'violationNumber') {
        val = Number(val) || 0;
      } else if (key === 'locked') {
        val = (val === true || String(val).toLowerCase() === 'true');
      } else if (key === 'score') {
        val = (val === '' || val === null) ? null : Number(val);
      } else {
        val = String(val);
      }
      obj[key] = val;
    }
    if (obj.id) list.push(obj);
  }
  return list;
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}`;
