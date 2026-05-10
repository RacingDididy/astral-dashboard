import { useState, useEffect, useMemo } from 'react';
import { collection, getDocs, doc, updateDoc, serverTimestamp, getDoc, runTransaction } from 'firebase/firestore';
import { db } from '../firebase';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import {
  Search, ChevronLeft, ChevronRight, Eye, CheckCircle, PackageCheck,
  Truck, XCircle, ShoppingBag, Clock, Package, Phone, MapPin, CreditCard, User
} from 'lucide-react';

const ITEMS_PER_PAGE = 10;

const STATUS_CONFIG = {
  belum_bayar: { label: 'Belum Bayar', color: 'orange', icon: Clock },
  menunggu_konfirmasi: { label: 'Menunggu Konfirmasi', color: 'cyan', icon: Clock },
  dikemas: { label: 'Dikemas', color: 'purple', icon: Package },
  dikirim: { label: 'Dikirim', color: 'green', icon: Truck },
  selesai: { label: 'Selesai', color: 'green', icon: CheckCircle },
  dibatalkan: { label: 'Dibatalkan', color: 'red', icon: XCircle },
};

const TABS = [
  { key: 'all', label: 'Semua', icon: ShoppingBag },
  { key: 'menunggu_konfirmasi', label: 'Perlu Verifikasi', icon: Clock },
  { key: 'dikemas', label: 'Perlu Dikemas', icon: PackageCheck },
  { key: 'dikirim', label: 'Dalam Pengiriman', icon: Truck },
  { key: 'selesai', label: 'Selesai', icon: CheckCircle },
  { key: 'dibatalkan', label: 'Dibatalkan', icon: XCircle },
];

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [page, setPage] = useState(1);
  const [detailOrder, setDetailOrder] = useState(null);
  const [trackingModal, setTrackingModal] = useState(null);
  const [trackingNumber, setTrackingNumber] = useState('');
  const [courier, setCourier] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [processing, setProcessing] = useState(false);
  const addToast = useToast();

  const fetchOrders = async () => {
    try {
      const snap = await getDocs(collection(db, 'order'));
      const list = snap.docs.map(d => {
        const data = d.data();
        return {
          id: d.id,
          ...data,
          createdAtDate: data.createdAt?.toDate?.() || null,
          updatedAtDate: data.updatedAt?.toDate?.() || null,
        };
      });
      list.sort((a, b) => (b.createdAtDate || 0) - (a.createdAtDate || 0));
      setOrders(list);
    } catch (err) {
      console.error('Fetch orders error:', err);
      addToast(`Gagal memuat pesanan: ${err.code || err.message}`, 'error');
    }
    setLoading(false);
  };

  useEffect(() => { fetchOrders(); }, []);

  const filtered = useMemo(() => {
    let items = [...orders];
    if (activeTab !== 'all') {
      items = items.filter(o => o.status === activeTab);
    }
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(o =>
        o.id?.toLowerCase().includes(q) ||
        o.orderId?.toLowerCase().includes(q) ||
        o.recipientName?.toLowerCase().includes(q) ||
        o.phoneNumber?.toLowerCase().includes(q) ||
        o.trackingNumber?.toLowerCase().includes(q) ||
        o.courier?.toLowerCase().includes(q) ||
        o.items?.some(i => i.name?.toLowerCase().includes(q))
      );
    }
    return items;
  }, [orders, activeTab, search]);

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginated = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  const tabCounts = useMemo(() => {
    const counts = { all: orders.length };
    TABS.forEach(t => {
      if (t.key !== 'all') counts[t.key] = orders.filter(o => o.status === t.key).length;
    });
    return counts;
  }, [orders]);

  // === STATUS ACTIONS ===

  const verifyPayment = async (orderId) => {
    setProcessing(true);
    try {
      await updateDoc(doc(db, 'order', orderId), {
        status: 'dikemas',
        updatedAt: serverTimestamp(),
      });
      addToast('✅ Pembayaran diverifikasi — pesanan siap dikemas');
      fetchOrders();
    } catch (err) {
      console.error(err);
      addToast(`Gagal: ${err.code || err.message}`, 'error');
    }
    setProcessing(false);
  };

  const openShipModal = (order) => {
    setTrackingModal(order.id);
    setCourier(order.courier || '');
    setTrackingNumber(order.trackingNumber || '');
  };

  const shipOrder = async () => {
    if (!trackingNumber.trim()) {
      addToast('Nomor resi harus diisi', 'error');
      return;
    }
    setProcessing(true);
    try {
      await updateDoc(doc(db, 'order', trackingModal), {
        status: 'dikirim',
        trackingNumber: trackingNumber.trim(),
        courier: courier.trim(),
        updatedAt: serverTimestamp(),
      });
      addToast('📦 Pesanan dikirim — resi berhasil diinput');
      setTrackingModal(null);
      setTrackingNumber('');
      setCourier('');
      fetchOrders();
    } catch (err) {
      console.error(err);
      addToast(`Gagal: ${err.code || err.message}`, 'error');
    }
    setProcessing(false);
  };

  const cancelOrder = async () => {
    if (!cancelTarget) return;
    setProcessing(true);
    try {
      const orderRef = doc(db, 'order', cancelTarget);
      const orderSnap = await getDoc(orderRef);
      if (!orderSnap.exists()) throw new Error('Order tidak ditemukan');

      const orderData = orderSnap.data();
      const orderItems = orderData.items || [];

      // Use transaction: cancel order + restore stock atomically
      await runTransaction(db, async (transaction) => {
        // 1. Update order status to dibatalkan
        transaction.update(orderRef, {
          status: 'dibatalkan',
          cancelReason: 'Dibatalkan oleh admin',
          updatedAt: serverTimestamp(),
        });

        // 2. Restore stock for each item in the order
        for (const item of orderItems) {
          const productId = item.productId;
          if (!productId) continue;
          const productRef = doc(db, 'product', productId);
          const productSnap = await transaction.get(productRef);
          if (productSnap.exists()) {
            const currentStock = productSnap.data().stock || 0;
            transaction.update(productRef, {
              stock: currentStock + (item.quantity || 1),
            });
          }
        }
      });

      addToast('🚫 Pesanan dibatalkan & stok dikembalikan');
      setCancelTarget(null);
      fetchOrders();
    } catch (err) {
      console.error(err);
      addToast(`Gagal membatalkan: ${err.code || err.message}`, 'error');
    }
    setProcessing(false);
  };

  // === HELPERS ===

  const formatPrice = (p) => new Intl.NumberFormat('id-ID', {
    style: 'currency', currency: 'IDR', minimumFractionDigits: 0,
  }).format(p || 0);

  const formatDate = (d) => {
    if (!d) return '-';
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    }).format(d);
  };

  const getStatusBadge = (status) => {
    const cfg = STATUS_CONFIG[status] || { label: status, color: 'purple' };
    return <span className={`badge badge-${cfg.color}`}>{cfg.label}</span>;
  };

  if (loading) {
    return <div className="empty-state"><div className="spinner" style={{ margin: '0 auto' }}></div><p style={{ marginTop: 12 }}>Memuat pesanan...</p></div>;
  }

  return (
    <>
      {/* TABS */}
      <div className="order-tabs">
        {TABS.map(tab => (
          <button key={tab.key}
            className={`order-tab ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => { setActiveTab(tab.key); setPage(1); }}>
            <tab.icon size={16} />
            <span>{tab.label}</span>
            <span className="tab-count">{tabCounts[tab.key] || 0}</span>
          </button>
        ))}
      </div>

      <div className="table-container">
        <div className="table-header">
          <span className="table-title">Pesanan ({filtered.length})</span>
          <div className="table-actions">
            <div className="search-box">
              <Search className="icon" />
              <input placeholder="Cari nama, telepon, resi, kurir..." value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }} />
            </div>
          </div>
        </div>

        {paginated.length === 0 ? (
          <div className="empty-state">
            <div className="icon-wrap"><ShoppingBag size={28} /></div>
            <h3>{search ? 'Tidak ditemukan' : 'Belum ada pesanan'}</h3>
            <p>{search ? 'Coba kata kunci lain' : 'Pesanan dari aplikasi akan muncul di sini'}</p>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Penerima</th>
                <th>Items</th>
                <th>Total</th>
                <th>Pembayaran</th>
                <th>Status</th>
                <th>Tanggal</th>
                <th style={{ width: 160 }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {paginated.map(order => (
                <tr key={order.id}>
                  <td style={{ fontSize: '0.72rem', fontFamily: 'monospace', color: 'var(--text-primary)' }}>
                    {(order.orderId || order.id).substring(0, 8)}...
                  </td>
                  <td>
                    <div style={{ lineHeight: 1.4 }}>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.85rem' }}>
                        {order.recipientName || '-'}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Phone size={10} />{order.phoneNumber || '-'}
                      </div>
                    </div>
                  </td>
                  <td>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      {(order.items || []).length} item
                      {(order.items || []).length > 0 && (
                        <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: 2 }}>
                          {order.items[0]?.name?.substring(0, 25)}{order.items[0]?.name?.length > 25 ? '...' : ''}
                        </div>
                      )}
                    </div>
                  </td>
                  <td style={{ fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                    {formatPrice(order.totalPrice)}
                  </td>
                  <td>
                    <span className={`badge ${order.paymentMethod === 'COD' ? 'badge-orange' : 'badge-cyan'}`}>
                      {order.paymentMethod || '-'}
                    </span>
                  </td>
                  <td>{getStatusBadge(order.status)}</td>
                  <td style={{ fontSize: '0.75rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                    {formatDate(order.createdAtDate)}
                  </td>
                  <td>
                    <div className="cell-actions" style={{ gap: 6 }}>
                      <button className="btn-icon" onClick={() => setDetailOrder(order)} title="Detail">
                        <Eye size={14} />
                      </button>

                      {order.status === 'menunggu_konfirmasi' && (
                        <button className="btn-action-verify" onClick={() => verifyPayment(order.id)}
                          disabled={processing} title="Verifikasi Pembayaran">
                          <CheckCircle size={13} /> Verifikasi
                        </button>
                      )}

                      {order.status === 'dikemas' && (
                        <button className="btn-action-ship" onClick={() => openShipModal(order)}
                          disabled={processing} title="Input Resi & Kirim">
                          <Truck size={13} /> Kirim
                        </button>
                      )}

                      {order.status === 'belum_bayar' && (
                        <button className="btn-action-cancel" onClick={() => setCancelTarget(order.id)}
                          disabled={processing} title="Batalkan Pesanan">
                          <XCircle size={13} /> Batal
                        </button>
                      )}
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

      {/* ========== ORDER DETAIL MODAL ========== */}
      <Modal isOpen={!!detailOrder} onClose={() => setDetailOrder(null)}
        title="Detail Pesanan"
        footer={<button className="btn-secondary" onClick={() => setDetailOrder(null)}>Tutup</button>}
      >
        {detailOrder && (
          <div className="order-detail">
            {/* HEADER */}
            <div className="order-detail-header">
              <div>
                <div className="order-detail-label">Order ID</div>
                <div className="order-detail-value mono">{detailOrder.orderId || detailOrder.id}</div>
              </div>
              <div>{getStatusBadge(detailOrder.status)}</div>
            </div>

            {/* INFO GRID */}
            <div className="order-detail-grid">
              <div>
                <div className="order-detail-label"><User size={12} style={{ display: 'inline', marginRight: 4 }} />Penerima</div>
                <div className="order-detail-value">{detailOrder.recipientName || '-'}</div>
              </div>
              <div>
                <div className="order-detail-label"><Phone size={12} style={{ display: 'inline', marginRight: 4 }} />Telepon</div>
                <div className="order-detail-value">{detailOrder.phoneNumber || '-'}</div>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <div className="order-detail-label"><MapPin size={12} style={{ display: 'inline', marginRight: 4 }} />Alamat Pengiriman</div>
                <div className="order-detail-value">{detailOrder.shippingAddress || '-'}</div>
              </div>
              <div>
                <div className="order-detail-label"><CreditCard size={12} style={{ display: 'inline', marginRight: 4 }} />Pembayaran</div>
                <div className="order-detail-value">{detailOrder.paymentMethod || '-'}</div>
              </div>
              <div>
                <div className="order-detail-label"><Truck size={12} style={{ display: 'inline', marginRight: 4 }} />Kurir</div>
                <div className="order-detail-value">{detailOrder.courier || '-'}</div>
              </div>
              {detailOrder.estimatedArrival && (
                <div>
                  <div className="order-detail-label">Estimasi Tiba</div>
                  <div className="order-detail-value">{detailOrder.estimatedArrival}</div>
                </div>
              )}
              {detailOrder.trackingNumber && (
                <div>
                  <div className="order-detail-label">Nomor Resi</div>
                  <div className="order-detail-value mono" style={{ color: 'var(--cyan)' }}>{detailOrder.trackingNumber}</div>
                </div>
              )}
              <div>
                <div className="order-detail-label">Tanggal Pesan</div>
                <div className="order-detail-value">{formatDate(detailOrder.createdAtDate)}</div>
              </div>
              <div>
                <div className="order-detail-label">Terakhir Update</div>
                <div className="order-detail-value">{formatDate(detailOrder.updatedAtDate)}</div>
              </div>
              {detailOrder.cancelReason && (
                <div style={{ gridColumn: '1 / -1' }}>
                  <div className="order-detail-label" style={{ color: 'var(--red)' }}>Alasan Pembatalan</div>
                  <div className="order-detail-value" style={{ color: 'var(--red)' }}>{detailOrder.cancelReason}</div>
                </div>
              )}
            </div>

            {/* ITEMS LIST */}
            <div className="order-detail-label" style={{ marginTop: 20, marginBottom: 10 }}>
              Items ({(detailOrder.items || []).length})
            </div>
            <div className="order-items-list">
              {(detailOrder.items || []).map((item, idx) => (
                <div key={idx} className="order-item-row">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt="" className="img-thumb" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="img-thumb" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Package size={14} style={{ color: 'var(--text-muted)' }} />
                    </div>
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.85rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.name || 'Unknown'}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', gap: 8 }}>
                      <span>{formatPrice(item.price)} × {item.quantity || 1}</span>
                      {item.ipTag && <span className="badge badge-purple" style={{ fontSize: '0.65rem', padding: '1px 6px' }}>{item.ipTag}</span>}
                    </div>
                  </div>
                  <div style={{ fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                    {formatPrice((item.price || 0) * (item.quantity || 1))}
                  </div>
                </div>
              ))}
            </div>

            {/* TOTALS */}
            <div className="order-summary-section">
              <div className="order-summary-row">
                <span>Subtotal</span>
                <span>{formatPrice(detailOrder.subtotal)}</span>
              </div>
              <div className="order-summary-row">
                <span>Ongkos Kirim</span>
                <span>{formatPrice(detailOrder.shippingCost)}</span>
              </div>
              <div className="order-total-row">
                <span>Total Pembayaran</span>
                <span className="order-total-value">{formatPrice(detailOrder.totalPrice)}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* ========== TRACKING INPUT MODAL ========== */}
      <Modal isOpen={!!trackingModal} onClose={() => setTrackingModal(null)}
        title="Input Resi & Kirim Pesanan"
        footer={<>
          <button className="btn-secondary" onClick={() => setTrackingModal(null)}>Batal</button>
          <button className="btn-primary" onClick={shipOrder} disabled={processing}>
            {processing ? 'Memproses...' : '📦 Kirim Pesanan'}
          </button>
        </>}
      >
        <div className="form-grid">
          <div className="form-group full">
            <label>Nomor Resi / Tracking Number *</label>
            <input value={trackingNumber} onChange={e => setTrackingNumber(e.target.value)}
              placeholder="Contoh: JNE1234567890" autoFocus />
          </div>
          <div className="form-group full">
            <label>Kurir</label>
            <input value={courier} onChange={e => setCourier(e.target.value)}
              placeholder="Contoh: JNE, J&T, SiCepat, Anteraja" />
          </div>
        </div>
      </Modal>

      {/* ========== CANCEL CONFIRM ========== */}
      <ConfirmDialog isOpen={!!cancelTarget} onClose={() => setCancelTarget(null)} onConfirm={cancelOrder}
        title="Batalkan Pesanan?" message="Pesanan akan dibatalkan dan stok produk akan dikembalikan. Tindakan ini tidak dapat dibatalkan." />
    </>
  );
}
