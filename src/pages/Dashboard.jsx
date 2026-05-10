import { useState, useEffect } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { useNavigate } from 'react-router-dom';
import {
  Package, Layers, Image, TrendingUp, DollarSign, ShoppingBag,
  Award, BarChart3, Clock, Truck, Phone, CreditCard, ArrowRight
} from 'lucide-react';

const STATUS_COLORS = {
  belum_bayar: '#f59e0b',
  menunggu_konfirmasi: '#06b6d4',
  dikemas: '#a78bfa',
  dikirim: '#10b981',
  selesai: '#22c55e',
  dibatalkan: '#ef4444',
};

const STATUS_LABELS = {
  belum_bayar: 'Belum Bayar',
  menunggu_konfirmasi: 'Menunggu Konfirmasi',
  dikemas: 'Dikemas',
  dikirim: 'Dikirim',
  selesai: 'Selesai',
  dibatalkan: 'Dibatalkan',
};

export default function Dashboard() {
  const [stats, setStats] = useState({ products: 0, collections: 0, banners: 0, orders: 0 });
  const [revenue, setRevenue] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [ordersByStatus, setOrdersByStatus] = useState({});
  const [bestSellers, setBestSellers] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [prodSnap, ipSnap, bannerSnap, orderSnap] = await Promise.all([
          getDocs(collection(db, 'product')),
          getDocs(collection(db, 'ip_collection')),
          getDocs(collection(db, 'banners')),
          getDocs(collection(db, 'order')),
        ]);

        setStats({
          products: prodSnap.size,
          collections: ipSnap.size,
          banners: bannerSnap.size,
          orders: orderSnap.size,
        });

        // Process all orders
        const allOrders = orderSnap.docs.map(d => ({ id: d.id, ...d.data() }));

        let totalRevenue = 0;
        let pending = 0;
        const statusCounts = {};
        const productSales = {};

        allOrders.forEach(order => {
          // Count by status
          statusCounts[order.status] = (statusCounts[order.status] || 0) + 1;

          // Pending verification count
          if (order.status === 'menunggu_konfirmasi') pending++;

          // Revenue from non-cancelled orders (totalPrice field)
          if (order.status !== 'dibatalkan' && order.status !== 'belum_bayar') {
            totalRevenue += (order.totalPrice || 0);
          }

          // Track product sales for best sellers
          if (order.status !== 'dibatalkan') {
            (order.items || []).forEach(item => {
              const key = item.productId || item.name || 'unknown';
              if (!productSales[key]) {
                productSales[key] = {
                  name: item.name || 'Unknown',
                  imageUrl: item.imageUrl || '',
                  ipTag: item.ipTag || '',
                  totalQty: 0,
                  totalRevenue: 0,
                };
              }
              productSales[key].totalQty += (item.quantity || 1);
              productSales[key].totalRevenue += ((item.price || 0) * (item.quantity || 1));
            });
          }
        });

        setRevenue(totalRevenue);
        setPendingCount(pending);
        setOrdersByStatus(statusCounts);

        // Top 5 best sellers sorted by quantity
        const sorted = Object.values(productSales).sort((a, b) => b.totalQty - a.totalQty);
        setBestSellers(sorted.slice(0, 5));

        // Recent 5 orders sorted by createdAt descending
        allOrders.sort((a, b) => {
          const ta = a.createdAt?.toDate?.() || new Date(0);
          const tb = b.createdAt?.toDate?.() || new Date(0);
          return tb - ta;
        });
        setRecentOrders(allOrders.slice(0, 5));
      } catch (err) {
        console.error('Dashboard fetch error:', err);
      }
      setLoading(false);
    };
    fetchAll();
  }, []);

  const formatPrice = (p) => new Intl.NumberFormat('id-ID', {
    style: 'currency', currency: 'IDR', minimumFractionDigits: 0,
  }).format(p || 0);

  const formatDate = (d) => {
    const date = d?.toDate?.() || d;
    if (!date) return '-';
    return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date);
  };

  const getStatusBadge = (status) => {
    const label = STATUS_LABELS[status] || status;
    const colorMap = { belum_bayar: 'orange', menunggu_konfirmasi: 'cyan', dikemas: 'purple', dikirim: 'green', selesai: 'green', dibatalkan: 'red' };
    return <span className={`badge badge-${colorMap[status] || 'purple'}`}>{label}</span>;
  };

  if (loading) {
    return <div className="empty-state"><div className="spinner" style={{ margin: '0 auto' }}></div><p style={{ marginTop: 12 }}>Memuat dashboard...</p></div>;
  }

  const totalOrders = Math.max(Object.values(ordersByStatus).reduce((a, b) => a + b, 0), 1);

  return (
    <>
      {/* === STATS ROW === */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-info">
            <h3>Total Pendapatan</h3>
            <div className="value" style={{ fontSize: '1.4rem' }}>{formatPrice(revenue)}</div>
          </div>
          <div className="stat-icon green"><DollarSign size={22} /></div>
        </div>
        <div className="stat-card">
          <div className="stat-info">
            <h3>Total Pesanan</h3>
            <div className="value">{stats.orders}</div>
          </div>
          <div className="stat-icon cyan"><ShoppingBag size={22} /></div>
        </div>
        <div className="stat-card">
          <div className="stat-info">
            <h3>Total Produk</h3>
            <div className="value">{stats.products}</div>
          </div>
          <div className="stat-icon purple"><Package size={22} /></div>
        </div>
        <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/orders')}>
          <div className="stat-info">
            <h3>Perlu Verifikasi</h3>
            <div className="value" style={{ color: pendingCount > 0 ? 'var(--orange)' : undefined }}>{pendingCount}</div>
          </div>
          <div className="stat-icon orange"><Clock size={22} /></div>
        </div>
      </div>

      {/* === MAIN GRID === */}
      <div className="dashboard-grid">
        {/* BEST SELLERS */}
        <div className="dashboard-card">
          <div className="dashboard-card-title">
            <Award size={18} style={{ color: 'var(--orange)' }} /> Produk Terlaris
          </div>
          {bestSellers.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', padding: '20px 0', textAlign: 'center' }}>
              Belum ada data penjualan
            </div>
          ) : (
            bestSellers.map((item, idx) => (
              <div key={idx} className="best-seller-item">
                <div className={`best-seller-rank ${idx === 0 ? 'rank-1' : idx === 1 ? 'rank-2' : idx === 2 ? 'rank-3' : 'rank-default'}`}>
                  {idx + 1}
                </div>
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt="" className="img-thumb" referrerPolicy="no-referrer" />
                ) : (
                  <div className="img-thumb" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Package size={14} style={{ color: 'var(--text-muted)' }} />
                  </div>
                )}
                <div className="best-seller-info">
                  <div className="best-seller-name">{item.name}</div>
                  <div className="best-seller-meta">
                    {item.totalQty} terjual · {formatPrice(item.totalRevenue)}
                    {item.ipTag && <span style={{ marginLeft: 6, opacity: 0.7 }}>({item.ipTag})</span>}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* ORDER STATUS BREAKDOWN */}
        <div className="dashboard-card">
          <div className="dashboard-card-title">
            <BarChart3 size={18} style={{ color: 'var(--cyan)' }} /> Status Pesanan
          </div>
          <div className="status-breakdown">
            {Object.entries(STATUS_LABELS).map(([key, label]) => {
              const count = ordersByStatus[key] || 0;
              const pct = Math.round((count / totalOrders) * 100);
              return (
                <div key={key} className="status-bar-row">
                  <span className="status-bar-label">{label}</span>
                  <div className="status-bar-track">
                    <div className="status-bar-fill" style={{ width: `${pct}%`, background: STATUS_COLORS[key] }}></div>
                  </div>
                  <span className="status-bar-count">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* === RECENT ORDERS === */}
      <div className="table-container">
        <div className="table-header">
          <span className="table-title">Pesanan Terbaru</span>
          <button className="btn-secondary" onClick={() => navigate('/orders')} style={{ fontSize: '0.8rem' }}>
            Lihat Semua <ArrowRight size={14} />
          </button>
        </div>
        {recentOrders.length === 0 ? (
          <div className="empty-state">
            <div className="icon-wrap"><ShoppingBag size={28} /></div>
            <h3>Belum ada pesanan</h3>
            <p>Pesanan dari aplikasi akan muncul di sini</p>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Penerima</th>
                <th>Total</th>
                <th>Bayar</th>
                <th>Status</th>
                <th>Tanggal</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.map(o => (
                <tr key={o.id}>
                  <td style={{ fontFamily: 'monospace', fontSize: '0.72rem', color: 'var(--text-primary)' }}>
                    {(o.orderId || o.id).substring(0, 10)}...
                  </td>
                  <td>
                    <div>
                      <div className="name-cell" style={{ fontSize: '0.85rem' }}>{o.recipientName || '-'}</div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{o.phoneNumber || ''}</div>
                    </div>
                  </td>
                  <td style={{ fontWeight: 600 }}>{formatPrice(o.totalPrice)}</td>
                  <td><span className={`badge ${o.paymentMethod === 'COD' ? 'badge-orange' : 'badge-cyan'}`}>{o.paymentMethod || '-'}</span></td>
                  <td>{getStatusBadge(o.status)}</td>
                  <td style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{formatDate(o.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
