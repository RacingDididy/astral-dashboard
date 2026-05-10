import { useState, useEffect, useMemo } from 'react';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, Timestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import { Plus, Search, ChevronUp, ChevronDown, Edit2, Trash2, Package, ChevronLeft, ChevronRight } from 'lucide-react';

const ITEMS_PER_PAGE = 10;
const SOURCE_OPTIONS = [
  { value: 'game', label: '🎮 Game' },
  { value: 'anime', label: '🎬 Anime' },
  { value: 'manga', label: '📚 Manga' },
  { value: 'movie', label: '🎥 Movie' },
  { value: 'original', label: '✨ Original' },
];
const TYPE_OPTIONS = [
  { value: 'plush', label: '🧸 Plush' },
  { value: 'figure', label: '🗿 Figure' },
  { value: 'keychain', label: '🔑 Keychain' },
  { value: 'apparel', label: '👕 Apparel' },
  { value: 'accessory', label: '💍 Accessory' },
  { value: 'poster', label: '🖼️ Poster' },
  { value: 'other', label: '📦 Other' },
];

const defaultForm = {
  name: '', description: '', imageUrl: '', ipTag: '', price: '', originalPrices: '',
  rating: '', stock: '', source: 'game', type: 'plush', productId: '',
  isBestSeller: false, isDiscount: false, isOfficial: false, isPreOrder: false,
};

export default function Products() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState('name');
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(defaultForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const addToast = useToast();

  const fetchProducts = async () => {
    try {
      const snap = await getDocs(collection(db, 'product'));
      setProducts(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  useEffect(() => { fetchProducts(); }, []);

  const filtered = useMemo(() => {
    let items = [...products];
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(p =>
        p.name?.toLowerCase().includes(q) || p.ipTag?.toLowerCase().includes(q) || p.type?.toLowerCase().includes(q)
      );
    }
    items.sort((a, b) => {
      let va = a[sortKey], vb = b[sortKey];
      if (typeof va === 'string') va = va.toLowerCase();
      if (typeof vb === 'string') vb = vb.toLowerCase();
      if (va < vb) return sortDir === 'asc' ? -1 : 1;
      if (va > vb) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return items;
  }, [products, search, sortKey, sortDir]);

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
  const openEdit = (p) => {
    setEditId(p.id);
    setForm({
      name: p.name || '', description: p.description || '', imageUrl: p.imageUrl || '',
      ipTag: p.ipTag || '', price: p.price || '', originalPrices: p.originalPrices || '',
      rating: p.rating || '', stock: p.stock ?? '', source: p.source || 'game',
      type: p.type || 'plush', productId: p.productId || '',
      isBestSeller: !!p.isBestSeller, isDiscount: !!p.isDiscount,
      isOfficial: !!p.isOfficial, isPreOrder: !!p.isPreOrder,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) { addToast('Nama produk harus diisi', 'error'); return; }
    setSaving(true);
    try {
      const data = {
        name: form.name.trim(),
        description: form.description.trim(),
        imageUrl: form.imageUrl.trim(),
        ipTag: form.ipTag.trim(),
        price: Number(form.price) || 0,
        originalPrices: Number(form.originalPrices) || 0,
        rating: parseFloat(form.rating) || 0,
        stock: Number(form.stock) || 0,
        source: form.source,
        type: form.type,
        isBestSeller: form.isBestSeller,
        isDiscount: form.isDiscount,
        isOfficial: form.isOfficial,
        isPreOrder: form.isPreOrder,
      };
      if (editId) {
        if (form.productId) data.productId = form.productId.trim();
        await updateDoc(doc(db, 'product', editId), data);
        addToast('Produk berhasil diperbarui');
      } else {
        data.createdAt = Timestamp.now();
        const newDocRef = doc(collection(db, 'product'));
        data.productId = newDocRef.id;
        await setDoc(newDocRef, data);
        addToast('Produk berhasil ditambahkan');
      }
      setModalOpen(false);
      fetchProducts();
    } catch (err) {
      console.error('Save error:', err);
      addToast(`Gagal menyimpan: ${err.code || err.message || 'Unknown error'}`, 'error');
    }
    setSaving(false);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteDoc(doc(db, 'product', deleteTarget));
      addToast('Produk berhasil dihapus');
      setDeleteTarget(null);
      fetchProducts();
    } catch (err) {
      console.error(err);
      addToast('Gagal menghapus produk', 'error');
    }
  };

  const formatPrice = (p) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(p || 0);

  const updateField = (key, val) => setForm(f => ({ ...f, [key]: val }));
  const toggleField = (key) => setForm(f => ({ ...f, [key]: !f[key] }));

  if (loading) {
    return <div className="empty-state"><div className="spinner" style={{ margin: '0 auto' }}></div><p style={{ marginTop: 12 }}>Memuat produk...</p></div>;
  }

  return (
    <>
      <div className="table-container">
        <div className="table-header">
          <span className="table-title">Products ({filtered.length})</span>
          <div className="table-actions">
            <div className="search-box">
              <Search className="icon" />
              <input placeholder="Cari produk..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <button className="btn-primary" onClick={openCreate}><Plus size={16} /> Tambah Produk</button>
          </div>
        </div>

        {paginated.length === 0 ? (
          <div className="empty-state">
            <div className="icon-wrap"><Package size={28} /></div>
            <h3>{search ? 'Tidak ditemukan' : 'Belum ada produk'}</h3>
            <p>{search ? 'Coba kata kunci lain' : 'Klik "Tambah Produk" untuk memulai'}</p>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th style={{ width: 50 }}></th>
                <th className={sortKey === 'name' ? 'sorted' : ''} onClick={() => handleSort('name')}>Nama <SortIcon col="name" /></th>
                <th className={sortKey === 'ipTag' ? 'sorted' : ''} onClick={() => handleSort('ipTag')}>IP Tag <SortIcon col="ipTag" /></th>
                <th className={sortKey === 'price' ? 'sorted' : ''} onClick={() => handleSort('price')}>Harga <SortIcon col="price" /></th>
                <th className={sortKey === 'stock' ? 'sorted' : ''} onClick={() => handleSort('stock')}>Stok <SortIcon col="stock" /></th>
                <th>Status</th>
                <th style={{ width: 80 }}></th>
              </tr>
            </thead>
            <tbody>
              {paginated.map(p => (
                <tr key={p.id}>
                  <td>
                    {p.imageUrl ? <img src={p.imageUrl} alt="" className="img-thumb" /> :
                      <div className="img-thumb" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Package size={16} style={{ color: 'var(--text-muted)' }} /></div>}
                  </td>
                  <td className="name-cell">{p.name}</td>
                  <td><span className="badge badge-purple">{p.ipTag || '-'}</span></td>
                  <td>{formatPrice(p.price)}</td>
                  <td>{p.stock ?? 0}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {p.isBestSeller && <span className="badge badge-orange">Best Seller</span>}
                      {p.isDiscount && <span className="badge badge-green">Diskon</span>}
                      {p.isPreOrder && <span className="badge badge-cyan">PO</span>}
                      {p.isOfficial && <span className="badge badge-pink">Official</span>}
                    </div>
                  </td>
                  <td>
                    <div className="cell-actions">
                      <button className="btn-icon" onClick={() => openEdit(p)} title="Edit"><Edit2 size={14} /></button>
                      <button className="btn-icon" onClick={() => setDeleteTarget(p.id)} title="Hapus" style={{ color: 'var(--red)' }}><Trash2 size={14} /></button>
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

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editId ? 'Edit Produk' : 'Tambah Produk Baru'}
        footer={<>
          <button className="btn-secondary" onClick={() => setModalOpen(false)}>Batal</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
        </>}
      >
        <div className="form-grid">
          <div className="form-group full">
            <label>Nama Produk *</label>
            <input value={form.name} onChange={e => updateField('name', e.target.value)} placeholder="Contoh: Sparkle Plush 30cm" />
          </div>
          <div className="form-group full">
            <label>Deskripsi</label>
            <textarea value={form.description} onChange={e => updateField('description', e.target.value)} placeholder="Deskripsi produk..." />
          </div>
          <div className="form-group full">
            <label>Image URL</label>
            <input value={form.imageUrl} onChange={e => updateField('imageUrl', e.target.value)} placeholder="https://..." />
            {form.imageUrl && <div className="img-preview-container"><img src={form.imageUrl} alt="Preview" className="img-preview" onError={e => e.target.style.display = 'none'} /></div>}
          </div>
          <div className="form-group"><label>IP Tag</label><input value={form.ipTag} onChange={e => updateField('ipTag', e.target.value)} placeholder="Honkai: Star Rail" /></div>
          <div className="form-group"><label>Product ID</label><input value={form.productId} onChange={e => updateField('productId', e.target.value)} placeholder="Auto-generated" disabled /></div>
          <div className="form-group"><label>Harga (IDR)</label><input type="number" value={form.price} onChange={e => updateField('price', e.target.value)} placeholder="285000" /></div>
          <div className="form-group"><label>Harga Asli (IDR)</label><input type="number" value={form.originalPrices} onChange={e => updateField('originalPrices', e.target.value)} placeholder="350000" /></div>
          <div className="form-group"><label>Rating</label><input type="number" step="0.1" min="0" max="5" value={form.rating} onChange={e => updateField('rating', e.target.value)} placeholder="4.8" /></div>
          <div className="form-group"><label>Stok</label><input type="number" value={form.stock} onChange={e => updateField('stock', e.target.value)} placeholder="30" /></div>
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
            <label>Type</label>
            <div className="custom-select-grid">
              {TYPE_OPTIONS.map(t => (
                <button key={t.value} type="button"
                  className={`custom-select-option ${form.type === t.value ? 'selected' : ''}`}
                  onClick={() => updateField('type', t.value)}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="form-group full">
            <label>Status</label>
            <div className="form-row">
              <div className="toggle-group">
                <span className="toggle-label">Best Seller</span>
                <button type="button" className={`toggle ${form.isBestSeller ? 'active' : ''}`} onClick={() => toggleField('isBestSeller')} />
              </div>
              <div className="toggle-group">
                <span className="toggle-label">Diskon</span>
                <button type="button" className={`toggle ${form.isDiscount ? 'active' : ''}`} onClick={() => toggleField('isDiscount')} />
              </div>
              <div className="toggle-group">
                <span className="toggle-label">Official</span>
                <button type="button" className={`toggle ${form.isOfficial ? 'active' : ''}`} onClick={() => toggleField('isOfficial')} />
              </div>
              <div className="toggle-group">
                <span className="toggle-label">Pre-Order</span>
                <button type="button" className={`toggle ${form.isPreOrder ? 'active' : ''}`} onClick={() => toggleField('isPreOrder')} />
              </div>
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmDialog isOpen={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={handleDelete}
        title="Hapus Produk?" message="Produk yang dihapus tidak dapat dikembalikan." />
    </>
  );
}
