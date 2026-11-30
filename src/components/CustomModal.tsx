import { AlertTriangle, CheckCircle2, Info, Lock, XCircle } from 'lucide-react';
import type { ModalState } from '../types/cbt';

interface CustomModalProps {
  modal: ModalState;
  onClose: () => void;
}

export function CustomModal({ modal, onClose }: CustomModalProps) {
  if (!modal.isOpen) return null;

  const toneConfig = {
    info: {
      bg: 'bg-blue-50 text-blue-700 border-blue-200',
      Icon: Info,
    },
    success: {
      bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      Icon: CheckCircle2,
    },
    error: {
      bg: 'bg-rose-50 text-rose-700 border-rose-200',
      Icon: XCircle,
    },
    confirm: {
      bg: 'bg-amber-50 text-amber-700 border-amber-200',
      Icon: modal.title.toLowerCase().includes('kunci') ? Lock : AlertTriangle,
    },
  }[modal.tone];

  const { Icon } = toneConfig;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-6 text-center">
        <div
          className={`w-14 h-14 rounded-2xl border mx-auto flex items-center justify-center mb-4 ${toneConfig.bg}`}
        >
          <Icon className="w-7 h-7" aria-hidden="true" />
        </div>
        <h3 id="custom-modal-title" className="text-lg font-bold text-slate-900 mb-2">
          {modal.title}
        </h3>
        <p className="text-sm text-slate-600 mb-6 leading-relaxed whitespace-pre-line">
          {modal.message}
        </p>

        {modal.tone === 'confirm' && modal.onConfirm ? (
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-xl text-sm transition-colors cursor-pointer"
            >
              {modal.cancelLabel || 'Batal'}
            </button>
            <button
              type="button"
              onClick={() => {
                const fn = modal.onConfirm;
                onClose();
                fn?.();
              }}
              className="flex-1 min-h-[44px] py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-sm transition-colors cursor-pointer"
            >
              {modal.confirmLabel || 'Ya, Lanjutkan'}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl text-sm transition-colors cursor-pointer"
          >
            Mengerti
          </button>
        )}
      </div>
    </div>
  );
}
