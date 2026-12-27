import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { useModalBehavior } from '../utils/useModalBehavior';

export default function ConfirmDialog({
  open,
  title = 'Konfirmasi Tindakan',
  message,
  warningText,
  confirmLabel = 'Ya, Lanjutkan',
  cancelLabel = 'Batal',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) {
  useModalBehavior(open, loading ? undefined : onCancel);

  if (!open) return null;

  const isDanger = variant === 'danger';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      className="modal-backdrop-enter fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
      onClick={() => {
        if (!loading) onCancel?.();
      }}
    >
      <div
        className="modal-panel-enter relative w-full max-w-md overflow-hidden rounded-3xl border border-white/60 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`h-1.5 w-full ${
            isDanger
              ? 'bg-gradient-to-r from-rose-500 via-pink-600 to-amber-500'
              : 'bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600'
          }`}
        />

        <button
          type="button"
          disabled={loading}
          onClick={onCancel}
          aria-label="Tutup dialog"
          className="absolute right-4 top-4 rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="p-6">
          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ring-1 ${
                isDanger
                  ? 'bg-rose-50 text-rose-600 ring-rose-200'
                  : 'bg-emerald-50 text-emerald-700 ring-emerald-200'
              }`}
            >
              {isDanger ? (
                <AlertTriangle className="h-5 w-5" />
              ) : (
                <CheckCircle2 className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0 flex-1 pr-4">
              <h3 className="text-base font-extrabold text-slate-900">{title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
                {message}
              </p>
            </div>
          </div>

          {warningText && (
            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950">
              <strong className="font-extrabold">Perhatian:</strong> {warningText}
            </div>
          )}

          <div className="mt-6 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={onCancel}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 sm:text-sm"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={onConfirm}
              className={`rounded-xl px-4 py-2 text-xs font-bold text-white shadow-sm transition disabled:opacity-60 sm:text-sm ${
                isDanger
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {loading ? 'Memproses...' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
