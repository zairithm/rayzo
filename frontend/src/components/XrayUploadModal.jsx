import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ImageUp, X } from 'lucide-react'
import { Spinner } from './ui'

export default function XrayUploadModal({ open, onClose, onUpload, patient, loading = false }) {
  const fileInputRef = useRef(null)
  const [fileError, setFileError] = useState('')
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)

  useEffect(() => {
    if (!open) {
      setFile(null)
      setFileError('')
      setPreview(null)
    }
  }, [open])

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview])

  const choose = (f) => {
    setFileError('')
    if (!f) return
    if (!['image/jpeg', 'image/png'].includes(f.type)) {
      setFileError('Please select a JPEG or PNG image.')
      setFile(null)
      setPreview(null)
      return
    }
    setFile(f)
    setPreview(URL.createObjectURL(f))
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!file) {
      setFileError('Please select an X-ray image to upload.')
      return
    }
    onUpload?.(file)
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={loading ? undefined : onClose}
        >
          <motion.div
            className="nb-card w-full max-w-md overflow-hidden"
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 16, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Upload X-ray"
          >
            <div className="flex items-center justify-between px-5 py-3 bg-main border-b-2 border-ink">
              <div>
                <h2 className="text-lg">Upload X-ray</h2>
                {patient && <p className="text-xs font-bold">For {patient.fullName || patient.name}</p>}
              </div>
              <button type="button" className="nb-btn nb-btn-white nb-btn-sm !px-1.5" onClick={onClose} disabled={loading} aria-label="Close">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); choose(e.dataTransfer.files?.[0]) }}
                className="w-full flex items-center gap-4 rounded-base border-2 border-dashed border-ink bg-paper p-4 text-left hover:bg-main-soft/40"
              >
                <span className="w-20 h-20 shrink-0 bg-ink rounded-base border-2 border-ink overflow-hidden flex items-center justify-center">
                  {preview ? <img src={preview} alt="Selected X-ray" className="w-full h-full object-cover grayscale" /> : <ImageUp className="w-7 h-7 text-white/70" />}
                </span>
                <span className="min-w-0">
                  <span className="block font-black truncate">{file ? file.name : 'Choose or drop a chest X-ray'}</span>
                  <span className="block text-xs text-black/60 mt-1">JPEG or PNG</span>
                </span>
              </button>
              <input ref={fileInputRef} type="file" accept="image/jpeg,image/png" className="hidden" onChange={(e) => choose(e.target.files?.[0])} />
              {fileError && <p className="text-xs font-bold text-cross">{fileError}</p>}

              <div className="flex justify-end gap-3">
                <button type="button" className="nb-btn nb-btn-white" onClick={onClose} disabled={loading}>Cancel</button>
                <button type="submit" disabled={loading} className="nb-btn nb-btn-red">
                  {loading ? <><Spinner /> Analysing...</> : 'Analyse X-ray'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
