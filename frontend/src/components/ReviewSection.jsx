import React, { useState, useMemo } from 'react';
import { FiStar, FiCheckCircle, FiCamera, FiX } from 'react-icons/fi';
import useUIStore from '../store/uiStore';

const StarRow = ({ rating, size = 14 }) => (
  <div className="inline-flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map((star) => (
      <FiStar
        key={star}
        size={size}
        className={
          star <= Math.round(rating)
            ? 'fill-amber-400 text-amber-400'
            : 'text-gray-300 dark:text-gray-700'
        }
      />
    ))}
  </div>
);

const normalizeImageUrl = (raw) => {
  if (!raw) return null;
  if (raw.startsWith('http://localhost:3001')) {
    return raw.replace('http://localhost:3001', '');
  }
  if (raw.startsWith('http')) return raw;
  return raw.startsWith('/') ? raw : `/${raw}`;
};

export default function ReviewSection({
  reviews = [],
  stats = { totalReviews: 0, avgRating: 0 },
  mode = 'retail', // 'retail' | 'sablon'
  loading = false,
}) {
  const language = useUIStore((s) => s.language);
  const isEN = language === 'EN';

  const [activeFilter, setActiveFilter] = useState('ALL'); // 'ALL' | 'PHOTO' | 5 | 4 | 3 | 2 | 1
  const [lightboxImage, setLightboxImage] = useState(null);

  const ratingCounts = useMemo(() => {
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    reviews.forEach((r) => {
      const val = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5)));
      counts[val] = (counts[val] || 0) + 1;
    });
    return counts;
  }, [reviews]);

  const photoCount = useMemo(
    () => reviews.filter((r) => Boolean(r.imageUrl)).length,
    [reviews]
  );

  const filteredReviews = useMemo(() => {
    if (activeFilter === 'ALL') return reviews;
    if (activeFilter === 'PHOTO') return reviews.filter((r) => Boolean(r.imageUrl));
    return reviews.filter((r) => Math.round(Number(r.rating)) === activeFilter);
  }, [reviews, activeFilter]);

  const totalReviews = stats?.totalReviews ?? reviews.length;
  const avgRating = stats?.avgRating ?? 0;

  return (
    <div className="w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 pb-4 border-b border-gray-200 dark:border-gray-800">
        <div>
          <h2 className="text-xl sm:text-2xl font-display font-bold uppercase tracking-widest text-black dark:text-white">
            {mode === 'sablon'
              ? isEN
                ? 'Customer Testimonials & Print Results'
                : 'Testimoni & Hasil Sablon Pelanggan'
              : isEN
              ? 'Customer Reviews'
              : 'Ulasan Pembeli'}
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-widest mt-1">
            {mode === 'sablon'
              ? isEN
                ? 'Verified reviews from clients who completed custom screen printing orders'
                : 'Ulasan asli dari pelanggan yang telah menyelesaikan pesanan custom sablon'
              : isEN
              ? 'Verified ratings and reviews from customers who purchased this product'
              : 'Penilaian & ulasan asli dari pembeli terverifikasi produk ini'}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center">
          <div className="w-8 h-8 border-2 border-black dark:border-white border-t-transparent rounded-full animate-spin" />
        </div>
      ) : totalReviews === 0 ? (
        <div className="border border-dashed border-gray-300 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/40 p-10 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-white dark:bg-black border border-gray-200 dark:border-gray-800 mb-3">
            <FiStar className="w-5 h-5 text-gray-400" />
          </div>
          <p className="text-sm font-semibold uppercase tracking-widest text-gray-700 dark:text-gray-300">
            {isEN ? 'No Reviews Yet' : 'Belum Ada Ulasan'}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-md mx-auto">
            {mode === 'sablon'
              ? isEN
                ? 'Be the first to share your custom printing results and earn Aria Reward Points!'
                : 'Jadilah yang pertama membagikan hasil cetak sablon Anda dan dapatkan bonus Aria Points!'
              : isEN
              ? 'Be the first to review this product after receiving your order and earn Aria Reward Points!'
              : 'Jadilah yang pertama mengulas produk ini setelah pesanan diterima dan dapatkan bonus Aria Points!'}
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Shopee / Tokopedia style Rating Scorecard + Distribution Bars */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 p-6 sm:p-8 bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-800">
            {/* Average Score */}
            <div className="md:col-span-4 flex flex-col items-center justify-center md:border-r border-gray-200 dark:border-gray-800 md:pr-6">
              <div className="flex items-baseline gap-1.5">
                <span className="text-4xl sm:text-5xl font-display font-bold text-black dark:text-white">
                  {Number(avgRating).toFixed(1)}
                </span>
                <span className="text-sm text-gray-400 font-medium">/ 5.0</span>
              </div>
              <div className="mt-2">
                <StarRow rating={avgRating} size={18} />
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-widest mt-2">
                {totalReviews} {isEN ? 'Verified Reviews' : 'Ulasan Terverifikasi'}
              </p>
            </div>

            {/* Star Distribution Bars */}
            <div className="md:col-span-5 flex flex-col justify-center space-y-2">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = ratingCounts[star] || 0;
                const pct = totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0;
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setActiveFilter(activeFilter === star ? 'ALL' : star)}
                    className="flex items-center gap-3 text-xs group w-full text-left"
                  >
                    <span className="inline-flex items-center gap-1 w-10 font-semibold text-gray-700 dark:text-gray-300">
                      {star} <FiStar size={11} className="fill-amber-400 text-amber-400" />
                    </span>
                    <div className="flex-1 h-2 bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-400 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right text-gray-500 dark:text-gray-400 group-hover:text-black dark:group-hover:text-white">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Quick Filter Chips */}
            <div className="md:col-span-3 flex flex-wrap content-center gap-2">
              <button
                type="button"
                onClick={() => setActiveFilter('ALL')}
                className={`px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider border transition-colors ${
                  activeFilter === 'ALL'
                    ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white'
                    : 'bg-white dark:bg-black text-gray-600 dark:text-gray-300 border-gray-300 dark:border-gray-700 hover:border-black dark:hover:border-white'
                }`}
              >
                {isEN ? 'All' : 'Semua'} ({totalReviews})
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter('PHOTO')}
                className={`px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider border transition-colors inline-flex items-center gap-1 ${
                  activeFilter === 'PHOTO'
                    ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white'
                    : 'bg-white dark:bg-black text-gray-600 dark:text-gray-300 border-gray-300 dark:border-gray-700 hover:border-black dark:hover:border-white'
                }`}
              >
                <FiCamera size={12} />
                {isEN ? 'With Photos' : 'Dengan Foto'} ({photoCount})
              </button>
              {[5, 4, 3, 2, 1].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setActiveFilter(star)}
                  className={`px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider border transition-colors ${
                    activeFilter === star
                      ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white'
                      : 'bg-white dark:bg-black text-gray-600 dark:text-gray-300 border-gray-300 dark:border-gray-700 hover:border-black dark:hover:border-white'
                  }`}
                >
                  {star} ★ ({ratingCounts[star] || 0})
                </button>
              ))}
            </div>
          </div>

          {/* Review Cards List */}
          {filteredReviews.length === 0 ? (
            <div className="py-10 text-center text-xs text-gray-500 uppercase tracking-widest border border-gray-200 dark:border-gray-800">
              {isEN ? 'No reviews match this filter.' : 'Tidak ada ulasan untuk filter ini.'}
            </div>
          ) : (
            <div className={mode === 'sablon' ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6' : 'divide-y divide-gray-200 dark:divide-gray-800 border-t border-b border-gray-200 dark:border-gray-800'}>
              {filteredReviews.map((rev) => {
                const imgUrl = normalizeImageUrl(rev.imageUrl);
                const dateVal = rev.created_at || rev.createdAt;
                const formattedDate = dateVal
                  ? new Date(dateVal).toLocaleDateString(isEN ? 'en-US' : 'id-ID', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })
                  : '';
                const initials = (rev.userName || 'C')
                  .split(' ')
                  .map((w) => w[0])
                  .join('')
                  .substring(0, 2)
                  .toUpperCase();

                return (
                  <div
                    key={rev.id}
                    className={
                      mode === 'sablon'
                        ? 'p-6 bg-white dark:bg-black border border-gray-200 dark:border-gray-800 flex flex-col justify-between gap-4 hover:border-gray-400 dark:hover:border-gray-600 transition-colors'
                        : 'py-6 flex flex-col gap-3'
                    }
                  >
                    <div className="space-y-3">
                      {/* Reviewer Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-gray-900 dark:bg-white text-white dark:text-black flex items-center justify-center text-xs font-bold flex-shrink-0">
                            {initials}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-black dark:text-white">
                                {rev.userName || 'Customer'}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full">
                                <FiCheckCircle size={10} />
                                {isEN ? 'Verified Buyer' : 'Pembeli Terverifikasi'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <StarRow rating={rev.rating} size={13} />
                              {formattedDate && (
                                <span className="text-[11px] text-gray-400">
                                  • {formattedDate}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Sablon Project Spec Badges (Creative touch!) */}
                      {mode === 'sablon' && (
                        <div className="flex flex-wrap gap-1.5">
                          {rev.printTechnique && (
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-gray-100 dark:bg-gray-900 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-800">
                              {rev.printTechnique}
                            </span>
                          )}
                          {rev.productName && (
                            <span className="text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 bg-gray-100 dark:bg-gray-900 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-800">
                              {rev.productName}
                            </span>
                          )}
                          {rev.quantity && (
                            <span className="text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 bg-gray-100 dark:bg-gray-900 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-800">
                              {rev.quantity} pcs
                            </span>
                          )}
                        </div>
                      )}

                      {/* Comment */}
                      <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-line">
                        {rev.comment}
                      </p>
                    </div>

                    {/* Photo Attachment */}
                    {imgUrl && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setLightboxImage(imgUrl)}
                          className="group relative w-20 h-20 rounded-lg overflow-hidden border border-gray-200 dark:border-gray-800 bg-gray-50 block"
                          title={isEN ? 'Click to enlarge' : 'Klik untuk memperbesar'}
                        >
                          <img
                            src={imgUrl}
                            alt="Review photo"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Fullscreen Lightbox Modal for Review Photo */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div className="relative max-w-3xl max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              className="absolute -top-10 right-0 text-white/80 hover:text-white p-1"
            >
              <FiX size={24} />
            </button>
            <img
              src={lightboxImage}
              alt="Review photo enlarged"
              className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}
