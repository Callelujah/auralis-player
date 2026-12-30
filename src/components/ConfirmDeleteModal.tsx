import React, { useEffect } from 'react';
import { ShieldAlert, Trash2, X } from 'lucide-react';
import { registerBackHandler } from '../services/nativeMedia';

export interface DeleteTarget {
  type: 'audio' | 'video';
  id: string;
  title: string;
  fileName: string;
  isNative: boolean;
}

interface ConfirmDeleteModalProps {
  target: DeleteTarget | null;
  busy?: boolean;
  isAr: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  target,
  busy = false,
  isAr,
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    if (!target) return;
    return registerBackHandler(() => {
      if (!busy) onCancel();
      return true;
    });
  }, [target, busy, onCancel]);

  if (!target) return null;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm animate-fade-in p-3"
      onClick={() => !busy && onCancel()}
    >
      <div
        className="w-full max-w-sm glass rounded-3xl p-4 space-y-3.5 animate-sheet-up shadow-[var(--shadow-float)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
              <Trash2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[var(--text)]">
                {isAr ? 'حذف الملف نهائياً؟' : 'Delete File Permanently?'}
              </h2>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                {target.title}
              </p>
            </div>
          </div>
          <button
            onClick={onCancel}
            disabled={busy}
            className="w-7 h-7 rounded-full flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--text)] cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-start gap-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
          <ShieldAlert className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
          <span>
            {target.isNative
              ? isAr
                ? 'سيتم طلب إذن نظام أندرويد (MediaStore) لحذف هذا الملف نهائياً من ذاكرة جهازك.'
                : 'Android will ask for system permission (MediaStore) to permanently delete this file from your device storage.'
              : isAr
                ? 'سيتم إزالة هذا العنصر من مكتبة أورا المحفوظة في المتصفح.'
                : 'This item will be removed from your saved Aura browser library.'}
          </span>
        </div>

        <div className="flex gap-2">
          <button
            onClick={onCancel}
            disabled={busy}
            className="flex-1 h-9 rounded-xl bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            {isAr ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            onClick={onConfirm}
            disabled={busy}
            className="flex-1 h-9 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-500 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {busy ? (isAr ? 'جارٍ الحذف…' : 'Deleting…') : isAr ? 'حذف' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
};
