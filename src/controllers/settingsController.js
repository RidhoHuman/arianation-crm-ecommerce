// src/controllers/settingsController.js
const knex = require('../config/knex');
const { sendSuccess, sendError } = require('../utils/response');

const getSettings = async (req, res, next) => {
  try {
    const settings = await knex('store_settings').select('settingKey', 'settingValue');
    // Convert array of {settingKey, settingValue} to object { key: value }
    const settingsObj = {};
    settings.forEach((s) => {
      settingsObj[s.settingKey] = s.settingValue;
    });

    // Fallback if not found
    if (!settingsObj.best_seller_threshold) {
      settingsObj.best_seller_threshold = '5';
    }
    if (!settingsObj.welcome_bonus_points) {
      settingsObj.welcome_bonus_points = '10';
    }
    if (!settingsObj.points_earning_rate) {
      settingsObj.points_earning_rate = '10000';
    }
    if (!settingsObj.review_text_points) {
      settingsObj.review_text_points = '100';
    }
    if (!settingsObj.review_image_points) {
      settingsObj.review_image_points = '500';
    }
    if (!settingsObj.points_exchange_rate) {
      settingsObj.points_exchange_rate = '10';
    }
    if (!settingsObj.max_points_discount_percentage) {
      settingsObj.max_points_discount_percentage = '50';
    }
    if (!settingsObj.shipping_returns_info_id) {
      settingsObj.shipping_returns_info_id =
        'Pengiriman: Pengiriman ke seluruh Indonesia melalui kurir rekanan resmi (JNE, J&T, SiCepat, IDexpress, dll.) yang dihitung otomatis berdasarkan berat produk saat checkout, atau tersedia opsi Ambil di Toko (Malang) gratis ongkir.\n\nPengembalian (Retur & Refund): Pengajuan retur atau pengembalian dana diterima maksimal 3x24 jam (hingga 7 hari) setelah pesanan diterima jika terdapat cacat produksi atau kesalahan pengiriman ukuran/produk (wajib menyertakan video unboxing & produk belum dipakai/dicuci).';
    }
    if (!settingsObj.shipping_returns_info_en) {
      settingsObj.shipping_returns_info_en =
        'Shipping: Nationwide delivery across Indonesia via official partner couriers (JNE, J&T, SiCepat, IDexpress, etc.) calculated automatically based on product weight at checkout, or free In-Store Pickup (Malang).\n\nReturns & Refunds: Return or refund requests are accepted within 3x24 hours (up to 7 days) after delivery if there is a manufacturing defect or wrong item/size shipped (unboxing video required, item must be unworn with tags attached).';
    }
    if (!settingsObj.whatsapp_business_number) {
      settingsObj.whatsapp_business_number = '6285649697970';
    }
    if (!settingsObj.whatsapp_consultation_message_id) {
      settingsObj.whatsapp_consultation_message_id =
        'Halo Admin Arianation, saya ingin konsultasi gratis mengenai pemesanan Custom Sablon (bahan, teknik sablon, & estimasi harga).';
    }
    if (!settingsObj.whatsapp_consultation_message_en) {
      settingsObj.whatsapp_consultation_message_en =
        'Hello Arianation Team, I would like a free consultation regarding Custom Screen Printing (materials, print techniques, & pricing estimate).';
    }
    if (!settingsObj.sablon_deadline_note_id) {
      settingsObj.sablon_deadline_note_id =
        'Tanggal ini merupakan pengajuan estimasi awal (hari kerja Senin–Sabtu, tidak termasuk hari Minggu/libur nasional & waktu pengiriman). Jadwal selesai final baru mengikat setelah dikonfirmasi Admin pada tahap Review Desain sebelum pembayaran.';
    }
    if (!settingsObj.sablon_deadline_note_en) {
      settingsObj.sablon_deadline_note_en =
        'This date is an initial requested estimate (working days Mon–Sat, excluding Sundays/public holidays & shipping time). The final completion date is confirmed by our Admin during Design Review before payment.';
    }

    sendSuccess(res, settingsObj, 'Berhasil mengambil pengaturan toko');
  } catch (error) {
    next(error);
  }
};

const updateSettings = async (req, res, next) => {
  try {
    const settingsUpdates = req.body; // e.g. { best_seller_threshold: "10" }

    // Update or insert each setting
    for (const [key, value] of Object.entries(settingsUpdates)) {
      const existing = await knex('store_settings').where('settingKey', key).first();
      if (existing) {
        await knex('store_settings')
          .where('settingKey', key)
          .update({ settingValue: String(value) });
      } else {
        await knex('store_settings').insert({ settingKey: key, settingValue: String(value) });
      }
    }

    sendSuccess(res, null, 'Pengaturan berhasil diperbarui');
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSettings,
  updateSettings,
};
