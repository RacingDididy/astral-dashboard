import { useState, useEffect } from 'react';
import { collection, getDocs, doc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ShieldCheck, Plus, Trash2, UserCog, Mail, RefreshCw, Info } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';

export default function AdminManagement() {
  const { user } = useAuth();
  const addToast = useToast();
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchAdmins = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, 'admins'));
      const list = snap.docs.map(d => ({ email: d.id, ...d.data() }));
      list.sort((a, b) => {
        const ta = a.addedAt?.toDate?.() || new Date(0);
        const tb = b.addedAt?.toDate?.() || new Date(0);
        return ta - tb;
      });
      setAdmins(list);
    } catch (err) {
      console.error(err);
      addToast(`Gagal memuat admin: ${err.code || err.message}`, 'error');
    }
    setLoading(false);
  };

  useEffect(() => { fetchAdmins(); }, []);

  const handleAddAdmin = async (e) => {
    e.preventDefault();
    const email = newEmail.trim().toLowerCase();
    if (!email) { addToast('Email harus diisi', 'error'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      addToast('Format email tidak valid', 'error'); return;
    }
    if (admins.find(a => a.email === email)) {
      addToast('Email ini sudah terdaftar sebagai admin', 'error'); return;
    }

    setSaving(true);
    try {
      await setDoc(doc(db, 'admins', email), {
        email,
        name: newName.trim() || email,
        active: true,
        addedAt: serverTimestamp(),
        addedBy: user.email,
      });
      addToast(`✅ ${email} berhasil ditambahkan sebagai admin`);
      setNewEmail('');
      setNewName('');
      fetchAdmins();
    } catch (err) {
      console.error(err);
      addToast(`Gagal menambahkan admin: ${err.code || err.message}`, 'error');
    }
    setSaving(false);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget === user.email) {
      addToast('Anda tidak bisa menghapus akun Anda sendiri', 'error');
      setDeleteTarget(null);
      return;
    }
    try {
      await deleteDoc(doc(db, 'admins', deleteTarget));
      addToast(`🗑️ ${deleteTarget} dihapus dari daftar admin`);
      setDeleteTarget(null);
      fetchAdmins();
    } catch (err) {
      console.error(err);
      addToast(`Gagal menghapus: ${err.code || err.message}`, 'error');
    }
  };

  const formatDate = (ts) => {
    const d = ts?.toDate?.();
    if (!d) return '-';
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    }).format(d);
  };

  return (
    <>
      {/* INFO CARD */}
      <div className="admin-info-card">
        <div className="admin-info-icon"><Info size={20} /></div>
        <div>
          <div className="admin-info-title">Cara Kerja Admin Access</div>
          <div className="admin-info-desc">
            Tambahkan email Google ke daftar ini. Saat orang tersebut login dengan Google menggunakan email yang terdaftar,
            mereka akan langsung mendapat akses admin dashboard. Tidak perlu script tambahan.
          </div>
        </div>
      </div>

      {/* ADD ADMIN FORM */}
      <div className="table-container" style={{ marginBottom: 24 }}>
        <div className="table-header">
          <span className="table-title"><UserCog size={18} style={{ display: 'inline', marginRight: 8 }} />Tambah Admin Baru</span>
        </div>
        <form onSubmit={handleAddAdmin} className="admin-form">
          <div className="form-group">
            <label><Mail size={13} style={{ display: 'inline', marginRight: 4 }} />Email Google *</label>
            <input
              type="email"
              value={newEmail}
              onChange={e => setNewEmail(e.target.value)}
              placeholder="contoh@gmail.com"
              disabled={saving}
            />
          </div>
          <div className="form-group">
            <label>Nama (opsional)</label>
            <input
              value={newName}
              onChange={e => setNewName(e.target.value)}
              placeholder="Nama admin"
              disabled={saving}
            />
          </div>
          <div className="admin-form-action">
            <button type="submit" className="btn-primary" disabled={saving || !newEmail.trim()}>
              <Plus size={16} />
              {saving ? 'Menyimpan...' : 'Tambahkan Admin'}
            </button>
          </div>
        </form>
      </div>

      {/* ADMIN LIST */}
      <div className="table-container">
        <div className="table-header">
          <span className="table-title">
            <ShieldCheck size={18} style={{ display: 'inline', marginRight: 8 }} />
            Daftar Admin ({admins.length})
          </span>
          <button className="btn-secondary" onClick={fetchAdmins} style={{ fontSize: '0.8rem' }}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        {loading ? (
          <div className="empty-state"><div className="spinner" style={{ margin: '0 auto' }}></div></div>
        ) : admins.length === 0 ? (
          <div className="empty-state">
            <div className="icon-wrap"><ShieldCheck size={28} /></div>
            <h3>Belum ada admin terdaftar</h3>
            <p>Tambahkan email admin di atas</p>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Email</th>
                <th>Nama</th>
                <th>Status</th>
                <th>Ditambahkan Oleh</th>
                <th>Tanggal</th>
                <th style={{ width: 60 }}></th>
              </tr>
            </thead>
            <tbody>
              {admins.map(admin => (
                <tr key={admin.email}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div className="admin-avatar">
                        {(admin.name || admin.email)[0].toUpperCase()}
                      </div>
                      <span className="name-cell" style={{ fontSize: '0.85rem' }}>{admin.email}</span>
                      {admin.email === user?.email && (
                        <span className="badge badge-purple" style={{ fontSize: '0.65rem' }}>Anda</span>
                      )}
                    </div>
                  </td>
                  <td style={{ color: 'var(--text-secondary)' }}>{admin.name || '-'}</td>
                  <td>
                    <span className={`badge ${admin.active ? 'badge-green' : 'badge-red'}`}>
                      {admin.active ? '✓ Aktif' : '✗ Nonaktif'}
                    </span>
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{admin.addedBy || 'System'}</td>
                  <td style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{formatDate(admin.addedAt)}</td>
                  <td>
                    {admin.email !== user?.email && (
                      <button
                        className="btn-icon"
                        onClick={() => setDeleteTarget(admin.email)}
                        title="Hapus admin"
                        style={{ color: 'var(--red)' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Hapus Admin?"
        message={`Email "${deleteTarget}" akan dihapus dari daftar admin. Mereka tidak bisa login ke dashboard lagi.`}
      />
    </>
  );
}
