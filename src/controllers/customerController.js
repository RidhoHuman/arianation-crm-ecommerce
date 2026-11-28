const knex = require('../config/knex');
const { sendSuccess, sendError } = require('../utils/response');
const nodemailer = require('nodemailer');

/**
 * Get list of customers and their total purchases
 */
const getCustomers = async (req, res, next) => {
  try {
    const { search, status } = req.query;

    let query = knex('user')
      .where('role', 'CUSTOMER')
      .select('id', 'fullName', 'email', 'phone', 'isActive', 'rewardPoints', 'createdAt');

    if (search) {
      query = query.where((builder) => {
        builder.where('fullName', 'like', `%${search}%`).orWhere('email', 'like', `%${search}%`);
      });
    }

    if (status === 'ACTIVE') {
      query = query.where('isActive', 1);
    } else if (status === 'BLOCKED') {
      query = query.where('isActive', 0);
    }

    const customers = await query.orderBy('createdAt', 'desc');

    // Enrichment: fetch from customerMetrics & review counts
    const enrichedCustomers = await Promise.all(
      customers.map(async (customer) => {
        const [metrics, reviewCountRow] = await Promise.all([
          knex('customerMetrics').where('userId', customer.id).first(),
          knex('product_review').where('userId', customer.id).count('* as count').first(),
        ]);
        return {
          ...customer,
          totalOrders: metrics?.totalTransactions || 0,
          totalSpent: metrics?.totalSpent || 0,
          currentTier: metrics?.currentTier || 'BRONZE',
          loyaltyPoints: metrics?.loyaltyPoints || 0,
          totalReviews: Number(reviewCountRow?.count || 0),
        };
      })
    );

    sendSuccess(res, enrichedCustomers, 'Berhasil mengambil data pelanggan');
  } catch (error) {
    next(error);
  }
};

/**
 * Get Customer Activity Monitoring Detail (Orders, Point History, Reviews)
 */
const getCustomerActivity = async (req, res, next) => {
  try {
    const { id } = req.params;

    const user = await knex('user')
      .where('id', id)
      .select('id', 'fullName', 'email', 'phone', 'isActive', 'rewardPoints', 'createdAt')
      .first();

    if (!user) {
      return sendError(res, 404, 'Pelanggan tidak ditemukan');
    }

    const [metrics, recentOrders, pointHistory, reviews] = await Promise.all([
      knex('customerMetrics').where('userId', id).first(),
      knex('order')
        .where('userId', id)
        .select('id', 'orderNumber', 'totalAmount', 'status', 'paymentMethod', 'createdAt')
        .orderBy('createdAt', 'desc')
        .limit(15),
      knex('pointHistory')
        .where('userId', id)
        .select('id', 'points', 'type', 'description', 'createdAt')
        .orderBy('createdAt', 'desc')
        .limit(25),
      knex('product_review')
        .where('userId', id)
        .select('id', 'productId', 'rating', 'comment', 'pointsAwarded', 'created_at')
        .orderBy('created_at', 'desc')
        .limit(15),
    ]);

    sendSuccess(
      res,
      {
        customer: {
          ...user,
          currentTier: metrics?.currentTier || 'BRONZE',
          totalOrders: metrics?.totalTransactions || recentOrders.length,
          totalSpent: metrics?.totalSpent || 0,
        },
        recentOrders,
        pointHistory,
        reviews,
      },
      'Berhasil mengambil aktivitas pelanggan'
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Send promo email to selected customers
 */
const sendPromoEmail = async (req, res, next) => {
  try {
    const { customerIds, subject, message } = req.body;

    if (!subject || !message) {
      return sendError(res, 400, 'Subject dan pesan promo harus diisi');
    }

    let targetEmails = [];

    // If customerIds provided, get those specific emails. Otherwise, send to all active customers.
    if (customerIds && customerIds.length > 0) {
      const users = await knex('user')
        .whereIn('id', customerIds)
        .where('isActive', true)
        .select('email');
      targetEmails = users.map((u) => u.email);
    } else {
      const users = await knex('user')
        .where('role', 'CUSTOMER')
        .where('isActive', true)
        .select('email');
      targetEmails = users.map((u) => u.email);
    }

    if (targetEmails.length === 0) {
      return sendError(res, 400, 'Tidak ada target pelanggan yang valid');
    }

    let transporter;
    if (process.env.SMTP_USER && process.env.SMTP_PASS) {
      transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.ethereal.email',
        port: process.env.SMTP_PORT || 587,
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
    } else {
      // Fallback to auto-generated Ethereal account for development
      console.log('⚠️ Tidak ada SMTP_USER di .env. Membuat akun Ethereal sementara...');
      const testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
    }

    // Send emails in background
    for (const email of targetEmails) {
      try {
        const info = await transporter.sendMail({
          from: `"Arianation CRM" <${process.env.SMTP_USER || 'promo@arianation.com'}>`,
          to: email,
          subject: subject,
          html: `
            <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
              <h2 style="color: #2563eb;">Penawaran Spesial dari Arianation</h2>
              <div style="margin-top: 20px; line-height: 1.6;">
                ${message.replace(/\n/g, '<br>')}
              </div>
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #777;">
                Anda menerima email ini karena Anda adalah pelanggan setia Arianation.
              </div>
            </div>
          `,
        });

        // Cek jika menggunakan Ethereal, tampilkan URL untuk melihat email
        if (info.messageId && nodemailer.getTestMessageUrl(info)) {
          console.log(`📧 Preview Email (${email}): ${nodemailer.getTestMessageUrl(info)}`);
        }
      } catch (err) {
        console.error(`Failed to send promo email to ${email}:`, err);
      }
    }

    sendSuccess(res, null, `Promo email sedang dikirim ke ${targetEmails.length} pelanggan`);
  } catch (error) {
    next(error);
  }
};

/**
 * Update Customer CRM Data (Block, Tier, Points)
 */
const updateCustomer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isActive, currentTier, pointsAdjustment, reason } = req.body;

    const user = await knex('user').where('id', id).first();
    if (!user) {
      return sendError(res, 404, 'Pelanggan tidak ditemukan');
    }

    const adjustNum = pointsAdjustment ? Number(pointsAdjustment) : 0;
    const isBlockingNow = isActive !== undefined && !isActive && Boolean(user.isActive);
    const trimmedReason = reason ? String(reason).trim() : '';

    if ((isBlockingNow || adjustNum !== 0) && !trimmedReason) {
      return sendError(
        res,
        400,
        'Alasan wajib diisi saat memblokir akun atau menyesuaikan poin pelanggan.'
      );
    }

    const now = new Date();
    const auditActions = [];

    if (isActive !== undefined && Boolean(isActive) !== Boolean(user.isActive)) {
      await knex('user')
        .where('id', id)
        .update({ isActive: isActive ? 1 : 0, updatedAt: now });
      auditActions.push(isActive ? `CUSTOMER_UNBLOCKED_${id.slice(0, 8)}` : `CUSTOMER_BLOCKED_${id.slice(0, 8)}`);
    }

    if (currentTier) {
      const metrics = await knex('customerMetrics').where('userId', id).first();
      if (metrics) {
        if (metrics.currentTier !== currentTier) {
          await knex('customerMetrics')
            .where('userId', id)
            .update({ currentTier, isTierManuallySet: true, updatedAt: now });
          auditActions.push(`CUSTOMER_TIER_${currentTier}`);
        }
      } else {
        await knex('customerMetrics').insert({
          id: require('cuid')(),
          userId: id,
          currentTier,
          isTierManuallySet: true,
          createdAt: now,
          updatedAt: now,
        });
        auditActions.push(`CUSTOMER_TIER_${currentTier}`);
      }
    }

    if (adjustNum !== 0) {
      const newPoints = Math.max(0, (user.rewardPoints || 0) + adjustNum);
      await knex('user')
        .where('id', id)
        .update({ rewardPoints: newPoints, updatedAt: now });

      await knex('pointHistory').insert({
        id: require('cuid')(),
        userId: id,
        points: Math.abs(adjustNum),
        type: adjustNum > 0 ? 'EARNED' : 'SPENT',
        description: `Penyesuaian Admin: ${trimmedReason}`,
        createdAt: now,
      });

      auditActions.push(
        `CUSTOMER_POINTS_${adjustNum > 0 ? 'ADDED' : 'DEDUCTED'}_${Math.abs(adjustNum)}`
      );
    }

    if (auditActions.length > 0) {
      await knex('auditLog')
        .insert({
          id: require('cuid')(),
          userId: req.user?.id || null,
          action: `${auditActions.join('|')}${trimmedReason ? ` (${trimmedReason.slice(0, 80)})` : ''}`,
          ipAddress: req.ip,
          userAgent: req.get('User-Agent'),
          createdAt: now,
          updatedAt: now,
        })
        .catch(() => {});
    }

    sendSuccess(res, null, 'Data CRM pelanggan berhasil diperbarui');
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCustomers,
  getCustomerActivity,
  sendPromoEmail,
  updateCustomer,
};
