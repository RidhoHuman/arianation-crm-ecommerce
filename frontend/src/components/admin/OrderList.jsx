import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';

const STATUS_OPTIONS = [
  { value: 'all', label: 'Semua' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'PROCESSING', label: 'Processing' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Canceled' },
];

export default function OrderList() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState({});
  const [message, setMessage] = useState(null);

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        setLoading(true);
        setError(null);

        const params = {};
        if (statusFilter !== 'all') params.status = statusFilter;

        const response = await api.get('/admin/orders', { params });
        setOrders(response.data.data || []);
      } catch (e) {
        setError(e?.response?.data?.message || 'Gagal memuat daftar PO');
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, [statusFilter]);

  const refreshOrders = async () => {
    try {
      setLoading(true);
      setError(null);
      setMessage(null);
      const params = {};
      if (statusFilter !== 'all') params.status = statusFilter;

      const response = await api.get('/admin/orders', { params });
      setOrders(response.data.data || []);
    } catch (e) {
      setError(e?.response?.data?.message || 'Gagal menyegarkan daftar PO');
    } finally {
      setLoading(false);
    }
  };

  const updateOrder = async (orderId, action) => {
    setActionLoading((prev) => ({ ...prev, [orderId]: true }));
    setMessage(null);

    try {
      const response = await api.put(`/admin/orders/${orderId}/status`, { status: action });
      setMessage(response.data?.message || 'Status pesanan berhasil diperbarui');
      await refreshOrders();
    } catch (e) {
      setError(e?.response?.data?.message || 'Gagal mengubah status PO');
    } finally {
      setActionLoading((prev) => ({ ...prev, [orderId]: false }));
    }
  };

  const cancelOrder = async (orderId) => {
    setActionLoading((prev) => ({ ...prev, [orderId]: true }));
    setMessage(null);

    try {
      const response = await api.put(`/admin/orders/${orderId}/cancel`, { reason: 'Admin canceled' });
      setMessage(response.data?.message || 'Pesanan dibatalkan');
      await refreshOrders();
    } catch (e) {
      setError(e?.response?.data?.message || 'Gagal membatalkan PO');
    } finally {
      setActionLoading((prev) => ({ ...prev, [orderId]: false }));
    }
  };

  const getActionButtons = (order) => {
    const isLoading = actionLoading[order.id];
    return (
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => navigate(`/admin/orders/${order.id}`)}
          className="rounded-full bg-gray-100 border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-200"
        >
          Detail
        </button>
        {order.status === 'PENDING' && (
          <>
            <button
              type="button"
              onClick={() => updateOrder(order.id, 'CONFIRMED')}
              disabled={isLoading}
              className="rounded-full bg-aria-charcoal px-3 py-2 text-xs font-semibold text-white hover:bg-aria-maroon disabled:opacity-60"
            >
              Konfirmasi
            </button>
            <button
              type="button"
              onClick={() => cancelOrder(order.id)}
              disabled={isLoading}
              className="rounded-full bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              Batal
            </button>
          </>
        )}
        {order.status === 'CONFIRMED' && (
          <>
            <button
              type="button"
              onClick={() => updateOrder(order.id, 'SHIPPED')}
              disabled={isLoading}
              className="rounded-full bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              Kirim
            </button>
            <button
              type="button"
              onClick={() => cancelOrder(order.id)}
              disabled={isLoading}
              className="rounded-full bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              Batal
            </button>
          </>
        )}
        {order.status === 'SHIPPED' && (
          <button
            type="button"
            onClick={() => updateOrder(order.id, 'DELIVERED')}
            disabled={isLoading}
            className="rounded-full bg-green-600 px-3 py-2 text-xs font-semibold text-white hover:bg-green-700 disabled:opacity-60"
          >
            Selesai
          </button>
        )}
        {order.status === 'DELIVERED' && (
          <button
            type="button"
            onClick={() => updateOrder(order.id, 'COMPLETED')}
            disabled={isLoading}
            className="rounded-full bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            Pesanan Diterima
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Semua Pesanan</h1>
          <p className="text-sm text-gray-500">Kelola pesanan pelanggan dan jalankan proses konfirmasi, pengiriman, serta penerimaan.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-full border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700">
            <label className="mr-2 font-semibold">Filter:</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-transparent outline-none"
            >
              {STATUS_OPTIONS.map((option) => (
                <option value={option.value} key={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={refreshOrders}
            className="rounded-full bg-aria-charcoal px-5 py-2 text-sm font-semibold text-white hover:bg-aria-maroon"
          >
            Refresh
          </button>
        </div>
      </div>

      {message && (
        <div className="mb-4 rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-green-800">
          {message}
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-center py-12">Memuat daftar pesanan...</p>
      ) : orders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-gray-300 bg-gray-50 p-10 text-center text-gray-600">
          Tidak ada pesanan dengan status ini.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full border-separate border-spacing-y-3 text-sm">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="px-4 py-3">ID PO</th>
                <th className="px-4 py-3">Produk</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Jumlah</th>
                <th className="px-4 py-3">Harga</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                let itemsSummary = '—';
                if (order.items && order.items.length > 0) {
                  itemsSummary = order.items.map(i => `${i.quantity}x ${i.productName}`).join(', ');
                }
                const totalItems = order.items ? order.items.reduce((s, i) => s + i.quantity, 0) : 0;
                
                return (
                  <tr key={order.id} className="border-t border-gray-200 bg-white">
                    <td className="px-4 py-4 font-semibold text-gray-900">{order.orderNumber}</td>
                    <td className="px-4 py-4 text-gray-700 text-xs uppercase tracking-wider truncate max-w-[200px]" title={itemsSummary}>
                      {itemsSummary}
                      {order.designRequests && order.designRequests.length > 0 && order.designRequests.some(dr => {
                        if (!dr.deadline) return false;
                        const deadlineDate = new Date(dr.deadline);
                        const today = new Date();
                        // Reset time to 00:00:00 for fair comparison
                        deadlineDate.setHours(23, 59, 59, 999); 
                        return today > deadlineDate && !['SHIPPED', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'RETURNED'].includes(order.status);
                      }) && (
                        <div className="mt-1">
                          <span className="inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold bg-red-600 text-white animate-pulse shadow-sm">
                            OVERDUE / TERLAMBAT
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-4 text-gray-700 text-xs">
                      <div className="font-semibold">{order.customerName || 'Guest'}</div>
                      <div className="text-gray-400">{order.customerEmail || '—'}</div>
                    </td>
                    <td className="px-4 py-4 text-gray-700">{totalItems}</td>
                    <td className="px-4 py-4 text-gray-700 font-semibold">
                      {order.totalAmount ? `Rp ${Number(order.totalAmount).toLocaleString('id-ID')}` : '—'}
                    </td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${order.status === 'PENDING' ? 'bg-yellow-100 text-yellow-800' : order.status === 'CONFIRMED' ? 'bg-blue-100 text-blue-800' : order.status === 'SHIPPED' ? 'bg-sky-100 text-sky-800' : order.status === 'DELIVERED' ? 'bg-green-100 text-green-800' : order.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="px-4 py-4">{getActionButtons(order)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
