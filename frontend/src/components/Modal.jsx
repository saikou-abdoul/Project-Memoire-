import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import CloseRounded from '@mui/icons-material/CloseRounded';

// Modal générique — overlay plein écran centré, animé, fermable à l'Échap.
export default function Modal({ open, onClose, maxWidth = 480, children, zIndex = 1500, align = 'center' }) {
  useEffect(() => {
    if (!open || !onClose) return;
    const surEchap = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', surEchap);
    return () => window.removeEventListener('keydown', surEchap);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(16,37,29,0.55)',
            zIndex, display: 'flex',
            alignItems: align === 'start' ? 'flex-start' : 'center',
            justifyContent: 'center', overflowY: 'auto', padding: '1.5rem 1rem',
          }}
          onMouseDown={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}
        >
          <motion.div
            className="card"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            style={{ position: 'relative', width: '100%', maxWidth, margin: 'auto' }}
          >
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer"
                style={{
                  position: 'absolute', top: '0.7rem', right: '0.7rem',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  width: 30, height: 30, border: 0, borderRadius: '50%',
                  background: 'var(--accent)', color: 'var(--muted)', cursor: 'pointer',
                }}
              >
                <CloseRounded style={{ fontSize: 18 }} />
              </button>
            )}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
