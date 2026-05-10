import { useState, useEffect, useMemo } from 'react';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import { Plus, Search, Edit2, Trash2, Layers, ChevronUp, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

const ITEMS_PER_PAGE = 10;
const SOURCE_OPTIONS = [
  { value: 'game', label: '🎮 Game' },
  { value: 'anime', label: '🎬 Anime' },
  { value: 'manga', label: '📚 Manga' },
  { value: 'movie', label: '🎥 Movie' },
  { value: 'original', label: '✨ Original' },
];

const defaultForm = {
  name: '', source: 'anime', bgColor: '#200050', logoUrl: '', order: '',
  productCount: '0', hasLimited: false, hasPreOrder: false, hasSale: false, isFeatured: false,
};

export default function IpCollections() {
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
      const snap = await getDocs(collection(db, 'ip_collection'));
      setItems(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const filtered = useMemo(() => {
    let list = [...items];
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(i => i.name?.toLowerCase().includes(q) || i.source?.toLowerCase().includes(q));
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
      name: item.name || '', source: item.source || 'anime', bgColor: item.bgColor || '#200050',
      logoUrl: item.logoUrl || '', order: item.order ?? '', productCount: item.productCount ?? 0,
      hasLimited: !!item.hasLimited, hasPreOrder: !!item.hasPreOrder,
      hasSale: !!item.hasSale, isFeatured: !!item.isFeatured,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) { addToast('Nama collection harus diisi', 'error'); return; }
    setSaving(true);
    try {
      const data = {
        name: form.name.trim(), source: form.source, bgColor: form.bgColor,
        logoUrl: form.logoUrl.trim(), order: Number(form.order) || 0,
        productCount: Number(form.productCount) || 0,
        hasLimited: form.hasLimited, hasPreOrder: form.hasPreOrder,
        hasSale: form.hasSale, isFeatured: form.isFeatured,
      };
      if (editId) {
        await updateDoc(doc(db, 'ip_collection', editId), data);
        addToast('Collection berhasil diperbarui');
      } else {
        await addDoc(collection(db, 'ip_collection'), data);
        addToast('Collection berhasil ditambahkan');
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      console.error('Save error:', err);
      addToast(`Gagal menyimpan: ${err.code || err.message || 'Unknown error'}`, 'error');
    }
    setSaving(false);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteDoc(doc(db, 'ip_collection', deleteTarget));
      addToast('Collection berhasil dihapus');
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      console.error(err);
      addToast('Gagal menghapus collection', 'error');
    }
  };

  const updateField = (key, val) => setForm(f => ({ ...f, [key]: val }));
  const toggleField = (key) => setForm(f => ({ ...f, [key]: !f[key] }));

  if (loading) {
    return <div className="empty-state"><div className="spinner" style={{ margin: '0 auto' }}></div><p style={{ marginTop: 12 }}>Memuat data...</p></div>;
  }

  return (
    <>
      <div className="table-container">
        <div className="table-header">
          <span className="table-title">IP Collections ({filtered.length})</span>
          <div className="table-actions">
            <div className="search-box">
              <Search className="icon" />
              <input placeholder="Cari collection..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <button className="btn-primary" onClick={openCreate}><Plus size={16} /> Tambah Collection</button>
          </div>
        </div>

        {paginated.length === 0 ? (
          <div className="empty-state">
            <div className="icon-wrap"><Layers size={28} /></div>
            <h3>{search ? 'Tidak ditemukan' : 'Belum ada collection'}</h3>
            <p>{search ? 'Coba kata kunci lain' : 'Klik "Tambah Collection" untuk memulai'}</p>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th style={{ width: 50 }}>Warna</th>
                <th className={sortKey === 'name' ? 'sorted' : ''} onClick={() => handleSort('name')}>Nama <SortIcon col="name" /></th>
                <th className={sortKey === 'source' ? 'sorted' : ''} onClick={() => handleSort('source')}>Source <SortIcon col="source" /></th>
                <th className={sortKey === 'order' ? 'sorted' : ''} onClick={() => handleSort('order')}>Order <SortIcon col="order" /></th>
                <th className={sortKey === 'productCount' ? 'sorted' : ''} onClick={() => handleSort('productCount')}>Produk <SortIcon col="productCount" /></th>
                <th>Tags</th>
                <th style={{ width: 80 }}></th>
              </tr>
            </thead>
            <tbody>
              {paginated.map(item => (
                <tr key={item.id}>
                  <td><span className="color-preview-box" style={{ backgroundColor: item.bgColor || '#333' }}></span></td>
                  <td className="name-cell">{item.name}</td>
                  <td><span className="badge badge-purple">{item.source || '-'}</span></td>
                  <td>{item.order ?? 0}</td>
                  <td>{item.productCount ?? 0}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {item.isFeatured && <span className="badge badge-orange">Featured</span>}
                      {item.hasLimited && <span className="badge badge-red">Limited</span>}
                      {item.hasPreOrder && <span className="badge badge-cyan">Pre-Order</span>}
                      {item.hasSale && <span className="badge badge-green">Sale</span>}
                    </div>
                  </td>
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

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editId ? 'Edit Collection' : 'Tambah Collection Baru'}
        footer={<>
          <button className="btn-secondary" onClick={() => setModalOpen(false)}>Batal</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
        </>}
      >
        <div className="form-grid">
          <div className="form-group"><label>Nama *</label><input value={form.name} onChange={e => updateField('name', e.target.value)} placeholder="Gundam" /></div>
          <div className="form-group">
            <label>Source</label>
            <div className="custom-select-grid">
              {SOURCE_OPTIONS.map(s => (
                <button key={s.value} type="button"
                  className={`custom-select-option ${form.source === s.value ? 'selected' : ''}`}
                  onClick={() => updateField('source', s.value)}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          <div className="form-group">
            <label>Background Color</label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input type="color" value={form.bgColor} onChange={e => updateField('bgColor', e.target.value)} style={{ width: 50 }} />
              <input value={form.bgColor} onChange={e => updateField('bgColor', e.target.value)} placeholder="#200050" style={{ flex: 1 }} />
            </div>
          </div>
          <div className="form-group"><label>Order</label><input type="number" value={form.order} onChange={e => updateField('order', e.target.value)} placeholder="3" /></div>
          <div className="form-group full"><label>Logo URL</label><input value={form.logoUrl} onChange={e => updateField('logoUrl', e.target.value)} placeholder="https://..." />
            {form.logoUrl && <div className="img-preview-container"><img src={form.logoUrl} alt="Preview" className="img-preview" onError={e => e.target.style.display = 'none'} /></div>}
          </div>
          <div className="form-group"><label>Product Count</label><input type="number" value={form.productCount} onChange={e => updateField('productCount', e.target.value)} placeholder="0" /></div>
          <div className="form-group full">
            <label>Tags</label>
            <div className="form-row">
              <div className="toggle-group"><span className="toggle-label">Featured</span><button type="button" className={`toggle ${form.isFeatured ? 'active' : ''}`} onClick={() => toggleField('isFeatured')} /></div>
              <div className="toggle-group"><span className="toggle-label">Limited</span><button type="button" className={`toggle ${form.hasLimited ? 'active' : ''}`} onClick={() => toggleField('hasLimited')} /></div>
              <div className="toggle-group"><span className="toggle-label">Pre-Order</span><button type="button" className={`toggle ${form.hasPreOrder ? 'active' : ''}`} onClick={() => toggleField('hasPreOrder')} /></div>
              <div className="toggle-group"><span className="toggle-label">Sale</span><button type="button" className={`toggle ${form.hasSale ? 'active' : ''}`} onClick={() => toggleField('hasSale')} /></div>
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmDialog isOpen={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={handleDelete}
        title="Hapus Collection?" message="Collection yang dihapus tidak dapat dikembalikan." />
    </>
  );
}
