import { AlertTriangle } from 'lucide-react';

export default function ConfirmDialog({ isOpen, onClose, onConfirm, title, message }) {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ width: 420 }}>
        <div className="modal-body">
          <div className="confirm-dialog">
            <div className="icon-wrap">
              <AlertTriangle size={28} />
            </div>
            <h3>{title || 'Konfirmasi Hapus'}</h3>
            <p>{message || 'Apakah Anda yakin? Tindakan ini tidak dapat dibatalkan.'}</p>
            <div className="actions">
              <button className="btn-secondary" onClick={onClose}>Batal</button>
              <button className="btn-primary" onClick={onConfirm} style={{ background: 'var(--red)' }}>
                Hapus
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
