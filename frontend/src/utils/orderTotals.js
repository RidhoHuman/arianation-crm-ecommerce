// frontend/src/utils/orderTotals.js
// Single source of truth untuk rincian subtotal, diskon (tier/voucher/poin), ongkir, dan grand total
// baik untuk pesanan Retail maupun Custom Sablon (DP / Lunas).

export function computeOrderFinancials(order) {
  if (!order) {
    return {
      isSablon: false,
      subtotal: 0,
      tierDisc: 0,
      voucherDisc: 0,
      pointsDisc: 0,
      shippingCost: 0,
      grandTotal: 0,
      totalPaid: 0,
      remainingBalance: 0,
      isDpPayment: false,
      isFullPayment: false,
      dpPaid: 0,
      hasFinalPaymentCompleted: false,
    };
  }

  const isSablon = Boolean(
    order.orderNumber?.startsWith('SAB-') ||
      order.designRequest ||
      (order.designRequests && order.designRequests.length > 0)
  );

  const itemsSubtotal =
    order.items && order.items.length > 0
      ? order.items.reduce(
          (sum, it) =>
            sum + Number(it.subtotal || Number(it.unitPrice || it.price || 0) * Number(it.quantity || 1)),
          0
        )
      : 0;

  const designSubtotal =
    order.designRequests && order.designRequests.length > 0
      ? order.designRequests
          .filter((dr) => !['REJECTED', 'CANCELLED'].includes(dr.status))
          .reduce((sum, dr) => sum + Number(dr.estimatedPrice || 0), 0)
      : 0;

  const subtotal = isSablon
    ? Number(order.totalAmount || designSubtotal || itemsSubtotal || 0)
    : itemsSubtotal || Number(order.totalAmount || 0);

  const shippingCost = Number(order.shippingCost || 0);
  const tierDisc = !isSablon ? Number(order.tierDiscountAmount || 0) : 0;
  const voucherDisc = !isSablon ? Number(order.voucherDiscountAmount || 0) : 0;

  const payments = Array.isArray(order.payments)
    ? order.payments
    : order.payment
      ? [order.payment]
      : [];

  const completedPayments = payments.filter((p) => p.status === 'COMPLETED');
  const totalPaid =
    typeof order.totalPaid === 'number' && order.totalPaid > 0
      ? order.totalPaid
      : completedPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const fullPayment =
    completedPayments.find((p) => p.paymentType === 'FULL') ||
    payments.find((p) => p.paymentType === 'FULL');
  const dpPayment =
    completedPayments.find((p) => p.paymentType === 'DP') ||
    payments.find((p) => p.paymentType === 'DP');
  const finalPayment =
    completedPayments.find((p) => p.paymentType === 'FINAL' || p.paymentType === 'PELUNASAN') ||
    payments.find((p) => p.paymentType === 'FINAL' || p.paymentType === 'PELUNASAN');
  const shippingPayment =
    completedPayments.find((p) => p.paymentType === 'SHIPPING') ||
    payments.find((p) => p.paymentType === 'SHIPPING');

  const isDpPayment = Boolean(
    isSablon && (order.paymentOption === 'DP' || (dpPayment && !fullPayment))
  );
  const isFullPayment = Boolean(
    isSablon && (order.paymentOption === 'LUNAS' || fullPayment)
  );

  let pointsDisc = 0;
  let grandTotal = 0;

  if (isSablon) {
    if (fullPayment) {
      const effectiveFullPaid = Number(fullPayment.amount || 0) + Number(shippingPayment?.amount || 0);
      pointsDisc = Math.max(0, subtotal + shippingCost - effectiveFullPaid);
      grandTotal = Math.max(0, subtotal + shippingCost - pointsDisc);
    } else if (dpPayment) {
      const baseDp = Math.floor(subtotal * 0.5);
      pointsDisc = Math.max(0, baseDp - Number(dpPayment.amount || 0));
      grandTotal = Math.max(0, subtotal - pointsDisc + shippingCost);
    } else {
      grandTotal = Math.max(0, subtotal + shippingCost);
    }
  } else {
    grandTotal = Number(
      order.totalPrice ||
        order.totalAmount ||
        Math.max(0, subtotal - tierDisc - voucherDisc + shippingCost)
    );
    pointsDisc = Math.max(0, subtotal - tierDisc - voucherDisc + shippingCost - grandTotal);
  }

  const remainingBalance = Math.max(0, grandTotal - totalPaid);
  const pointsDiscBase =
    isSablon && isDpPayment
      ? Math.floor(subtotal * 0.5)
      : Math.max(0, subtotal - tierDisc - voucherDisc);
  const pointsDiscPercent =
    pointsDisc > 0 && pointsDiscBase > 0 ? Math.round((pointsDisc / pointsDiscBase) * 100) : 0;

  return {
    isSablon,
    subtotal,
    tierDisc,
    voucherDisc,
    pointsDisc,
    pointsDiscPercent,
    shippingCost,
    grandTotal,
    totalPaid,
    remainingBalance,
    isDpPayment,
    isFullPayment,
    dpPaid: dpPayment && dpPayment.status === 'COMPLETED' ? Number(dpPayment.amount || 0) : 0,
    hasFinalPaymentCompleted: Boolean(finalPayment && finalPayment.status === 'COMPLETED'),
  };
}

// Rincian harga per pcs & subtotal untuk item Custom Sablon (Bahan Dasar + Jasa Sablon)
export function computeSablonItemBreakdown(dr) {
  if (!dr) return null;
  let qty = Number(dr.quantity || 1);
  if (dr.sizeBreakdown) {
    try {
      const parsed =
        typeof dr.sizeBreakdown === 'object' ? dr.sizeBreakdown : JSON.parse(dr.sizeBreakdown);
      const sum = Object.values(parsed).reduce((acc, v) => acc + (parseInt(v, 10) || 0), 0);
      if (sum > 0) qty = sum;
    } catch (e) {}
  }

  const total = Number(dr.estimatedPrice || 0);
  const unitTotal = qty > 0 ? Math.round(total / qty) : total;
  const baseUnit = Number(dr.baseProductPrice || 0);
  const sablonUnit = baseUnit > 0 ? Math.max(0, unitTotal - baseUnit) : 0;
  const baseSubtotal = baseUnit * qty;
  const sablonSubtotal = Math.max(0, total - baseSubtotal);

  return {
    qty,
    total,
    unitTotal,
    baseUnit,
    sablonUnit,
    baseSubtotal,
    sablonSubtotal,
    hasBreakdown: baseUnit > 0 && total >= baseSubtotal,
  };
}
