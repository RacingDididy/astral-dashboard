import { useState, useEffect, useMemo } from 'react';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import { Plus, Search, Edit2, Trash2, Image, ChevronUp, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

const ITEMS_PER_PAGE = 10;

const defaultForm = {
  title: '', subtitle: '', tag: '', imageUrl: '', targetId: '', order: '',
};

export default function Banners() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState('order');
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(defaultForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const addToast = useToast();

  const fetchData = async () => {
    try {
      const snap = await getDocs(collection(db, 'banners'));
      setItems(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const filtered = useMemo(() => {
    let list = [...items];
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(i => i.title?.toLowerCase().includes(q) || i.tag?.toLowerCase().includes(q) || i.subtitle?.toLowerCase().includes(q));
    }
    list.sort((a, b) => {
      let va = a[sortKey], vb = b[sortKey];
      if (typeof va === 'string') va = va.toLowerCase();
      if (typeof vb === 'string') vb = vb.toLowerCase();
      if (va < vb) return sortDir === 'asc' ? -1 : 1;
      if (va > vb) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return list;
  }, [items, search, sortKey, sortDir]);

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginated = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  const handleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('asc'); }
  };

  const SortIcon = ({ col }) => (
    <span className="sort-icon">
      {sortKey === col ? (sortDir === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />) : ''}
    </span>
  );

  const openCreate = () => { setEditId(null); setForm(defaultForm); setModalOpen(true); };
  const openEdit = (item) => {
    setEditId(item.id);
    setForm({
      title: item.title || '', subtitle: item.subtitle || '', tag: item.tag || '',
      imageUrl: item.imageUrl || '', targetId: item.targetId || '', order: item.order ?? '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.title.trim()) { addToast('Title harus diisi', 'error'); return; }
    setSaving(true);
    try {
      const data = {
        title: form.title.trim(), subtitle: form.subtitle.trim(), tag: form.tag.trim(),
        imageUrl: form.imageUrl.trim(), targetId: form.targetId.trim(),
        order: Number(form.order) || 0,
      };
      if (editId) {
        await updateDoc(doc(db, 'banners', editId), data);
        addToast('Banner berhasil diperbarui');
      } else {
        await addDoc(collection(db, 'banners'), data);
        addToast('Banner berhasil ditambahkan');
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      console.error(err);
      addToast('Gagal menyimpan banner', 'error');
    }
    setSaving(false);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteDoc(doc(db, 'banners', deleteTarget));
      addToast('Banner berhasil dihapus');
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      console.error(err);
      addToast('Gagal menghapus banner', 'error');
    }
  };

  const updateField = (key, val) => setForm(f => ({ ...f, [key]: val }));

  if (loading) {
    return <div className="empty-state"><div className="spinner" style={{ margin: '0 auto' }}></div><p style={{ marginTop: 12 }}>Memuat banners...</p></div>;
  }

  return (
    <>
      <div className="table-container">
        <div className="table-header">
          <span className="table-title">Banners ({filtered.length})</span>
          <div className="table-actions">
            <div className="search-box">
              <Search className="icon" />
              <input placeholder="Cari banner..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <button className="btn-primary" onClick={openCreate}><Plus size={16} /> Tambah Banner</button>
          </div>
        </div>

        {paginated.length === 0 ? (
          <div className="empty-state">
            <div className="icon-wrap"><Image size={28} /></div>
            <h3>{search ? 'Tidak ditemukan' : 'Belum ada banner'}</h3>
            <p>{search ? 'Coba kata kunci lain' : 'Klik "Tambah Banner" untuk memulai'}</p>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th style={{ width: 60 }}></th>
                <th className={sortKey === 'title' ? 'sorted' : ''} onClick={() => handleSort('title')}>Title <SortIcon col="title" /></th>
                <th className={sortKey === 'tag' ? 'sorted' : ''} onClick={() => handleSort('tag')}>Tag <SortIcon col="tag" /></th>
                <th>Subtitle</th>
                <th className={sortKey === 'order' ? 'sorted' : ''} onClick={() => handleSort('order')}>Order <SortIcon col="order" /></th>
                <th style={{ width: 80 }}></th>
              </tr>
            </thead>
            <tbody>
              {paginated.map(item => (
                <tr key={item.id}>
                  <td>
                    {item.imageUrl ? <img src={item.imageUrl} alt="" className="img-thumb" /> :
                      <div className="img-thumb" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Image size={16} style={{ color: 'var(--text-muted)' }} /></div>}
                  </td>
                  <td className="name-cell">{item.title}</td>
                  <td><span className="badge badge-cyan">{item.tag || '-'}</span></td>
                  <td style={{ color: 'var(--text-secondary)', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.subtitle || '-'}</td>
                  <td>{item.order ?? 0}</td>
                  <td>
                    <div className="cell-actions">
                      <button className="btn-icon" onClick={() => openEdit(item)} title="Edit"><Edit2 size={14} /></button>
                      <button className="btn-icon" onClick={() => setDeleteTarget(item.id)} title="Hapus" style={{ color: 'var(--red)' }}><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {totalPages > 1 && (
          <div className="table-footer">
            <span>Halaman {page} dari {totalPages}</span>
            <div className="pagination">
              <button onClick={() => setPage(p => p - 1)} disabled={page === 1}><ChevronLeft size={14} /></button>
              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                const pg = i + 1;
                return <button key={pg} className={page === pg ? 'active' : ''} onClick={() => setPage(pg)}>{pg}</button>;
              })}
              <button onClick={() => setPage(p => p + 1)} disabled={page === totalPages}><ChevronRight size={14} /></button>
            </div>
          </div>
        )}
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editId ? 'Edit Banner' : 'Tambah Banner Baru'}
        footer={<>
          <button className="btn-secondary" onClick={() => setModalOpen(false)}>Batal</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
        </>}
      >
        <div className="form-grid">
          <div className="form-group full"><label>Title *</label><input value={form.title} onChange={e => updateField('title', e.target.value)} placeholder="Honkai: Star Rail Plush Collection" /></div>
          <div className="form-group full"><label>Subtitle</label><input value={form.subtitle} onChange={e => updateField('subtitle', e.target.value)} placeholder="Limited Edition — Stok Terbatas" /></div>
          <div className="form-group"><label>Tag</label><input value={form.tag} onChange={e => updateField('tag', e.target.value)} placeholder="Featured Drop" /></div>
          <div className="form-group"><label>Order</label><input type="number" value={form.order} onChange={e => updateField('order', e.target.value)} placeholder="0" /></div>
          <div className="form-group full"><label>Image URL</label><input value={form.imageUrl} onChange={e => updateField('imageUrl', e.target.value)} placeholder="https://..." />
            {form.imageUrl && <div className="img-preview-container"><img src={form.imageUrl} alt="Preview" className="img-preview" onError={e => e.target.style.display = 'none'} /></div>}
          </div>
          <div className="form-group full"><label>Target ID</label><input value={form.targetId} onChange={e => updateField('targetId', e.target.value)} placeholder="Product atau Collection ID" /></div>
        </div>
      </Modal>

      <ConfirmDialog isOpen={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={handleDelete}
        title="Hapus Banner?" message="Banner yang dihapus tidak dapat dikembalikan." />
    </>
  );
}
