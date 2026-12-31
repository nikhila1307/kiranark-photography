import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { AlertCircle, LoaderCircle, Trash2 } from 'lucide-react'

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) {
  const isAlert = tone === 'alert'

  useEffect(() => {
    if (!open) return

    function handleKey(event) {
      if (event.key === 'Escape' && !loading) {
        onCancel?.()
      }
    }

    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open, loading, onCancel])

  if (!open) return null

  const Icon = tone === 'danger' ? Trash2 : AlertCircle
  const iconClass =
    tone === 'danger'
      ? 'bg-red-50 text-red-600'
      : 'bg-[#EFE8DC] text-[#A58B69]'
  const confirmClass =
    tone === 'danger'
      ? 'bg-red-600 text-white hover:bg-red-700'
      : 'bg-[#171A18] text-[#F3F0E8] hover:bg-[#343B35]'

  return createPortal(
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center bg-[#171A18]/60 p-4 backdrop-blur-sm"
      onClick={() => {
        if (!loading) onCancel?.()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="w-full max-w-md bg-[#F3F0E8] p-6 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-full ${iconClass}`}
        >
          <Icon size={21} />
        </div>

        <h2
          id="confirm-dialog-title"
          className="mt-5 font-serif text-2xl text-[#171A18]"
        >
          {title}
        </h2>

        {message && (
          <p className="mt-2 text-sm leading-6 text-[#77766F]">{message}</p>
        )}

        <div className="mt-7 flex justify-end gap-3">
          {!isAlert && (
            <button
              type="button"
              onClick={onCancel}
              disabled={loading}
              className="border border-[#D4CEC3] px-4 py-2.5 text-sm text-[#171A18] hover:bg-white disabled:opacity-50"
            >
              {cancelLabel}
            </button>
          )}

          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm disabled:opacity-60 ${confirmClass}`}
          >
            {loading && <LoaderCircle size={15} className="animate-spin" />}
            {isAlert ? confirmLabel || 'OK' : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
