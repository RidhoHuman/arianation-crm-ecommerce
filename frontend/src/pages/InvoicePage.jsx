import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../services/api';
import { computeOrderFinancials, computeSablonItemBreakdown } from '../utils/orderTotals';

export default function InvoicePage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchOrder = async () => {
      try {
        const res = await api.get(`/orders/${id}`);
        setOrder(res.data?.data || null);
      } catch (err) {
        console.error('Failed to fetch invoice data', err);
      } finally {
        setLoading(false);
      }
    };
    fetchOrder();
  }, [id]);

  useEffect(() => {
    if (order && !loading) {
      // Trigger print automatically after data is loaded and rendered
      setTimeout(() => {
        window.print();
      }, 500);
    }
  }, [order, loading]);

  if (loading) {
    return <div className="p-10 text-center font-sans">Loading Invoice...</div>;
  }

  if (!order) {
    return <div className="p-10 text-center font-sans text-red-500">Invoice Not Found.</div>;
  }

  const { items, user, deliveryAddress } = order;

  let parsedAddress = '';
  let recipientName = user?.fullName || order.guestEmail?.split('@')[0] || 'Customer';
  let recipientPhone = user?.phone || '';

  if (typeof deliveryAddress === 'string') {
    try {
      const addrObj = JSON.parse(deliveryAddress);
      recipientName = addrObj.fullName || [addrObj.firstName, addrObj.lastName].filter(Boolean).join(' ') || recipientName;
      recipientPhone = addrObj.phone || recipientPhone;
      parsedAddress = [
        addrObj.addressLine1 || addrObj.address,
        addrObj.city,
        addrObj.postalCode,
      ]
        .filter(Boolean)
        .join(', ');
    } catch (e) {
      parsedAddress = deliveryAddress;
    }
  } else if (deliveryAddress && typeof deliveryAddress === 'object') {
    recipientName =
      deliveryAddress.fullName ||
      [deliveryAddress.firstName, deliveryAddress.lastName].filter(Boolean).join(' ') ||
      recipientName;
    recipientPhone = deliveryAddress.phone || recipientPhone;
    parsedAddress = [
      deliveryAddress.addressLine1 || deliveryAddress.address,
      deliveryAddress.city,
      deliveryAddress.postalCode,
    ]
      .filter(Boolean)
      .join(', ');
  }

  const fin = computeOrderFinancials(order);
  const itemsSubtotal = fin.subtotal;
  const tierDisc = fin.tierDisc;
  const voucherDisc = fin.voucherDisc;
  const shippingCost = fin.shippingCost;
  const grandTotal = fin.grandTotal;
  const pointsDisc = fin.pointsDisc;

  return (
    <div className="bg-white text-black font-sans min-h-screen p-8 max-w-4xl mx-auto">
      {/* Hide on screen, print only styles */}
      <style>{`
        @media print {
          @page { margin: 0.5cm; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .no-print { display: none !important; }
        }
      `}</style>

      {/* Action Buttons (Screen Only) */}
      <div className="no-print mb-8 flex justify-between items-center gap-4 border-b pb-4">
        <Link
          to={`/order-tracking/${order.id}`}
          className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-semibold hover:bg-gray-50 inline-flex items-center gap-2"
        >
          ← Detail & Pelacakan Pesanan
        </Link>
        <div className="flex gap-3">
          <button
            onClick={() => window.close()}
            className="px-4 py-2 border rounded-lg text-sm font-semibold hover:bg-gray-50"
          >
            Tutup Tab
          </button>
          <button
            onClick={() => window.print()}
            className="px-4 py-2 bg-black text-white rounded-lg text-sm font-semibold hover:bg-gray-800"
          >
            Cetak / Simpan PDF
          </button>
        </div>
      </div>

      {/* Invoice Header */}
      <div className="flex justify-between items-start border-b-2 border-black pb-6 mb-6">
        <div>
          <h1 className="text-4xl font-bold uppercase tracking-widest">INVOICE</h1>
          <p className="text-sm font-bold mt-2 text-gray-800">ARIANATION STORE</p>
          <p className="text-xs text-gray-600 max-w-sm mt-1">
            JL. RAYA KASEMBON, RT 03, RW 01, DSN. SANGGRAHAN, KEC. KASEMBON, KAB. MALANG
          </p>
          <p className="text-xs text-gray-600 mt-0.5">
            Telp: 085649697970 | Email: arianationid@gmail.com
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm font-bold">No. Pesanan: {order.orderNumber || order.id.slice(0, 8)}</p>
          <p className="text-sm">
            Tanggal:{' '}
            {new Date(order.createdAt).toLocaleDateString('id-ID', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </p>
          <p className="text-sm mt-1 font-semibold uppercase">
            Status Pesanan: {order.status?.replace(/_/g, ' ')}
          </p>
          <p className="text-xs mt-1 font-bold uppercase text-emerald-700">
            Status Pembayaran: {order.paymentStatus || 'PAID'} ({order.paymentMethod || 'XENDIT'})
          </p>
        </div>
      </div>

      {/* Customer Info */}
      <div className="grid grid-cols-2 gap-8 mb-8">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Ditagih Kepada:</h2>
          <p className="font-semibold capitalize">{recipientName}</p>
          <p className="text-sm">{user?.email || deliveryAddress?.email || order.guestEmail || '-'}</p>
          {recipientPhone && <p className="text-sm">Telp: {recipientPhone}</p>}
        </div>
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Dikirim Ke:</h2>
          <p className="text-sm font-medium capitalize">{recipientName}</p>
          <p className="text-sm whitespace-pre-wrap">{parsedAddress || 'Alamat tidak tersedia'}</p>
          {order.shippingCourier && (
            <p className="text-xs font-semibold text-gray-600 mt-1 uppercase">
              Kurir: {order.shippingCourier} {order.trackingNumber ? `| Resi: ${order.trackingNumber}` : ''}
            </p>
          )}
        </div>
      </div>

      {/* Items Table */}
      <table className="w-full mb-8 text-left border-collapse">
        <thead>
          <tr className="border-b-2 border-black">
            <th className="py-3 px-2 font-bold uppercase tracking-wider text-xs">Produk</th>
            <th className="py-3 px-2 font-bold uppercase tracking-wider text-xs text-center">Qty</th>
            <th className="py-3 px-2 font-bold uppercase tracking-wider text-xs text-right">Harga Satuan</th>
            <th className="py-3 px-2 font-bold uppercase tracking-wider text-xs text-right">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {items?.length > 0 ? (
            items.map((item, index) => {
              const sablonData = order.designRequest || (order.designRequests && order.designRequests[0]);
              const isSablon = !item.productId && sablonData;
              const itemName =
                item.productName ||
                item.product?.productName ||
                (isSablon ? `Custom Sablon - ${sablonData.designTitle}` : 'Produk');
              const itemImg =
                item.variantImage ||
                item.productImage ||
                (sablonData ? sablonData.mockupPreviewUrl || sablonData.designFileUrl : null);

              return (
                <tr key={index} className="border-b border-gray-200">
                  <td className="py-4 px-2 flex items-start gap-3">
                    {itemImg && (
                      <img
                        src={itemImg}
                        alt={itemName}
                        className="w-12 h-12 object-cover rounded border border-gray-100"
                      />
                    )}
                    <div>
                      <p className="font-semibold text-sm">{itemName}</p>
                      {(item.color || item.size) && (
                        <p className="text-xs text-gray-500 mt-0.5">
                          {item.color && `Warna: ${item.color} `}
                          {item.size && `Ukuran: ${item.size}`}
                        </p>
                      )}
                    </div>
                  </td>
                  <td className="py-4 px-2 text-center text-sm">{item.quantity}</td>
                  <td className="py-4 px-2 text-right text-sm">
                    Rp {Number(item.unitPrice).toLocaleString('id-ID')}
                  </td>
                  <td className="py-4 px-2 text-right text-sm font-semibold">
                    Rp {Number(item.subtotal || item.unitPrice * item.quantity).toLocaleString('id-ID')}
                  </td>
                </tr>
              );
            })
          ) : order.designRequests?.length > 0 ? (
            order.designRequests.map((dr, index) => {
              const drQty = Number(dr.quantity) || 1;
              const drTotal = Number(dr.estimatedPrice) || 0;
              const br = computeSablonItemBreakdown(dr);
              const drUnit = br ? br.unitTotal : Math.round(drTotal / drQty);
              const drImg = dr.mockupPreviewUrl || dr.designFileUrl;
              return (
                <tr key={dr.id || index} className="border-b border-gray-200">
                  <td className="py-4 px-2 flex items-start gap-3">
                    {drImg && (
                      <img
                        src={drImg}
                        alt={dr.designTitle}
                        className="w-12 h-12 object-cover rounded border border-gray-100"
                      />
                    )}
                    <div>
                      <p className="font-semibold text-sm">
                        Custom Sablon — {dr.designTitle} ({dr.productName || dr.productTypeForSablon || 'Custom'})
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Teknik: {dr.printTechnique || '-'}
                        {dr.numberOfColors ? ` (${dr.numberOfColors} Warna)` : ''} | Posisi: {dr.printPosition || '-'} | Ukuran Cetak: {dr.printSize || '-'}
                      </p>
                      {(dr.colorPreferences || dr.sizeBreakdown) && (
                        <p className="text-xs text-gray-500 mt-0.5">
                          {dr.colorPreferences && `Warna: ${dr.colorPreferences} `}
                          {dr.sizeBreakdown && `| Rincian: ${dr.sizeBreakdown}`}
                        </p>
                      )}
                      {dr.deadline && (
                        <p className="text-xs text-gray-600 mt-0.5 font-medium">
                          Target Selesai: {new Date(dr.deadline).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                      )}
                      {br && br.hasBreakdown && (
                        <div className="mt-2 p-2 bg-gray-50 border border-gray-200 rounded text-[11px] text-gray-700 space-y-0.5">
                          <div className="flex justify-between gap-4">
                            <span>• Bahan Dasar ({dr.productName || 'Produk'}): Rp {br.baseUnit.toLocaleString('id-ID')}/pcs × {br.qty}</span>
                            <span className="font-medium">Rp {br.baseSubtotal.toLocaleString('id-ID')}</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span>
                              • Jasa Sablon ({dr.printTechnique || 'Custom'}
                              {dr.numberOfColors ? ` - ${dr.numberOfColors} Warna` : ''}): Rp {br.sablonUnit.toLocaleString('id-ID')}/pcs × {br.qty}
                            </span>
                            <span className="font-medium">Rp {br.sablonSubtotal.toLocaleString('id-ID')}</span>
                          </div>
                        </div>
                      )}
                      {dr.adminReviewNote && (
                        <div className="mt-2 p-2.5 bg-gray-50 border border-gray-200 rounded text-[11px] text-gray-700 whitespace-pre-line leading-relaxed">
                          <span className="font-bold uppercase tracking-wider text-[10px] text-gray-800 block mb-0.5">
                            Rincian & Catatan Review Admin:
                          </span>
                          {dr.adminReviewNote}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="py-4 px-2 text-center text-sm align-top">{drQty}</td>
                  <td className="py-4 px-2 text-right text-sm align-top">
                    Rp {drUnit.toLocaleString('id-ID')}
                  </td>
                  <td className="py-4 px-2 text-right text-sm font-semibold align-top">
                    Rp {drTotal.toLocaleString('id-ID')}
                  </td>
                </tr>
              );
            })
          ) : (
            <tr>
              <td colSpan="4" className="py-4 text-center text-gray-500 text-sm">
                Tidak ada produk ditemukan.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {/* Catatan Review & Penyesuaian Admin jika order sablon juga memiliki orderItems */}
      {items?.length > 0 && order.designRequests?.some((dr) => dr.adminReviewNote) && (
        <div className="mb-8 p-4 bg-gray-50 border border-gray-200 rounded-lg">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
            Rincian & Catatan Penyesuaian Review Admin (Custom Sablon)
          </h3>
          <div className="space-y-2">
            {order.designRequests
              .filter((dr) => dr.adminReviewNote)
              .map((dr) => (
                <div key={dr.id} className="text-xs text-gray-700 whitespace-pre-line leading-relaxed">
                  <strong className="text-gray-900">{dr.designTitle}:</strong>
                  {'\n'}
                  {dr.adminReviewNote}
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Total Calculation */}
      <div className="flex justify-end mb-12">
        <div className="w-80">
          <div className="flex justify-between py-2 border-b border-gray-200 text-sm">
            <span>Subtotal Produk</span>
            <span className="font-semibold">Rp {itemsSubtotal.toLocaleString('id-ID')}</span>
          </div>
          {tierDisc > 0 && (
            <div className="flex justify-between py-2 border-b border-gray-200 text-sm text-emerald-700">
              <span>
                Diskon Tier Member{order.tierDiscountPercentage ? ` (${order.tierDiscountPercentage}%)` : ''}
              </span>
              <span className="font-semibold">- Rp {tierDisc.toLocaleString('id-ID')}</span>
            </div>
          )}
          {voucherDisc > 0 && (
            <div className="flex justify-between py-2 border-b border-gray-200 text-sm text-blue-700">
              <span>Diskon Voucher{order.voucherCode ? ` (${order.voucherCode})` : ''}</span>
              <span className="font-semibold">- Rp {voucherDisc.toLocaleString('id-ID')}</span>
            </div>
          )}
          {pointsDisc > 0 && (
            <div className="flex justify-between py-2 border-b border-gray-200 text-sm text-red-700">
              <span>Diskon Aria Points{fin.pointsDiscPercent > 0 ? ` (${fin.pointsDiscPercent}%)` : ''}</span>
              <span className="font-semibold">- Rp {pointsDisc.toLocaleString('id-ID')}</span>
            </div>
          )}
          {shippingCost > 0 && (
            <div className="flex justify-between py-2 border-b border-gray-200 text-sm">
              <span>
                Ongkos Kirim {order.shippingCourier ? `(${order.shippingCourier.toUpperCase()})` : ''}
              </span>
              <span className="font-semibold">Rp {shippingCost.toLocaleString('id-ID')}</span>
            </div>
          )}
          <div className="flex justify-between py-3 border-b-2 border-black mt-2 items-center">
            <span className="font-bold uppercase tracking-wider text-sm">TOTAL KESELURUHAN</span>
            <span className="font-bold text-xl">Rp {grandTotal.toLocaleString('id-ID')}</span>
          </div>
          {fin.isSablon && fin.totalPaid > 0 && (
            <div className="mt-2 pt-2 space-y-1 text-xs border-b border-gray-200 pb-2">
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>{fin.isDpPayment && fin.remainingBalance > 0 ? 'Telah Dibayar (DP)' : 'Total Dibayarkan'}</span>
                <span>Rp {fin.totalPaid.toLocaleString('id-ID')}</span>
              </div>
              {fin.remainingBalance > 0 && (
                <div className="flex justify-between text-red-700 font-bold">
                  <span>Sisa Pelunasan</span>
                  <span>Rp {fin.remainingBalance.toLocaleString('id-ID')}</span>
                </div>
              )}
            </div>
          )}
          <p className="text-xs text-right mt-2 text-gray-500 uppercase tracking-wider">
            Metode Pembayaran: {order.paymentMethod || 'XENDIT'}
          </p>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center pt-8 border-t text-sm text-gray-500">
        <p className="font-semibold text-black uppercase tracking-widest text-xs">
          Terima kasih telah berbelanja di Arianation!
        </p>
        <p className="mt-1 text-xs">
          Invoice ini sah dan diterbitkan secara otomatis oleh sistem CRM & E-Commerce Arianation.
        </p>
      </div>
    </div>
  );
}
