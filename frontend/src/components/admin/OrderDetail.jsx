              import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { computeOrderFinancials, computeSablonItemBreakdown } from '../../utils/orderTotals';
import { FiArrowLeft, FiMapPin, FiCreditCard, FiPackage, FiTruck, FiClock, FiFileText, FiCheckCircle, FiAlertCircle, FiUpload, FiX } from 'react-icons/fi';
import { toast } from 'react-toastify';

export default function OrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updateLoading, setUpdateLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [actualWeight, setActualWeight] = useState(250);
  const [pickupLoading, setPickupLoading] = useState(false);
  const [pelunasanLoading, setPelunasanLoading] = useState(false);

  // Manual Bank Transfer Verification Modal states
  const [manualPayOpen, setManualPayOpen] = useState(false);
  const [manualPayType, setManualPayType] = useState('FULL');
  const [manualPayAmount, setManualPayAmount] = useState('');
  const [manualPayBank, setManualPayBank] = useState('BCA');
  const [manualPayDeliveryType, setManualPayDeliveryType] = useState('PICKUP');
  const [manualPayCourier, setManualPayCourier] = useState('JNE - Trucking (JTR)');
  const [manualPayShippingCost, setManualPayShippingCost] = useState('0');
  const [manualPayNotes, setManualPayNotes] = useState('');
  const [manualPayReceiptUrl, setManualPayReceiptUrl] = useState('');
  const [manualPayUploading, setManualPayUploading] = useState(false);
  const [manualPaySubmitting, setManualPaySubmitting] = useState(false);

  // Manual Tracking / Ekspedisi Modal states (untuk pesanan partai besar / tanpa Biteship)
  const [manualTrackOpen, setManualTrackOpen] = useState(false);
  const [manualTrackCarrier, setManualTrackCarrier] = useState('');
  const [manualTrackNumber, setManualTrackNumber] = useState('');
  const [manualTrackNotes, setManualTrackNotes] = useState('');
  const [manualTrackShipMode, setManualTrackShipMode] = useState('MANUAL_TRANSFER'); // 'MANUAL_TRANSFER' | 'DFOD' | 'ALREADY_PAID'
  const [manualTrackShipCost, setManualTrackShipCost] = useState('');
  const [manualTrackShipBank, setManualTrackShipBank] = useState('BCA');
  const [manualTrackShipReceipt, setManualTrackShipReceipt] = useState('');
  const [manualTrackUploading, setManualTrackUploading] = useState(false);
  const [manualTrackSubmitting, setManualTrackSubmitting] = useState(false);

  useEffect(() => {
    fetchOrderDetail();
  }, [id]);

  const fetchOrderDetail = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/admin/orders/${id}`);
      const orderData = res.data.data;
      setOrder(orderData);
      setStatus(orderData.status);
      if (orderData.calculatedWeight) {
        setActualWeight(orderData.calculatedWeight);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat detail pesanan');
    } finally {
      setLoading(false);
    }
  };

  const openManualPayModal = (defaultType) => {
    const f = computeOrderFinancials(order);
    const chosenType =
      defaultType || (order?.status === 'WAITING_FINAL_PAYMENT' ? 'FINAL' : 'FULL');
    setManualPayType(chosenType);
    if (chosenType === 'DP') {
      setManualPayAmount(String(Math.floor((f.subtotal || 0) * 0.5)));
    } else if (chosenType === 'FINAL') {
      setManualPayAmount(String(f.remainingBalance || Math.ceil((f.subtotal || 0) * 0.5) + (f.shippingCost || 0)));
    } else {
      setManualPayAmount(String(f.grandTotal || (f.subtotal || 0) + (f.shippingCost || 0)));
    }
    setManualPayBank('BCA');
    setManualPayDeliveryType(order?.deliveryType === 'PICKUP' ? 'PICKUP' : (order?.shippingCourier ? 'SHIPPING' : 'PICKUP'));
    setManualPayCourier(order?.shippingCourier || 'JNE - Trucking (JTR)');
    setManualPayShippingCost(String(order?.shippingCost || 0));
    setManualPayNotes('');
    setManualPayReceiptUrl('');
    setManualPayOpen(true);
  };

  const handleUploadShipReceipt = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setManualTrackUploading(true);
      const formData = new FormData();
      formData.append('image', file);
      const res = await api.post('/uploads', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const url = res.data?.data?.url || res.data?.url;
      if (!url) throw new Error('URL bukti transfer ongkir tidak ditemukan');
      setManualTrackShipReceipt(url);
      toast.success('Bukti transfer ongkir berhasil diunggah!');
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Gagal mengunggah bukti transfer ongkir');
    } finally {
      setManualTrackUploading(false);
    }
  };

  const handleSubmitManualTracking = async (e) => {
    e.preventDefault();
    if (!manualTrackCarrier.trim() || !manualTrackNumber.trim()) {
      toast.error('Nama kurir/ekspedisi dan nomor resi wajib diisi!');
      return;
    }
    const needShippingPay = Number(order?.shippingCost || 0) <= 0;
    if (needShippingPay && manualTrackShipMode === 'MANUAL_TRANSFER') {
      if (!manualTrackShipCost || Number(manualTrackShipCost) <= 0) {
        toast.error('Nominal biaya ongkir wajib diisi!');
        return;
      }
      if (!manualTrackShipReceipt) {
        toast.error('Foto bukti transfer ongkir wajib diunggah!');
        return;
      }
    }
    try {
      setManualTrackSubmitting(true);
      await api.put(`/admin/orders/${id}/tracking`, {
        carrier: manualTrackCarrier.trim(),
        trackingNumber: manualTrackNumber.trim(),
        notes: manualTrackNotes.trim() || 'Pengiriman via ekspedisi manual',
        markAsShipped: true,
        shippingPaymentMode: needShippingPay ? manualTrackShipMode : 'ALREADY_PAID',
        shippingCost: needShippingPay && manualTrackShipMode === 'MANUAL_TRANSFER' ? Number(manualTrackShipCost) : undefined,
        shippingBankName: manualTrackShipBank,
        shippingReceiptUrl: manualTrackShipReceipt || undefined,
      });
      toast.success('Nomor resi & status ongkir tersimpan, pesanan menjadi SHIPPED!');
      setManualTrackOpen(false);
      await fetchOrderDetail();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan nomor resi manual');
    } finally {
      setManualTrackSubmitting(false);
    }
  };

  const handleUploadManualReceipt = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setManualPayUploading(true);
      const formData = new FormData();
      formData.append('image', file);
      const res = await api.post('/uploads', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const url = res.data?.data?.url || res.data?.url;
      if (!url) throw new Error('URL bukti transfer tidak ditemukan');
      setManualPayReceiptUrl(url);
      toast.success('Bukti transfer berhasil diunggah!');
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Gagal mengunggah bukti transfer');
    } finally {
      setManualPayUploading(false);
    }
  };

  const handleSubmitManualPayment = async (e) => {
    e.preventDefault();
    if (!manualPayReceiptUrl) {
      toast.error('Wajib mengunggah foto bukti transfer terlebih dahulu!');
      return;
    }
    if (!manualPayAmount || Number(manualPayAmount) <= 0) {
      toast.error('Nominal pembayaran tidak valid');
      return;
    }
    try {
      setManualPaySubmitting(true);
      const res = await api.post(`/admin/orders/${id}/manual-payment`, {
        paymentType: manualPayType,
        amount: Number(manualPayAmount),
        bankName: manualPayBank,
        receiptUrl: manualPayReceiptUrl,
        notes: manualPayNotes,
        deliveryType: manualPayDeliveryType,
        shippingCourier: manualPayDeliveryType === 'SHIPPING' ? manualPayCourier : 'Ambil di Toko',
        shippingCost: manualPayDeliveryType === 'SHIPPING' ? Number(manualPayShippingCost || 0) : 0,
      });
      toast.success(res.data?.message || 'Transfer manual diverifikasi!');
      setManualPayOpen(false);
      await fetchOrderDetail();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal mencatat pembayaran manual');
    } finally {
      setManualPaySubmitting(false);
    }
  };

  const handleUpdateStatus = async () => {
    // Jika Admin memilih IN_PRODUCTION atau PROCESSING pada order yang BELUM dibayar,
    // paksa buka modal Verifikasi Bukti Transfer Manual agar tidak bisa bypass pembayaran!
    const hasCompletedPay =
      (order?.payment && order.payment.status === 'COMPLETED') ||
      (Array.isArray(order?.payments) && order.payments.some((p) => p.status === 'COMPLETED')) ||
      Number(order?.totalPaid || 0) > 0;

    if (
      order?.status === 'CONFIRMED' &&
      ['IN_PRODUCTION', 'PROCESSING'].includes(status) &&
      !hasCompletedPay
    ) {
      toast.info('Pesanan belum memiliki bukti pembayaran. Silakan unggah bukti transfer terlebih dahulu.');
      openManualPayModal('FULL');
      return;
    }

    try {
      setUpdateLoading(true);
      await api.put(`/admin/orders/${id}/status`, { status });
      toast.success('Status pesanan berhasil diupdate!');
      await fetchOrderDetail();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal mengupdate status pesanan');
    } finally {
      setUpdateLoading(false);
    }
  };

  const handleCompletePickup = async () => {
    if (!window.confirm("Pastikan kustomer sudah menerima barang. Lanjutkan?")) return;
    try {
      setUpdateLoading(true);
      await api.put(`/admin/orders/${id}/complete-pickup`);
      toast.success('Pickup selesai! Status menjadi DELIVERED.');
      await fetchOrderDetail();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menyelesaikan pickup');
    } finally {
      setUpdateLoading(false);
    }
  };

  const handleRequestPickup = async () => {
    if (!window.confirm(`Request pickup untuk kurir ${order.shippingCourier}?`)) return;
    try {
      setPickupLoading(true);
      await api.put(`/admin/orders/${id}/pickup`, { actualWeight });
      toast.success('Pickup kurir berhasil diminta!');
      await fetchOrderDetail();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal request pickup kurir');
    } finally {
      setPickupLoading(false);
    }
  };

  const handleRequestPelunasan = async () => {
    if (!window.confirm("Buat dan kirim tagihan pelunasan (50% sisa) via WhatsApp sekarang?")) return;
    try {
      setPelunasanLoading(true);
      const res = await api.post(`/orders/custom-sablon/${id}/pelunasan`);
      toast.success(res.data.message || 'Tagihan pelunasan berhasil dikirim!');
      await fetchOrderDetail();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal mengirim tagihan pelunasan');
    } finally {
      setPelunasanLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="bg-red-50 text-red-600 p-6 rounded-xl border border-red-100 flex flex-col items-center">
        <p className="font-medium text-lg mb-4">{error || 'Pesanan tidak ditemukan'}</p>
        <button onClick={() => navigate('/admin/orders')} className="text-blue-600 hover:underline flex items-center gap-2">
          <FiArrowLeft /> Kembali ke Daftar Pesanan
        </button>
      </div>
    );
  }

  const statusColors = {
    PENDING: 'bg-yellow-100 text-yellow-800',
    CONFIRMED: 'bg-blue-100 text-blue-800',
    PROCESSING: 'bg-purple-100 text-purple-800',
    SHIPPED: 'bg-indigo-100 text-indigo-800',
    DELIVERED: 'bg-green-100 text-green-800',
    COMPLETED: 'bg-emerald-100 text-emerald-800',
    CANCELLED: 'bg-gray-100 text-gray-800',
    ON_HOLD: 'bg-orange-100 text-orange-800',
    REFUND_REQUESTED: 'bg-red-100 text-red-800',
    REFUNDED: 'bg-teal-100 text-teal-800',
    RETURNED: 'bg-rose-100 text-rose-800',
    READY_TO_SHIP: 'bg-cyan-100 text-cyan-800'
  };

  let deliveryAddress = {};
  try {
    deliveryAddress = typeof order.deliveryAddress === 'string' 
      ? JSON.parse(order.deliveryAddress) 
      : order.deliveryAddress;
  } catch(e) {}

  const fin = computeOrderFinancials(order);
  const isSablon = fin.isSablon;
  const trueSubtotal = fin.subtotal;
  const shippingCost = fin.shippingCost;
  const tierDiscountAmount = fin.tierDisc;
  const voucherDiscountAmount = fin.voucherDisc;
  const pointsDiscountAmount = fin.pointsDisc;
  const grandTotal = fin.grandTotal;
  const isDpPayment = fin.isDpPayment;
  const totalDibayarDP = fin.dpPaid || fin.totalPaid;
  const sisaTagihan = fin.remainingBalance;

  const isOverdue = order.designRequests?.some(dr => {
    if (!dr.deadline) return false;
    const deadlineDate = new Date(dr.deadline);
    const today = new Date();
    deadlineDate.setHours(23, 59, 59, 999); 
    return today > deadlineDate && !['SHIPPED', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'RETURNED'].includes(order.status);
  });

  return (
    <>
    <div className="space-y-6 max-w-6xl mx-auto pb-12 print:hidden">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <div>
          <div className="flex gap-4">
            <button onClick={() => navigate('/admin/orders')} className="text-gray-500 hover:text-gray-800 mb-2 flex items-center gap-1 text-sm font-medium transition-colors">
              <FiArrowLeft /> Kembali
            </button>
            <button onClick={() => window.print()} className="text-blue-600 hover:text-blue-800 mb-2 flex items-center gap-1 text-sm font-medium transition-colors">
              <FiFileText /> Cetak Struk
            </button>
          </div>
          <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-3">
            Pesanan #{order.orderNumber}
            <span className={`text-xs px-3 py-1 rounded-full font-bold ${statusColors[order.status] || 'bg-gray-100 text-gray-800'}`}>
              {order.status}
            </span>
            {order.deliveryType === 'PICKUP' && (
              <span className="text-xs px-3 py-1 rounded-full font-bold bg-amber-100 text-amber-800 border border-amber-200 flex items-center gap-1">
                🏪 Ambil di Toko
              </span>
            )}
            {order.deliveryType === 'SHIPPING' && (
              <span className="text-xs px-3 py-1 rounded-full font-bold bg-blue-100 text-blue-800 border border-blue-200 flex items-center gap-1">
                🚚 Kirim via Kurir
              </span>
            )}
          </h2>
          <p className="text-gray-500 text-sm mt-1 flex items-center gap-2">
            <FiClock /> Dibuat pada {new Date(order.createdAt).toLocaleString('id-ID')}
          </p>
          {order.trackingNumber && (
            <p className="text-blue-600 font-medium text-sm mt-2 flex items-center gap-2 bg-blue-50 w-fit px-3 py-1.5 rounded-lg border border-blue-100">
              <FiTruck /> No. Resi ({order.shippingCourier || 'Kurir'}): {order.trackingNumber}
            </p>
          )}
        </div>

        <div className="flex items-center gap-3 bg-gray-50 p-2 rounded-xl border border-gray-200">
          <select 
            value={status} 
            onChange={(e) => setStatus(e.target.value)}
            className="bg-white border border-gray-300 text-gray-700 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2"
          >
            <option value={order.status}>{order.status} (Saat Ini)</option>
            {[
              { value: 'PENDING', label: 'PENDING' },
              { value: 'CONFIRMED', label: 'CONFIRMED (Manual Pay)' },
              { value: 'PAID_WAITING_APPROVAL', label: 'PAID_WAITING_APPROVAL (Xendit)' },
              { value: 'PROCESSING', label: 'PROCESSING (Retail)' },
              { value: 'IN_PRODUCTION', label: 'IN_PRODUCTION (Sablon)' },
              { value: 'WAITING_FINAL_PAYMENT', label: 'WAITING_FINAL_PAYMENT (Sablon)' },
              { value: 'READY_TO_SHIP', label: 'READY_TO_SHIP (Siap Diambil/Kirim)' },
              { value: 'SHIPPED', label: 'SHIPPED' },
              { value: 'DELIVERED', label: 'DELIVERED' },
              { value: 'COMPLETED', label: 'COMPLETED' },
              { value: 'CANCELLED', label: 'CANCELLED' },
              { value: 'ON_HOLD', label: 'ON_HOLD' },
              { value: 'REFUND_REQUESTED', label: 'REFUND_REQUESTED' },
              { value: 'REFUNDED', label: 'REFUNDED' },
              { value: 'RETURNED', label: 'RETURNED' },
            ].map(opt => {
              const allowed = {
                PENDING: ['PAID_WAITING_APPROVAL', 'CONFIRMED', 'CANCELLED'],
                CONFIRMED: isSablon ? ['IN_PRODUCTION', 'CANCELLED', 'REFUND_REQUESTED'] : ['PROCESSING', 'CANCELLED', 'REFUND_REQUESTED'],
                PAID_WAITING_APPROVAL: isSablon ? ['IN_PRODUCTION', 'CANCELLED', 'REFUND_REQUESTED'] : ['PROCESSING', 'CANCELLED', 'REFUND_REQUESTED'],
                IN_PRODUCTION: isDpPayment ? ['WAITING_FINAL_PAYMENT', 'CANCELLED', 'ON_HOLD'] : ['READY_TO_SHIP', 'CANCELLED', 'ON_HOLD'],
                WAITING_FINAL_PAYMENT: ['READY_TO_SHIP', 'CANCELLED', 'ABANDONED', 'ON_HOLD'],
                PROCESSING: ['READY_TO_SHIP', 'READY_FOR_DELIVERY', 'FAILED'],
                READY_TO_SHIP: ['SHIPPED', 'DELIVERED', 'FAILED'],
                READY_FOR_DELIVERY: isSablon ? ['SHIPPED', 'DELIVERED', 'FAILED', 'ON_HOLD'] : ['SHIPPED', 'DELIVERED', 'FAILED'],
                SHIPPED: ['DELIVERED', 'COMPLETED', 'FAILED', 'RETURNED'],
                DELIVERED: ['COMPLETED', 'RETURNED'],
                COMPLETED: [],
                CANCELLED: [],
                ABANDONED: [],
                FAILED: ['PROCESSING', 'CANCELLED'],
                ON_HOLD: isSablon ? ['IN_PRODUCTION', 'READY_FOR_DELIVERY', 'SHIPPED', 'CANCELLED', 'WAITING_FINAL_PAYMENT'] : ['PROCESSING', 'READY_FOR_DELIVERY', 'SHIPPED', 'CANCELLED'],
                REFUND_REQUESTED: ['REFUNDED', 'CONFIRMED'],
                REFUNDED: [],
                RETURNED: []
              }[order.status] || [];

              if (allowed.includes(opt.value)) {
                return <option key={opt.value} value={opt.value}>{opt.label}</option>;
              }
              return null;
            })}
          </select>
          <button 
            onClick={handleUpdateStatus}
            disabled={updateLoading || status === order.status}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
          >
            {updateLoading ? 'Update...' : 'Update Status'}
          </button>

          {((order.status === 'CONFIRMED' && fin.totalPaid <= 0) || order.status === 'WAITING_FINAL_PAYMENT') && (
            <button
              type="button"
              onClick={() => openManualPayModal(order.status === 'WAITING_FINAL_PAYMENT' ? 'FINAL' : 'FULL')}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 shadow-sm"
              title="Catat pembayaran transfer rekening langsung (wajib lampirkan bukti transfer)"
            >
              <FiUpload /> {order.status === 'WAITING_FINAL_PAYMENT' ? 'Catat Pelunasan Manual' : 'Catat Transfer Manual'}
            </button>
          )}
          
          {order.orderNumber?.startsWith('SAB-') && order.status === 'WAITING_FINAL_PAYMENT' && order.paymentOption === 'DP_50' && (
              <button
                onClick={handleRequestPelunasan}
                disabled={pelunasanLoading}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors ml-4 flex items-center gap-2"
              >
                <FiCreditCard /> {pelunasanLoading ? 'Memproses...' : 'Kirim Tagihan Pelunasan'}
              </button>
            )}

          {order.deliveryType === 'PICKUP' && order.status === 'READY_TO_SHIP' && (
            <button
              onClick={handleCompletePickup}
              disabled={updateLoading}
              className="bg-amber-500 hover:bg-amber-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              <FiCheckCircle /> Serahkan Barang
            </button>
          )}

          {order.deliveryType === 'SHIPPING' && order.status === 'READY_TO_SHIP' && !order.trackingNumber && (
            <div className="flex flex-wrap items-center gap-2 ml-2 pl-3 border-l border-gray-300">
              {order.shippingCourier ? (
                <>
                  <input 
                    type="number" 
                    value={actualWeight}
                    onChange={(e) => setActualWeight(e.target.value)}
                    placeholder="Berat (gram)"
                    className="w-24 bg-white border border-gray-300 text-gray-700 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2"
                  />
                  <span className="text-xs text-gray-500">gram</span>
                  <button
                    onClick={handleRequestPickup}
                    disabled={pickupLoading}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 flex items-center gap-1.5"
                  >
                    <FiTruck /> {pickupLoading ? 'Requesting...' : 'Request Pickup Kurir'}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleCompletePickup}
                  disabled={updateLoading}
                  className="bg-amber-500 hover:bg-amber-600 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 flex items-center gap-1.5"
                  title="Selesaikan sebagai ambil di toko jika customer mengambil langsung"
                >
                  <FiCheckCircle /> Serahkan di Toko
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setManualTrackCarrier(order.shippingCourier || 'JNE - Trucking (JTR)');
                  setManualTrackNumber('');
                  setManualTrackNotes('');
                  setManualTrackShipMode(Number(order.shippingCost || 0) > 0 ? 'ALREADY_PAID' : 'MANUAL_TRANSFER');
                  setManualTrackShipCost('');
                  setManualTrackShipBank('BCA');
                  setManualTrackShipReceipt('');
                  setManualTrackOpen(true);
                }}
                className="bg-slate-800 hover:bg-slate-900 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5"
                title="Input nomor resi manual (untuk ekspedisi kargo/partai besar di luar Biteship)"
              >
                <FiPackage /> Input Resi Manual
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Biteship Pickup Workflow Helper Banner */}
      {order.deliveryType === 'SHIPPING' && ['PROCESSING', 'IN_PRODUCTION'].includes(order.status) && !order.trackingNumber && (
        <div className="bg-blue-50/80 text-blue-900 px-5 py-4 rounded-2xl border border-blue-100 flex items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3 text-sm">
            <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0">
              <FiTruck className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-blue-900">Panduan Pengiriman Kurir ({order.shippingCourier || 'Biteship'})</p>
              <p className="text-xs text-blue-700 mt-0.5">
                Setelah produk selesai dikemas/diproduksi, ubah status pesanan ke <strong>READY_TO_SHIP</strong> pada pilihan di atas untuk memunculkan input berat paket dan tombol <strong>Request Pickup Kurir (Biteship)</strong>.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Overdue Banner */}
      {isOverdue && (
        <div className="bg-red-50 text-red-900 p-6 rounded-2xl border border-red-200 mt-6 shadow-sm animate-pulse">
          <div className="flex items-start gap-4">
            <div className="text-red-500 mt-1">
              <FiAlertCircle className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-lg mb-1">PESANAN TERLAMBAT (OVERDUE)</h3>
              <p className="text-sm font-medium">
                Pesanan ini sudah melewati batas waktu deadline yang ditentukan! Segera proses pesanan ini atau hubungi kustomer untuk konfirmasi keterlambatan.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Refund Request Banner */}
      {order.status === 'REFUND_REQUESTED' && (
        <div className="bg-red-50 text-red-900 p-6 rounded-2xl border border-red-200 mt-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="text-red-500 mt-1">
              <FiAlertCircle className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-lg mb-1">Permintaan Refund / Pembatalan</h3>
              <p className="text-sm mb-4">
                Kustomer telah mengajukan pembatalan pesanan ini. Alasan: <strong className="bg-red-100 px-2 py-0.5 rounded">{order.cancelReason || 'Tidak ada alasan.'}</strong>
              </p>
              
              {/* Parse and display JSON bank details if exists */}
              {(() => {
                let parsedBank = null;
                if (typeof order.refundDetails === 'string') {
                  try {
                    parsedBank = JSON.parse(order.refundDetails);
                  } catch (e) { console.error('Failed parsing refundDetails', e); }
                } else if (order.refundDetails && typeof order.refundDetails === 'object') {
                  parsedBank = order.refundDetails;
                }

                if (parsedBank) {
                  return (
                    <div className="bg-white p-4 rounded-xl border border-red-100 mb-5 shadow-sm">
                      <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3">Detail Rekening Tujuan Transfer:</h4>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                        <div>
                          <p className="text-gray-500 text-xs mb-1">Bank / E-Wallet</p>
                          <p className="font-semibold text-gray-900">{parsedBank.bankName}</p>
                        </div>
                        <div>
                          <p className="text-gray-500 text-xs mb-1">Nomor Rekening</p>
                          <div className="flex items-center gap-2">
                            <p className="font-bold font-mono text-blue-600 bg-blue-50 px-2 py-1 rounded select-all">{parsedBank.accountNumber}</p>
                          </div>
                        </div>
                        <div>
                          <p className="text-gray-500 text-xs mb-1">Atas Nama</p>
                          <p className="font-semibold text-gray-900">{parsedBank.accountName}</p>
                        </div>
                      </div>
                    </div>
                  );
                }
                return null;
              })()}

              <div className="flex gap-3">
                <button
                  onClick={async () => {
                    if (window.confirm('Setujui refund dan batalkan pesanan ini?')) {
                      setStatus('REFUNDED');
                      await api.put(`/admin/orders/${id}/status`, { status: 'REFUNDED' });
                      fetchOrderDetail();
                    }
                  }}
                  className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                >
                  Setujui Refund
                </button>
                <button
                  onClick={async () => {
                    if (window.confirm('Tolak permintaan refund dan kembalikan pesanan ke status CONFIRMED?')) {
                      setStatus('CONFIRMED');
                      await api.put(`/admin/orders/${id}/status`, { status: 'CONFIRMED' });
                      fetchOrderDetail();
                    }
                  }}
                  className="bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                >
                  Tolak Refund
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
        {/* Left Column - Order Items */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-5 border-b border-gray-100 bg-gray-50/50 flex items-center gap-2">
              <FiPackage className="text-blue-600" />
              <h3 className="font-bold text-gray-800">Daftar Produk</h3>
            </div>
            <div className="p-5 space-y-4">
              {/* Retail Items */}
              {order.items?.map((item) => {
                const itemName = item.product?.productName || 'Produk Dihapus';
                const itemImg = item.variant?.imageUrl || item.product?.imageUrl;
                
                return (
                <div key={item.id} className="flex gap-4 p-4 rounded-xl border border-gray-100 hover:bg-gray-50 transition-colors">
                  <div className="w-20 h-20 bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden flex-shrink-0">
                    {itemImg ? (
                      <img src={itemImg} alt="Product" className="w-full h-full object-cover" />
                    ) : (
                      <FiPackage className="text-gray-400 text-2xl" />
                    )}
                  </div>
                  <div className="flex-1 flex flex-col justify-between">
                    <div>
                      <h4 className="font-bold text-gray-800">{itemName}</h4>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Varian: {item.variant ? item.variant.variantName : 'All Size / Standar'} • Berat: {item.unitWeightGram || item.product?.weight_gram || 250}g / pcs
                      </p>
                    </div>
                    <div className="flex justify-between items-center mt-2">
                      <p className="text-sm font-medium text-gray-600">
                        Rp {item.unitPrice?.toLocaleString('id-ID')} <span className="text-gray-400 font-normal">x {item.quantity}</span>
                      </p>
                      <p className="font-bold text-gray-800">Rp {item.subtotal?.toLocaleString('id-ID')}</p>
                    </div>
                  </div>
                </div>
              )})}

              {/* Sablon Custom Items */}
              {order.designRequests?.map((sablonData) => {
                const itemName = `Custom Sablon - ${sablonData.designTitle}`;
                const itemImg = sablonData.mockupPreviewUrl || sablonData.designFileUrl;
                
                let calculatedQty = sablonData.quantity || 1;
                if (sablonData.sizeBreakdown) {
                  try {
                    const parsed = typeof sablonData.sizeBreakdown === 'object' ? sablonData.sizeBreakdown : JSON.parse(sablonData.sizeBreakdown);
                    const sum = Object.values(parsed).reduce((acc, val) => acc + (parseInt(val) || 0), 0);
                    if (sum > 0) calculatedQty = sum;
                  } catch(e) {
                    if (typeof sablonData.sizeBreakdown === 'string') {
                      const matches = sablonData.sizeBreakdown.match(/\d+/g);
                      if (matches) {
                        const sum = matches.reduce((acc, val) => acc + parseInt(val), 0);
                        if (sum > 0) calculatedQty = sum;
                      }
                    }
                  }
                }

                return (
                <div key={sablonData.id} className="flex gap-4 p-4 rounded-xl border border-blue-50 bg-blue-50/10 hover:bg-blue-50/30 transition-colors">
                  <div className="w-20 h-20 bg-gray-100 rounded-lg flex items-center justify-center overflow-hidden flex-shrink-0 border border-blue-100">
                    {itemImg ? (
                      <img src={itemImg} alt="Sablon Design" className="w-full h-full object-cover" />
                    ) : (
                      <FiPackage className="text-gray-400 text-2xl" />
                    )}
                  </div>
                  <div className="flex-1 flex flex-col justify-between">
                    <div>
                      <h4 className="font-bold text-gray-800">{itemName}</h4>
                      <p className="text-xs text-blue-600 mt-1">Design Request ID: {sablonData.id.slice(0, 8)}</p>
                      <div className="mt-2 text-xs text-gray-500 space-y-0.5 bg-white p-2 rounded-md border border-blue-100">
                        {sablonData.printTechnique && <p><span className="font-medium text-gray-600">Teknik:</span> {sablonData.printTechnique}</p>}
                        {sablonData.printPosition && <p><span className="font-medium text-gray-600">Posisi:</span> {sablonData.printPosition}</p>}
                        {sablonData.printSize && <p><span className="font-medium text-gray-600">Ukuran Sablon:</span> {sablonData.printSize}</p>}
                        {sablonData.colorPreferences && <p><span className="font-medium text-gray-600">Warna Produk:</span> {sablonData.colorPreferences}</p>}
                        {sablonData.sizeBreakdown && (
                          <p><span className="font-medium text-gray-600">Ukuran Baju/Tas:</span> {
                            (() => {
                              if (typeof sablonData.sizeBreakdown === 'object') {
                                return Object.entries(sablonData.sizeBreakdown).filter(([_,v]) => parseInt(v) > 0).map(([k,v]) => `${k}: ${v}`).join(', ');
                              }
                              try {
                                const parsed = JSON.parse(sablonData.sizeBreakdown);
                                return Object.entries(parsed).filter(([_,v]) => parseInt(v) > 0).map(([k,v]) => `${k}: ${v}`).join(', ');
                              } catch (e) {
                                return String(sablonData.sizeBreakdown);
                              }
                            })()
                          }</p>
                        )}
                        {sablonData.estimatedPrice && (() => {
                          const br = computeSablonItemBreakdown(sablonData);
                          if (!br) return null;
                          return (
                            <div className="mt-2 pt-2 border-t border-blue-100 space-y-0.5 text-[11px]">
                              <p className="font-bold text-blue-700">
                                Harga Final: Rp {br.unitTotal.toLocaleString('id-ID')} / pcs (Total Rp {br.total.toLocaleString('id-ID')})
                              </p>
                              {br.hasBreakdown && (
                                <>
                                  <p className="flex justify-between gap-2 text-gray-600">
                                    <span>• Bahan ({sablonData.productName || 'Produk'}): Rp {br.baseUnit.toLocaleString('id-ID')}/pcs × {br.qty}</span>
                                    <span className="font-medium text-gray-800">Rp {br.baseSubtotal.toLocaleString('id-ID')}</span>
                                  </p>
                                  <p className="flex justify-between gap-2 text-gray-600">
                                    <span>
                                      • Sablon ({sablonData.printTechnique || 'Custom'}
                                      {sablonData.numberOfColors ? ` - ${sablonData.numberOfColors} Warna` : ''}): Rp {br.sablonUnit.toLocaleString('id-ID')}/pcs × {br.qty}
                                    </span>
                                    <span className="font-medium text-gray-800">Rp {br.sablonSubtotal.toLocaleString('id-ID')}</span>
                                  </p>
                                </>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                    <div className="flex justify-between items-center mt-2">
                      <p className="text-sm font-medium text-gray-600">
                         {calculatedQty} pcs
                      </p>
                      <p className="font-bold text-gray-800">
                        {sablonData.status === 'APPROVED' ? 'Disetujui' : 
                         sablonData.status === 'REJECTED' ? 'Ditolak' : 
                         sablonData.status === 'SUBMITTED' ? 'Menunggu Review' : 
                         sablonData.status}
                      </p>
                    </div>
                  </div>
                </div>
              )})}
            </div>
            <div className="p-5 border-t border-gray-100 bg-gray-50 flex flex-col gap-3">
              <div className="flex justify-between items-center text-sm text-gray-600">
                <span>Subtotal Produk</span>
                <span className="font-medium text-gray-800">Rp {trueSubtotal.toLocaleString('id-ID')}</span>
              </div>

              {tierDiscountAmount > 0 && (
                <div className="flex justify-between items-center text-sm text-emerald-600 font-medium">
                  <span className="flex items-center gap-2">
                    Diskon Tier Member {order.tierDiscountPercentage ? `(${order.tierDiscountPercentage}%)` : ''}
                    <span className="text-[10px] px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full font-bold uppercase tracking-wider">
                      CRM Benefit
                    </span>
                  </span>
                  <span>- Rp {tierDiscountAmount.toLocaleString('id-ID')}</span>
                </div>
              )}

              {voucherDiscountAmount > 0 && (
                <div className="flex justify-between items-center text-sm text-blue-600 font-medium">
                  <span className="flex items-center gap-2">
                    Diskon Voucher
                    {order.voucherCode && (
                      <span className="text-[10px] px-2 py-0.5 bg-blue-100 text-blue-800 rounded font-mono font-bold uppercase">
                        {order.voucherCode}
                      </span>
                    )}
                  </span>
                  <span>- Rp {voucherDiscountAmount.toLocaleString('id-ID')}</span>
                </div>
              )}

              {pointsDiscountAmount > 0 && (
                <div className="flex justify-between items-center text-sm text-amber-700 font-medium">
                  <span>Diskon Poin Loyalti (Aria Points{fin.pointsDiscPercent > 0 ? ` ${fin.pointsDiscPercent}%` : ''})</span>
                  <span>- Rp {pointsDiscountAmount.toLocaleString('id-ID')}</span>
                </div>
              )}

              <div className="flex justify-between items-center text-sm text-gray-600">
                <span className="flex flex-col">
                  <span>Ongkos Kirim ({order.shippingCourier || 'Manual/Pickup'})</span>
                  {order.calculatedWeight > 0 && order.deliveryType !== 'PICKUP' && (
                    <span className="text-[11px] text-gray-400">
                      Total Berat Rumus: {order.calculatedWeight}g (Produk {order.itemsBaseWeight || 250}g + Kemasan {order.packagingBuffer === 250 ? 'Kardus 250g' : 'Polymailer 50g'})
                    </span>
                  )}
                </span>
                <span className="font-medium text-gray-800">Rp {shippingCost.toLocaleString('id-ID')}</span>
              </div>
              
              <div className="flex justify-between items-center text-lg font-bold text-gray-800 pt-3 border-t border-gray-200">
                <span className="flex items-center gap-2">
                  Total Tagihan
                  {isDpPayment && (
                    <span className="text-xs px-2 py-1 bg-amber-100 text-amber-800 rounded-md border border-amber-200">PEMBAYARAN: DP 50%</span>
                  )}
                  {order.payment && order.payment.paymentType === 'FULL' && order.designRequests?.length > 0 && (
                    <span className="text-xs px-2 py-1 bg-blue-100 text-blue-800 rounded-md border border-blue-200">PELUNASAN SABLON</span>
                  )}
                </span>
                <span className="text-blue-700">Rp {grandTotal.toLocaleString('id-ID')}</span>
              </div>
              
              {isDpPayment && (
                <div className="mt-2 pt-3 border-t border-gray-200 space-y-2 bg-white p-3 rounded-lg border">
                  <div className="flex justify-between items-center text-sm text-gray-600">
                    <span>Telah Dibayar (DP)</span>
                    <span className="text-green-600 font-bold">- Rp {totalDibayarDP.toLocaleString('id-ID')}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm font-bold text-gray-800 pt-1 border-t border-gray-100">
                    <span>Sisa Tagihan Berikutnya</span>
                    <span className="text-red-600">Rp {sisaTagihan.toLocaleString('id-ID')}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Order Status History (Audit Trail) */}
          {order.statusHistory && order.statusHistory.length > 0 && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-5 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FiClock className="text-blue-600" />
                  <h3 className="font-bold text-gray-800">Riwayat Status Pesanan (Audit Trail)</h3>
                </div>
                <span className="text-xs text-gray-400 font-medium">{order.statusHistory.length} aktivitas</span>
              </div>
              <div className="p-5">
                <div className="space-y-4 relative before:absolute before:top-2 before:bottom-2 before:left-[7px] before:w-[2px] before:bg-gray-100">
                  {order.statusHistory.map((hist, idx) => (
                    <div key={idx} className="flex items-start gap-4 relative pl-6">
                      <span
                        className={`w-4 h-4 rounded-full absolute left-0 top-1 border-2 ${
                          idx === 0 ? 'bg-blue-600 border-blue-600' : 'bg-white border-gray-300'
                        }`}
                      />
                      <div className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-1 bg-gray-50/70 px-3.5 py-2.5 rounded-xl border border-gray-100">
                        <div>
                          <span
                            className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full mr-2 ${
                              statusColors[hist.newStatus] || 'bg-gray-100 text-gray-800'
                            }`}
                          >
                            {hist.newStatus}
                          </span>
                          <span className="text-xs text-gray-600">{hist.reason || 'Pembaruan status sistem'}</span>
                        </div>
                        <span className="text-xs text-gray-400 whitespace-nowrap">
                          {new Date(hist.createdAt).toLocaleString('id-ID')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column - Customer & Shipping Info */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-5 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FiMapPin className="text-blue-600" />
                <h3 className="font-bold text-gray-800">Alamat Pengiriman</h3>
              </div>
              {order.userId ? (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 uppercase">
                  {order.customer?.tier ? `Member ${order.customer.tier}` : 'Member CRM'}
                </span>
              ) : (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-600 uppercase">
                  Tamu (Guest)
                </span>
              )}
            </div>
            <div className="p-5">
              {deliveryAddress ? (
                <div className="space-y-3 text-sm">
                  <p className="font-bold text-gray-800 text-base capitalize">
                    {deliveryAddress.fullName || [deliveryAddress.firstName, deliveryAddress.lastName].filter(Boolean).join(' ') || order.customer?.fullName || 'Kustomer'}
                  </p>
                  <p className="text-gray-600 break-words">{deliveryAddress.addressLine1 || deliveryAddress.address}</p>
                  <p className="text-gray-600">{deliveryAddress.city}, {deliveryAddress.postalCode}</p>
                  <div className="pt-3 mt-3 border-t border-gray-100 space-y-1.5">
                    <p className="text-gray-600"><span className="text-gray-400 inline-block w-16">Email:</span> {deliveryAddress.email || order.customer?.email || '-'}</p>
                    <p className="text-gray-600"><span className="text-gray-400 inline-block w-16">Telepon:</span> {deliveryAddress.phone || order.customer?.phone || '-'}</p>
                  </div>
                  {(deliveryAddress.phone || order.customer?.phone) && (
                    <div className="pt-3">
                      <a
                        href={`https://wa.me/${String(deliveryAddress.phone || order.customer?.phone)
                          .replace(/[^0-9]/g, '')
                          .replace(/^0/, '62')}?text=${encodeURIComponent(
                          `Halo Kak ${deliveryAddress.fullName || order.customer?.fullName || ''}, kami dari Admin Arianation ingin menginformasikan terkait pesanan #${order.orderNumber}.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2"
                      >
                        Hubungi Kustomer via WhatsApp
                      </a>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-gray-500 text-sm">Informasi alamat tidak tersedia.</p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-5 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FiCreditCard className="text-blue-600" />
                <h3 className="font-bold text-gray-800">Informasi Pembayaran</h3>
              </div>
              {order.payment?.status && (
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                    order.payment.status === 'COMPLETED'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {order.payment.status === 'COMPLETED' ? 'LUNAS' : order.payment.status}
                </span>
              )}
            </div>
            <div className="p-5 space-y-3 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-gray-500">Metode Pembayaran</span>
                <span className="font-bold text-gray-800">{order.paymentMethod || order.payment?.method || '-'}</span>
              </div>

              {order.payment?.amount !== undefined && (
                <div className="flex justify-between items-center">
                  <span className="text-gray-500">Nominal Dibayar</span>
                  <span className="font-bold text-emerald-600">
                    Rp {parseInt(order.payment.amount || grandTotal).toLocaleString('id-ID')}
                  </span>
                </div>
              )}

              {(order.payment?.paidAt || (order.payment?.status === 'COMPLETED' && order.payment?.updatedAt)) && (
                <div className="flex justify-between items-center">
                  <span className="text-gray-500">Waktu Lunas</span>
                  <span className="text-xs font-medium text-gray-700">
                    {new Date(order.payment.paidAt || order.payment.updatedAt).toLocaleString('id-ID')}
                  </span>
                </div>
              )}
              
              {/* Payment Proof rendering if exists (supports receiptUrl & proofUrl) */}
              {order.payment && (order.payment.receiptUrl || order.payment.proofUrl) ? (
                <div className="pt-3 border-t border-gray-100">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-gray-500 text-xs font-semibold">Bukti Transfer Terverifikasi:</span>
                    {order.payment.bankName && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-100">
                        {order.payment.bankName}
                      </span>
                    )}
                  </div>
                  <a
                    href={order.payment.receiptUrl || order.payment.proofUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block w-full h-36 rounded-lg border border-gray-200 overflow-hidden hover:border-blue-500 transition-colors"
                    title="Klik untuk lihat bukti transfer ukuran penuh"
                  >
                    <img
                      src={order.payment.receiptUrl || order.payment.proofUrl}
                      alt="Bukti Transfer"
                      className="w-full h-full object-cover"
                    />
                  </a>
                  {order.payment.notes && (
                    <p className="text-[11px] text-gray-500 mt-1.5 italic">Catatan: {order.payment.notes}</p>
                  )}
                </div>
              ) : order.payment ? (
                (order.paymentMethod === 'XENDIT' || order.payment.method === 'XENDIT') && order.payment.status === 'COMPLETED' ? (
                  <div className="pt-3 border-t border-gray-100 text-emerald-700 bg-emerald-50/60 p-3 rounded-xl border border-emerald-100 flex flex-col gap-1.5">
                    <div className="flex items-center gap-2 font-semibold text-xs">
                      <FiCheckCircle className="flex-shrink-0" /> Lunas terverifikasi otomatis (Xendit)
                    </div>
                    {order.payment.xenditId && (
                      <div className="text-[11px] text-gray-600 font-mono break-all bg-white px-2 py-1 rounded border border-emerald-100">
                        Ref: {order.payment.xenditId}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="pt-3 border-t border-gray-100 text-yellow-600 flex items-center gap-2">
                    <FiClock /> Belum ada bukti pembayaran
                  </div>
                )
              ) : (
                <div className="pt-3 border-t border-gray-100 text-gray-500">
                  Data pembayaran tidak ditemukan.
                </div>
              )}
            </div>
          </div>
          
          {order.notes && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="p-5 border-b border-gray-100 bg-gray-50/50 flex items-center gap-2">
                <FiFileText className="text-blue-600" />
                <h3 className="font-bold text-gray-800">Catatan Pelanggan</h3>
              </div>
              <div className="p-5">
                <p className="text-sm text-gray-600 italic">"{order.notes}"</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>

    {/* Printable Invoice Section */}
    <div className="hidden print:block text-black bg-white p-8 max-w-3xl mx-auto text-sm font-sans">
      <div className="text-center border-b-2 border-black pb-4 mb-4">
        <h1 className="text-2xl font-bold uppercase tracking-widest mb-1">Arianation</h1>
        <p className="text-xs text-gray-600">JL. RAYA KASEMBON, RT 03, RW 01, DSN. SANGGRAHAN, KEC. KASEMBON, KAB. MALANG</p>
        <p className="text-xs text-gray-600">Phone: 085649697970 | Email: arianationid@gmail.com</p>
      </div>

      <div className="flex justify-between items-start mb-6">
        <div>
          <h2 className="font-bold text-lg mb-1">INVOICE</h2>
          <p className="text-sm"><strong>Order ID:</strong> {order.orderNumber}</p>
          <p className="text-sm"><strong>Tanggal:</strong> {new Date(order.createdAt).toLocaleString('id-ID')}</p>
          <p className="text-sm"><strong>Pembayaran:</strong> {order.paymentMethod || 'Transfer'}</p>
        </div>
        <div className="text-right max-w-xs">
          <p className="font-bold">Kepada:</p>
          <p className="text-sm font-semibold uppercase">{deliveryAddress?.firstName || deliveryAddress?.fullName || 'Kustomer'} {deliveryAddress?.lastName || ''}</p>
          <p className="text-sm">{deliveryAddress?.address || deliveryAddress?.addressLine1}</p>
          <p className="text-sm">{deliveryAddress?.city}, {deliveryAddress?.postalCode}</p>
          <p className="text-sm">{deliveryAddress?.phone}</p>
        </div>
      </div>

      <table className="w-full mb-6 border-collapse">
        <thead>
          <tr className="border-b border-black">
            <th className="py-2 text-left w-1/2">Item</th>
            <th className="py-2 text-center">Qty</th>
            <th className="py-2 text-right">Harga</th>
            <th className="py-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
            {/* Print Retail Items */}
            {order.items?.map((item, idx) => {
              return (
                <tr key={idx} className="border-b border-gray-200">
                  <td className="py-2 flex items-start gap-3">
                    <div className="w-12 h-12 bg-gray-50 border border-gray-200 flex-shrink-0 mt-1">
                      <img src={item.variantImage || item.productImage || item.product?.imageUrl || item.variant?.imageUrl || 'https://via.placeholder.com/48'} className="w-full h-full object-cover" alt="product" />
                    </div>
                    <div>
                      <p className="font-semibold uppercase text-xs">{item.productName || item.product?.productName || 'Produk Dihapus'}</p>
                      <p className="text-xs text-gray-600 uppercase">{item.variantName || item.variant?.variantName || ''} {item.color ? `| ${item.color}` : ''}</p>
                    </div>
                  </td>
                  <td className="py-2 text-center text-sm align-top mt-1">{item.quantity}</td>
                  <td className="py-2 text-right text-sm align-top mt-1">Rp {parseInt(item.unitPrice || item.price || 0).toLocaleString('id-ID')}</td>
                  <td className="py-2 text-right text-sm align-top mt-1">Rp {(parseInt(item.unitPrice || item.price || 0) * parseInt(item.quantity || 1)).toLocaleString('id-ID')}</td>
                </tr>
              );
            })}
          {/* Print Sablon Items */}
          {order.designRequests?.map((sablonData, idx) => {
            let calculatedQty = sablonData.quantity || 1;
            if (sablonData.sizeBreakdown) {
              try {
                const parsed = typeof sablonData.sizeBreakdown === 'object' ? sablonData.sizeBreakdown : JSON.parse(sablonData.sizeBreakdown);
                const sum = Object.values(parsed).reduce((acc, val) => acc + (parseInt(val) || 0), 0);
                if (sum > 0) calculatedQty = sum;
              } catch(e) {
                if (typeof sablonData.sizeBreakdown === 'string') {
                  const matches = sablonData.sizeBreakdown.match(/\d+/g);
                  if (matches) {
                    const sum = matches.reduce((acc, val) => acc + parseInt(val), 0);
                    if (sum > 0) calculatedQty = sum;
                  }
                }
              }
            }

            return (
              <tr key={`sablon-${idx}`} className="border-b border-gray-200 bg-gray-50/50">
                <td className="py-2 flex items-start gap-3">
                  <div className="w-12 h-12 bg-white border border-gray-300 flex-shrink-0 mt-1">
                    <img src={sablonData.mockupPreviewUrl || sablonData.designFileUrl || 'https://via.placeholder.com/48'} className="w-full h-full object-cover" alt="product" />
                  </div>
                  <div>
                    <p className="font-semibold uppercase text-xs">Custom Sablon - {sablonData.designTitle}</p>
                    <p className="text-xs text-gray-600 uppercase">
                      {sablonData.status === 'APPROVED' ? 'Disetujui' : 
                       sablonData.status === 'REJECTED' ? 'Ditolak' : 
                       sablonData.status === 'SUBMITTED' ? 'Menunggu Review' : 
                       sablonData.status}
                    </p>
                    
                    <div className="mt-1 text-[10px] text-gray-500 leading-tight">
                      {sablonData.printTechnique && <div>Teknik: {sablonData.printTechnique}</div>}
                      {sablonData.printPosition && <div>Posisi: {sablonData.printPosition}</div>}
                      {sablonData.sizeBreakdown && (
                        <div>Size: {
                          (() => {
                            if (typeof sablonData.sizeBreakdown === 'object') {
                              return Object.entries(sablonData.sizeBreakdown).filter(([_,v]) => parseInt(v) > 0).map(([k,v]) => `${k}: ${v}`).join(', ');
                            }
                            try {
                              const parsed = JSON.parse(sablonData.sizeBreakdown);
                              return Object.entries(parsed).filter(([_,v]) => parseInt(v) > 0).map(([k,v]) => `${k}: ${v}`).join(', ');
                            } catch (e) {
                              return String(sablonData.sizeBreakdown);
                            }
                          })()
                        }</div>
                      )}
                    </div>
                  </div>
                </td>
                <td className="py-2 text-center text-sm align-top mt-1">{calculatedQty}</td>
                <td className="py-2 text-right text-sm align-top mt-1">-</td>
                <td className="py-2 text-right text-sm align-top mt-1">-</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="flex justify-end mb-8">
        <div className="w-72">
          <div className="flex justify-between py-1 text-sm">
            <span>Subtotal Produk:</span>
            <span>Rp {trueSubtotal.toLocaleString('id-ID')}</span>
          </div>
          {tierDiscountAmount > 0 && (
            <div className="flex justify-between py-1 text-sm text-gray-700">
              <span>Diskon Tier Member {order.tierDiscountPercentage ? `(${order.tierDiscountPercentage}%)` : ''}:</span>
              <span>- Rp {tierDiscountAmount.toLocaleString('id-ID')}</span>
            </div>
          )}
          {voucherDiscountAmount > 0 && (
            <div className="flex justify-between py-1 text-sm text-gray-700">
              <span>Diskon Voucher {order.voucherCode ? `(${order.voucherCode})` : ''}:</span>
              <span>- Rp {voucherDiscountAmount.toLocaleString('id-ID')}</span>
            </div>
          )}
          {pointsDiscountAmount > 0 && (
            <div className="flex justify-between py-1 text-sm text-gray-700">
              <span>Diskon Aria Points:</span>
              <span>- Rp {pointsDiscountAmount.toLocaleString('id-ID')}</span>
            </div>
          )}
          {isDpPayment && (
            <div className="flex justify-between py-1 text-sm text-gray-600">
              <span>Telah Dibayar (DP):</span>
              <span>- Rp {totalDibayarDP.toLocaleString('id-ID')}</span>
            </div>
          )}
          <div className="flex justify-between py-1 text-sm">
            <span>Ongkos Kirim ({order.shippingCourier || '-'}):</span>
            <span>Rp {shippingCost.toLocaleString('id-ID')}</span>
          </div>
          <div className="flex justify-between py-2 mt-2 font-bold text-lg border-t border-black">
            <span>Total Tagihan Saat Ini:</span>
            <span>Rp {(isDpPayment ? sisaTagihan + shippingCost : grandTotal).toLocaleString('id-ID')}</span>
          </div>
        </div>
      </div>

      <div className="text-center mt-12 pt-4 border-t border-dashed border-gray-400">
        <p className="text-xs font-bold uppercase tracking-widest">Terima Kasih Telah Berbelanja di Arianation</p>
        <p className="text-xs text-gray-500 mt-1">Struk ini adalah bukti pembayaran yang sah.</p>
      </div>
    </div>

    {/* Modal Verifikasi Pembayaran Transfer Bank Manual (Wajib Bukti Transfer) */}
    {manualPayOpen && (
      <div
        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 print:hidden"
        onClick={() => !manualPaySubmitting && setManualPayOpen(false)}
      >
        <div
          className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-gray-200 overflow-hidden max-h-[92vh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-5 py-4 bg-emerald-50 border-b border-emerald-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-emerald-900 text-base flex items-center gap-2">
                <FiCreditCard /> Verifikasi Transfer Rekening Manual
              </h3>
              <p className="text-[11px] text-emerald-700 mt-0.5">
                Wajib lampirkan bukti transfer untuk pesanan partai besar / transfer langsung.
              </p>
            </div>
            <button
              type="button"
              onClick={() => !manualPaySubmitting && setManualPayOpen(false)}
              className="text-emerald-700 hover:text-emerald-900 p-1"
            >
              <FiX className="text-xl" />
            </button>
          </div>

          <form onSubmit={handleSubmitManualPayment} className="p-5 space-y-4 overflow-y-auto">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Jenis Pembayaran *</label>
              <select
                value={manualPayType}
                onChange={(e) => {
                  const val = e.target.value;
                  setManualPayType(val);
                  if (val === 'DP') {
                    setManualPayAmount(String(Math.floor((fin.subtotal || 0) * 0.5)));
                  } else if (val === 'FINAL') {
                    setManualPayAmount(String(fin.remainingBalance || Math.ceil((fin.subtotal || 0) * 0.5) + (fin.shippingCost || 0)));
                  } else {
                    setManualPayAmount(String(fin.grandTotal || (fin.subtotal || 0) + (fin.shippingCost || 0)));
                  }
                }}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
              >
                {order.status === 'WAITING_FINAL_PAYMENT' ? (
                  <option value="FINAL">Pelunasan Sisa Tagihan → Siap Kirim (READY_TO_SHIP)</option>
                ) : (
                  <>
                    <option value="FULL">Lunas 100% → Masuk Produksi (IN_PRODUCTION)</option>
                    <option value="DP">Uang Muka / DP 50% → Masuk Produksi (IN_PRODUCTION)</option>
                  </>
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Nominal Diterima (Rp) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={manualPayAmount}
                  onChange={(e) => setManualPayAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none font-bold text-emerald-700"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Bank / Rekening Tujuan *</label>
                <input
                  type="text"
                  required
                  value={manualPayBank}
                  onChange={(e) => setManualPayBank(e.target.value)}
                  placeholder="Cth: BCA Arianation"
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Foto Bukti Transfer / Mutasi Bank <span className="text-red-600">* (Wajib)</span>
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadManualReceipt}
                disabled={manualPayUploading}
                className="w-full text-xs border border-gray-300 rounded-lg p-2 bg-gray-50 file:mr-3 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-emerald-600 file:text-white hover:file:bg-emerald-700"
              />
              {manualPayUploading && (
                <p className="text-xs text-blue-600 mt-1.5 font-medium">Mengunggah foto bukti transfer...</p>
              )}
              {manualPayReceiptUrl && (
                <div className="mt-2 relative rounded-lg overflow-hidden border border-emerald-200 bg-gray-50">
                  <img
                    src={manualPayReceiptUrl}
                    alt="Preview Bukti Transfer"
                    className="w-full h-36 object-contain bg-white"
                  />
                  <span className="absolute top-2 right-2 bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                    Terunggah ✓
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Metode Pengiriman / Pengambilan *</label>
              <div className="grid grid-cols-2 gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => {
                    setManualPayDeliveryType('PICKUP');
                    setManualPayShippingCost('0');
                    if (manualPayType === 'FULL') {
                      setManualPayAmount(String(fin.subtotal || 0));
                    }
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold border transition-colors ${
                    manualPayDeliveryType === 'PICKUP'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  🏪 Ambil di Toko
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setManualPayDeliveryType('SHIPPING');
                    if (manualPayType === 'FULL') {
                      const shipVal = Number(manualPayShippingCost || 0);
                      setManualPayAmount(String((fin.subtotal || 0) + shipVal));
                    }
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold border transition-colors ${
                    manualPayDeliveryType === 'SHIPPING'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  🚚 Kirim Ekspedisi
                </button>
              </div>
              {manualPayDeliveryType === 'SHIPPING' && (
                <div className="space-y-2 mt-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={manualPayCourier}
                      onChange={(e) => setManualPayCourier(e.target.value)}
                      placeholder="Cth: JNE Trucking / Indah Cargo"
                      className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                    <input
                      type="number"
                      min="0"
                      value={manualPayShippingCost}
                      onChange={(e) => {
                        const val = e.target.value;
                        setManualPayShippingCost(val);
                        if (manualPayType === 'FULL') {
                          setManualPayAmount(String((fin.subtotal || 0) + Math.max(0, Number(val || 0))));
                        }
                      }}
                      placeholder="Ongkir (Rp)"
                      className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>
                  <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                    {manualPayType === 'FULL'
                      ? `Total Transfer (Produk Rp ${(fin.subtotal || 0).toLocaleString('id-ID')} + Ongkir Rp ${Math.max(0, Number(manualPayShippingCost || 0)).toLocaleString('id-ID')}) = Rp ${((fin.subtotal || 0) + Math.max(0, Number(manualPayShippingCost || 0))).toLocaleString('id-ID')} — lunas sekalian di depan!`
                      : `Ongkir Rp ${Math.max(0, Number(manualPayShippingCost || 0)).toLocaleString('id-ID')} dicatat dan akan ditagihkan saat pelunasan.`}
                  </p>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Catatan / Referensi Mutasi</label>
              <textarea
                rows="2"
                value={manualPayNotes}
                onChange={(e) => setManualPayNotes(e.target.value)}
                placeholder="Cth: Transfer BCA a.n. Panitia Konser tanggal 27/11 jam 15:40"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
              />
            </div>

            <div className="flex gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setManualPayOpen(false)}
                disabled={manualPaySubmitting}
                className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-lg transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={manualPaySubmitting || manualPayUploading || !manualPayReceiptUrl}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors disabled:opacity-50"
              >
                {manualPaySubmitting ? 'Menyimpan...' : 'Verifikasi & Proses Pesanan'}
              </button>
            </div>
          </form>
        </div>
      </div>
    )}

    {/* Modal Input Resi / Ekspedisi Manual */}
    {manualTrackOpen && (
      <div
        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 print:hidden"
        onClick={() => !manualTrackSubmitting && setManualTrackOpen(false)}
      >
        <div
          className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-gray-200 overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
            <div>
              <h3 className="font-bold text-base flex items-center gap-2">
                <FiTruck /> Input Resi / Ekspedisi Manual
              </h3>
              <p className="text-[11px] text-slate-300 mt-0.5">
                Untuk pengiriman kargo / partai besar atau kurir di luar Biteship.
              </p>
            </div>
            <button
              type="button"
              onClick={() => !manualTrackSubmitting && setManualTrackOpen(false)}
              className="text-slate-300 hover:text-white p-1"
            >
              <FiX className="text-xl" />
            </button>
          </div>
          <form onSubmit={handleSubmitManualTracking} className="p-5 space-y-4 max-h-[78vh] overflow-y-auto">
            {Number(order?.shippingCost || 0) <= 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
                <div>
                  <p className="text-xs font-bold text-amber-900">Status Pembayaran Ongkir (Belum Termasuk di Awal) *</p>
                  <p className="text-[11px] text-amber-700 mt-0.5">
                    Pilih apakah customer mentransfer ongkir ke rekening toko atau bayar langsung ke kurir di tujuan (DFOD).
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setManualTrackShipMode('MANUAL_TRANSFER')}
                    className={`py-2 px-2.5 rounded-lg text-xs font-bold border transition-colors ${
                      manualTrackShipMode === 'MANUAL_TRANSFER'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-gray-700 border-amber-200 hover:bg-amber-100/50'
                    }`}
                  >
                    🏦 Transfer Ongkir
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualTrackShipMode('DFOD')}
                    className={`py-2 px-2.5 rounded-lg text-xs font-bold border transition-colors ${
                      manualTrackShipMode === 'DFOD'
                        ? 'bg-slate-800 text-white border-slate-800'
                        : 'bg-white text-gray-700 border-amber-200 hover:bg-amber-100/50'
                    }`}
                  >
                    📦 Bayar di Tujuan (DFOD)
                  </button>
                </div>

                {manualTrackShipMode === 'MANUAL_TRANSFER' && (
                  <div className="space-y-2.5 pt-1">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-gray-700 mb-1">Biaya Ongkir (Rp) *</label>
                        <input
                          type="number"
                          required
                          min="1"
                          value={manualTrackShipCost}
                          onChange={(e) => setManualTrackShipCost(e.target.value)}
                          placeholder="Cth: 55000"
                          className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-lg bg-white font-bold text-emerald-700 outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-gray-700 mb-1">Bank Tujuan *</label>
                        <input
                          type="text"
                          required
                          value={manualTrackShipBank}
                          onChange={(e) => setManualTrackShipBank(e.target.value)}
                          placeholder="BCA / BRI"
                          className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-lg bg-white outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 mb-1">
                        Bukti Transfer Ongkir <span className="text-red-600">* (Wajib)</span>
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleUploadShipReceipt}
                        disabled={manualTrackUploading}
                        className="w-full text-xs border border-gray-300 rounded-lg p-1.5 bg-white"
                      />
                      {manualTrackUploading && (
                        <p className="text-[11px] text-blue-600 mt-1 font-medium">Mengunggah bukti transfer ongkir...</p>
                      )}
                      {manualTrackShipReceipt && (
                        <img
                          src={manualTrackShipReceipt}
                          alt="Bukti Ongkir"
                          className="mt-2 h-24 w-full object-contain rounded border border-emerald-200 bg-white"
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Nama Kurir / Ekspedisi *</label>
              <input
                type="text"
                required
                value={manualTrackCarrier}
                onChange={(e) => setManualTrackCarrier(e.target.value)}
                placeholder="Cth: JNE Trucking (JTR), Indah Cargo, Lalamove"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Nomor Resi / Kode Pengiriman *</label>
              <input
                type="text"
                required
                value={manualTrackNumber}
                onChange={(e) => setManualTrackNumber(e.target.value)}
                placeholder="Cth: JTR1234567890"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Catatan Pengiriman (Opsional)</label>
              <input
                type="text"
                value={manualTrackNotes}
                onChange={(e) => setManualTrackNotes(e.target.value)}
                placeholder="Cth: Dikirim 4 karung via JNE Trucking Malang"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div className="flex gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setManualTrackOpen(false)}
                disabled={manualTrackSubmitting}
                className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={manualTrackSubmitting}
                className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg disabled:opacity-50"
              >
                {manualTrackSubmitting ? 'Menyimpan...' : 'Simpan Resi & Kirim (SHIPPED)'}
              </button>
            </div>
          </form>
        </div>
      </div>
    )}
    </>
  );
}
