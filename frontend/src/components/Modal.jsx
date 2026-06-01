// Modal générique — overlay plein écran centré
export default function Modal({ open, onClose, maxWidth = 480, children, zIndex = 1500, align = 'center' }) {
  if (!open) return null;
  return (
    <div
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)',
        zIndex, display: 'flex',
        alignItems: align === 'start' ? 'flex-start' : 'center',
        justifyContent: 'center', overflowY: 'auto', padding: '1.5rem 1rem',
      }}
      onMouseDown={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}
    >
      <div className="card" style={{ width: '100%', maxWidth, margin: 'auto' }}>
        {children}
      </div>
    </div>
  );
}
