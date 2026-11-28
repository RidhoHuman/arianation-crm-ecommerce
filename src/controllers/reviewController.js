const knex = require('../config/knex');
const { BadRequestError, NotFoundError, AuthorizationError } = require('../utils/errors');

// Kustomer: Membuat ulasan
const createReview = async (req, res, next) => {
  try {
    const { productId, orderId, rating, comment, imageUrl, itemType } = req.body;
    const userId = req.user.id; // Asumsikan user id dari auth middleware

    if (!productId || !orderId || !rating || !comment) {
      throw new BadRequestError('Product ID, Order ID, Rating, dan Comment wajib diisi');
    }

    if (rating < 1 || rating > 5) {
      throw new BadRequestError('Rating harus antara 1 dan 5');
    }

    // 1. Validasi Kepemilikan & Status Pesanan
    const order = await knex('order').where('id', orderId).andWhere('userId', userId).first();

    if (!order) {
      throw new AuthorizationError('Anda tidak memiliki akses ke pesanan ini');
    }

    // Ulasan diperbolehkan saat barang sudah sampai (DELIVERED) maupun setelah selesai (COMPLETED)
    if (!['DELIVERED', 'COMPLETED'].includes(order.status)) {
      throw new BadRequestError(
        'Ulasan hanya bisa diberikan untuk pesanan yang sudah diterima (DELIVERED) atau selesai (COMPLETED)'
      );
    }

    // Pastikan produk ada di dalam order (dukung Retail maupun Custom Sablon)
    let isItemValid = false;

    if (itemType === 'CUSTOM_SABLON') {
      const sablonReq = await knex('designRequest')
        .where('orderId', orderId)
        .andWhere('id', productId)
        .first();
      if (sablonReq) isItemValid = true;
    } else {
      const orderItem = await knex('orderItem')
        .where('orderId', orderId)
        .andWhere('productId', productId)
        .first();
      if (orderItem) {
        isItemValid = true;
      } else {
        // Fallback: cek juga di designRequest jika itemType tidak terkirim
        const sablonReq = await knex('designRequest')
          .where('orderId', orderId)
          .andWhere('id', productId)
          .first();
        if (sablonReq) isItemValid = true;
      }
    }

    if (!isItemValid) {
      throw new BadRequestError('Produk tidak ditemukan dalam pesanan Anda');
    }

    // Pastikan belum pernah review produk ini dari order ini
    const existingReview = await knex('product_review')
      .where('orderId', orderId)
      .andWhere('productId', productId)
      .first();

    if (existingReview) {
      throw new BadRequestError('Anda sudah memberikan ulasan untuk produk ini pada pesanan ini');
    }

    // 2. Tentukan Poin Insentif
    // Ambil konfigurasi poin ulasan dari database
    const textSetting = await knex('store_settings')
      .where('settingKey', 'review_text_points')
      .first();
    const imageSetting = await knex('store_settings')
      .where('settingKey', 'review_image_points')
      .first();

    const textPoints =
      textSetting && !isNaN(Number(textSetting.settingValue))
        ? Number(textSetting.settingValue)
        : 100;
    const imagePoints =
      imageSetting && !isNaN(Number(imageSetting.settingValue))
        ? Number(imageSetting.settingValue)
        : 500;

    // Kalkulasi poin
    const pointsAwarded = imageUrl ? imagePoints : textPoints;

    // 3. Simpan Ulasan
    await knex('product_review').insert({
      productId,
      userId,
      orderId,
      rating,
      comment,
      imageUrl: imageUrl || null,
      pointsAwarded,
      isVerified: true,
    });

    // 4. Tambahkan Poin ke User
    await knex('user').where('id', userId).increment('rewardPoints', pointsAwarded);

    // Ambil data user terbaru untuk kembalian
    const updatedUser = await knex('user').where('id', userId).first();

    res.status(201).json({
      success: true,
      message: `Ulasan berhasil dikirim. Anda mendapatkan ${pointsAwarded} Poin!`,
      data: {
        pointsAwarded,
        newTotalPoints: updatedUser.rewardPoints,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Publik: Melihat ulasan sebuah produk
const getProductReviews = async (req, res, next) => {
  try {
    const { productId } = req.params;

    // Ambil review beserta nama user
    const reviews = await knex('product_review')
      .join('user', 'product_review.userId', '=', 'user.id')
      .where('product_review.productId', productId)
      .select('product_review.*', 'user.fullName as userName')
      .orderBy('product_review.created_at', 'desc');

    // Hitung rata-rata
    const totalReviews = reviews.length;
    const avgRating =
      totalReviews > 0
        ? (reviews.reduce((acc, curr) => acc + curr.rating, 0) / totalReviews).toFixed(1)
        : 0;

    res.status(200).json({
      success: true,
      data: {
        reviews,
        stats: {
          totalReviews,
          avgRating: Number(avgRating),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// Publik: Melihat semua ulasan Custom Sablon untuk ditampilkan di halaman beranda Custom Sablon
const getSablonReviews = async (req, res, next) => {
  try {
    const rows = await knex('product_review')
      .join('designRequest', 'product_review.productId', '=', 'designRequest.id')
      .join('user', 'product_review.userId', '=', 'user.id')
      .leftJoin('product as sablonProd', 'designRequest.productTypeForSablon', '=', 'sablonProd.id')
      .select(
        'product_review.*',
        'user.fullName as userName',
        'designRequest.designTitle',
        'designRequest.printTechnique',
        'designRequest.quantity',
        'designRequest.colorPreferences',
        'sablonProd.productName as baseProductName',
        'designRequest.productTypeForSablon'
      )
      .orderBy('product_review.created_at', 'desc');

    const reviews = rows.map((r) => ({
      ...r,
      productName: r.baseProductName || r.productTypeForSablon || 'Custom Sablon',
    }));

    const totalReviews = reviews.length;
    const avgRating =
      totalReviews > 0
        ? (reviews.reduce((acc, curr) => acc + Number(curr.rating || 0), 0) / totalReviews).toFixed(
            1
          )
        : 0;

    res.status(200).json({
      success: true,
      data: {
        reviews,
        stats: {
          totalReviews,
          avgRating: Number(avgRating),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// Admin: Mendapatkan semua ulasan (Retail & Custom Sablon)
const getAllReviewsAdmin = async (req, res, next) => {
  try {
    const rows = await knex('product_review')
      .leftJoin('user', 'product_review.userId', '=', 'user.id')
      .leftJoin('product', 'product_review.productId', '=', 'product.id')
      .leftJoin('designRequest', 'product_review.productId', '=', 'designRequest.id')
      .leftJoin('product as sablonProd', 'designRequest.productTypeForSablon', '=', 'sablonProd.id')
      .select(
        'product_review.*',
        'user.fullName as userName',
        'user.email as userEmail',
        'product.productName as retailProductName',
        'designRequest.designTitle as sablonDesignTitle',
        'sablonProd.productName as sablonBaseProductName',
        'designRequest.productTypeForSablon as sablonProductId'
      )
      .orderBy('product_review.created_at', 'desc');

    const reviews = rows.map((r) => {
      const isCustomSablon = !r.retailProductName && Boolean(r.sablonDesignTitle);
      const displayProductName = isCustomSablon
        ? `Custom Sablon - ${r.sablonDesignTitle}${r.sablonBaseProductName ? ` (${r.sablonBaseProductName})` : ''}`
        : r.retailProductName || 'Produk Arianation';

      return {
        ...r,
        productName: displayProductName,
        reviewType: isCustomSablon ? 'CUSTOM_SABLON' : 'RETAIL',
        createdAt: r.created_at,
      };
    });

    res.status(200).json({
      success: true,
      data: reviews,
    });
  } catch (error) {
    next(error);
  }
};

// Admin: Menghapus ulasan (Spam / Kata-kata kotor) + Auto-Clawback poin hadiah
const deleteReviewAdmin = async (req, res, next) => {
  try {
    const { id } = req.params;
    const review = await knex('product_review').where({ id }).first();

    if (!review) {
      throw new NotFoundError('Ulasan tidak ditemukan');
    }

    const pointsToClawback = Number(review.pointsAwarded || 0);
    const now = new Date();

    await knex.transaction(async (trx) => {
      await trx('product_review').where({ id }).del();

      if (pointsToClawback > 0 && review.userId) {
        const user = await trx('user').where({ id: review.userId }).first();
        if (user) {
          const newPoints = Math.max(0, Number(user.rewardPoints || 0) - pointsToClawback);
          await trx('user').where({ id: review.userId }).update({
            rewardPoints: newPoints,
            updatedAt: now,
          });

          await trx('pointHistory').insert({
            id: require('cuid')(),
            userId: review.userId,
            points: pointsToClawback,
            type: 'SPENT',
            description: 'Penarikan poin otomatis (ulasan dihapus Admin karena spam/pelanggaran)',
            createdAt: now,
          });
        }
      }
    });

    // Catat ke Audit Log
    await knex('auditLog')
      .insert({
        id: require('cuid')(),
        userId: req.user?.id || null,
        action: `REVIEW_DELETED_CLAWBACK_${pointsToClawback}_PTS`,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        createdAt: now,
        updatedAt: now,
      })
      .catch(() => {});

    res.status(200).json({
      success: true,
      message:
        pointsToClawback > 0
          ? `Ulasan berhasil dihapus & ${pointsToClawback} poin hadiah telah ditarik kembali dari akun pelanggan.`
          : 'Ulasan berhasil dihapus',
      data: { pointsClawedBack: pointsToClawback },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createReview,
  getProductReviews,
  getSablonReviews,
  getAllReviewsAdmin,
  deleteReviewAdmin,
};
