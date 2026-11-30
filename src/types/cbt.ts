export type UserRole = 'siswa' | 'guru' | 'admin';

export type ExamReleaseMode = 'scheduled' | 'released' | 'upcoming';

export interface UserAccount {
  id: string;
  role: UserRole;
  name: string;
  username: string;
  password: string;
  kelas: string;
}

export interface ExamPackage {
  id: string;
  title: string;
  subject: string;
  targetClass: string;
  duration: number;
  token: string;
  releaseDate: string;
  formUrl: string;
  status: ExamReleaseMode;
  createdBy: string;
}

export interface ExamSubmission {
  id: string;
  examId: string;
  examTitle: string;
  studentId: string;
  studentName: string;
  studentUsername: string;
  studentClass: string;
  submittedAt: string;
  violations: number;
  locked: boolean;
  score: number | null;
}

export interface ViolationLog {
  id: string;
  studentName: string;
  studentClass: string;
  examTitle: string;
  violationNumber: number;
  reason: string;
  timestamp: string;
}

export type ModalTone = 'info' | 'success' | 'error' | 'confirm';

export interface ModalState {
  isOpen: boolean;
  title: string;
  message: string;
  tone: ModalTone;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void;
}

export type GsSyncStatus = 'idle' | 'syncing' | 'connected' | 'error';

export interface ImportedAccountDraft {
  role: UserRole;
  name: string;
  username: string;
  password: string;
  kelas: string;
}
