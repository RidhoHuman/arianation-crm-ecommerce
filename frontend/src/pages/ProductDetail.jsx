import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { FiHeart, FiMinus, FiPlus, FiChevronLeft, FiChevronRight, FiMaximize2, FiExternalLink, FiFileText, FiX, FiStar } from 'react-icons/fi';
import SEOHead from '../components/SEOHead';
import ReviewSection from '../components/ReviewSection';
import useCartStore from '../store/cartStore';
import useAuthStore from '../store/authStore';
import useUIStore from '../store/uiStore';
import api from '../services/api';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { i18n, t } = useTranslation();
  const language = useUIStore((s) => s.language);
  const addItem = useCartStore((s) => s.addItem);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [wishlistLoading, setWishlistLoading] = useState(false);

  const [quantity, setQuantity] = useState(1);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState(null);

  // Gallery state
  const [currentImageIdx, setCurrentImageIdx] = useState(0);

  // Accordion state
  const [openAccordion, setOpenAccordion] = useState('details'); // 'details', 'size', 'shipping'
  const [isSizeGuideModalOpen, setIsSizeGuideModalOpen] = useState(false);
  const [shippingReturnsInfo, setShippingReturnsInfo] = useState({ id: '', en: '' });
  const [reviews, setReviews] = useState([]);
  const [reviewStats, setReviewStats] = useState({ totalReviews: 0, avgRating: 0 });
  const [reviewsLoading, setReviewsLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    setReviewsLoading(true);
    api.get(`/reviews/product/${id}`)
      .then((res) => {
        if (res.data?.success && res.data.data) {
          setReviews(res.data.data.reviews || []);
          setReviewStats(res.data.data.stats || { totalReviews: 0, avgRating: 0 });
        }
      })
      .catch(() => {})
      .finally(() => setReviewsLoading(false));
  }, [id]);

  useEffect(() => {
    api.get('/settings').then(res => {
      const data = res.data?.data;
      if (data) {
        setShippingReturnsInfo({
          id: data.shipping_returns_info_id || '',
          en: data.shipping_returns_info_en || '',
        });
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      api.get('/wishlist').then(res => {
        const list = res.data?.data || [];
        setIsWishlisted(list.some(item => item.productId === id));
      }).catch(() => {});
    }
  }, [isAuthenticated, id]);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        setLoading(true);
        const res = await api.get(`/products/${id}`);
        setProduct(res.data.data || res.data);
      } catch (e) {
        setError(e?.response?.data?.message || 'Produk tidak ditemukan');
      } finally {
        setLoading(false);
      }
    };
    fetchProduct();
    window.scrollTo(0, 0);
  }, [id]);

  const allImages = useMemo(() => {
    if (!product) return [];
    let urls = [];
    if (product.imageUrls) {
      try {
        urls = typeof product.imageUrls === 'string' ? JSON.parse(product.imageUrls) : product.imageUrls;
      } catch (e) { }
    }

    let finalImages = [product.imageUrl];
    if (product.colors && Array.isArray(product.colors)) {
      product.colors.forEach(c => {
        if (c.imageUrl) finalImages.push(c.imageUrl);
      });
    }
    if (product.variants && Array.isArray(product.variants)) {
      product.variants.forEach(v => {
        if (v.imageUrl) finalImages.push(v.imageUrl);
      });
    }
    finalImages = [...finalImages, ...(Array.isArray(urls) ? urls : [])].filter(Boolean);
    return [...new Set(finalImages)];
  }, [product]);

  const uniqueColors = useMemo(() => {
    if (!product || !product.variants) return [];
    const colorsMap = new Map();
    const KNOWN_SIZES = ['s', 'm', 'l', 'xl', 'xxl', 'xxxl'];
    
    product.variants.forEach(v => {
      // Use colorCode if exists, else parse variantName for color
      const colorName = v.color || v.variantName?.split('-')[0]?.trim();
      const code = v.colorCode || null;
      
      if (colorName) {
        const isSizeOnly = KNOWN_SIZES.includes(colorName.toLowerCase());
        // If the colorName is actually just a size, and they didn't explicitly pick a non-black color, ignore it
        if (isSizeOnly && (!code || code === '#000000')) {
          return; // Skip this one, it's just a size
        }
        
        if (!colorsMap.has(colorName)) {
          colorsMap.set(colorName, { name: colorName, code: code, imageUrl: v.imageUrl });
        }
      }
    });
    return Array.from(colorsMap.values());
  }, [product]);

  const handleColorClick = (colorObj) => {
    setSelectedColor(colorObj.name);
    if (colorObj.imageUrl) {
      const idx = allImages.findIndex(img => img === colorObj.imageUrl);
      if (idx !== -1) setCurrentImageIdx(idx);
    }
  };

  const nextImage = () => {
    setCurrentImageIdx((prev) => (prev + 1) % allImages.length);
  };

  const prevImage = () => {
    setCurrentImageIdx((prev) => (prev === 0 ? allImages.length - 1 : prev - 1));
  };

  const uniqueSizes = useMemo(() => {
    if (!product || !product.variants || product.variants.length === 0) {
      return ['S', 'M', 'L', 'XL', 'XXL']; // Fallback
    }
    const sizesSet = new Set();
    product.variants.forEach(v => {
      if (v.variantName) {
        const parts = v.variantName.split('-');
        const sizeStr = parts.length > 1 ? parts[parts.length - 1].trim() : parts[0].trim();
        if (sizeStr) sizesSet.add(sizeStr);
      }
    });
    return Array.from(sizesSet);
  }, [product]);

  const selectedVariant = useMemo(() => {
    if (!product || !product.variants || product.variants.length === 0) return null;
    
    return product.variants.find(v => {
      // Extract color and size from variant
      const vColor = v.color || (v.variantName?.includes('-') ? v.variantName.split('-')[0].trim() : v.variantName.trim());
      const vSize = v.variantName?.includes('-') ? v.variantName.split('-')[v.variantName.split('-').length - 1].trim() : v.variantName.trim();
      
      const matchColor = uniqueColors.length === 0 || vColor === selectedColor;
      const matchSize = uniqueSizes.length === 0 || vSize === selectedSize;
      
      return matchColor && matchSize;
    });
  }, [product, selectedColor, selectedSize, uniqueColors, uniqueSizes]);

  const displayPrice = useMemo(() => {
    let basePrice = product?.price || 0;
    if (selectedVariant && selectedVariant.additionalPrice) {
      basePrice += selectedVariant.additionalPrice;
    }
    return basePrice;
  }, [product, selectedVariant]);

  if (loading) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-white">
        <div className="w-8 h-8 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-white px-4">
        <p className="text-sm font-medium text-gray-500 tracking-widest uppercase mb-4">{error || 'Produk tidak ditemukan'}</p>
        <button
          onClick={() => navigate('/products')}
          className="border border-black px-6 py-2 text-xs font-bold uppercase tracking-widest hover:bg-black hover:text-white transition-colors"
        >
          Kembali
        </button>
      </div>
    );
  }



  const isOutOfStock = selectedVariant ? selectedVariant.stockQuantity <= 0 : false;
  const isSelectionComplete = (uniqueColors.length === 0 || selectedColor) && (uniqueSizes.length === 0 || selectedSize);

  const handleToggleWishlist = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    try {
      setWishlistLoading(true);
      if (isWishlisted) {
        await api.delete(`/wishlist/${id}`);
        setIsWishlisted(false);
        toast.success(t('wishlist.removed', 'Dihapus dari wishlist'));
      } else {
        await api.post(`/wishlist/${id}`);
        setIsWishlisted(true);
        toast.success(t('wishlist.added', 'Ditambahkan ke wishlist'));
      }
    } catch (e) {
      toast.error('Gagal memperbarui wishlist');
    } finally {
      setWishlistLoading(false);
    }
  };

  const handleAddToCart = () => {
    if (uniqueColors.length > 0 && !selectedColor) {
      alert('Silakan pilih warna terlebih dahulu.');
      return;
    }
    if (uniqueSizes.length > 0 && !selectedSize) {
      alert('Silakan pilih ukuran terlebih dahulu.');
      return;
    }
    addItem({
      id: product.id + (selectedVariant?.id ? '-' + selectedVariant.id : ''),
      originalId: product.id,
      variantId: selectedVariant?.id,
      sku: selectedVariant?.sku,
      productName: product.productName,
      price: displayPrice,
      quantity,
      imageUrl: allImages[currentImageIdx] || product.imageUrl,
      size: selectedSize,
      color: selectedColor
    });

    const btn = document.getElementById('add-to-bag-btn');
    const originalText = btn.innerHTML;
    btn.innerHTML = isEnglish ? 'ADDED ✓' : 'DITAMBAHKAN ✓';
    setTimeout(() => {
      btn.innerHTML = originalText;
    }, 2000);
  };

  // Helper to safely split description into intro and bullets if they exist
  const isEnglish = language === 'EN' || i18n.language?.toUpperCase() === 'EN';
  const rawDesc = (isEnglish && product.descriptionEn) ? product.descriptionEn : (product.description || '');
  const descParts = rawDesc.split('\n').filter(p => p.trim() !== '');

  return (
    <div className="w-full bg-white min-h-screen pt-[100px] pb-20 font-sans text-gray-900">
      <SEOHead
        title={`${product.productName} | Arianation`}
        description={rawDesc}
        image={product.imageUrl}
      />

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">

        {/* Breadcrumb minimalist */}
        <div className="text-[10px] text-gray-500 uppercase tracking-widest mb-8 flex gap-2">
          <span className="hover:text-black cursor-pointer" onClick={() => navigate('/')}>
            {isEnglish ? 'Home' : 'Beranda'}
          </span>
          <span>›</span>
          <span className="hover:text-black cursor-pointer" onClick={() => navigate('/products')}>
            {isEnglish ? 'Products' : 'Produk'}
          </span>
          <span>›</span>
          <span className="text-black">{product.productName}</span>
        </div>

        <div className="flex flex-col md:flex-row gap-10 lg:gap-16">

          {/* Left Column: Image Gallery */}
          <div className="w-full md:w-3/5 flex flex-col">
            {/* Main Image Slider */}
            <div className="relative w-full aspect-[4/5] md:aspect-square bg-[#F7F7F7] overflow-hidden group mb-4">
              <img
                src={allImages[currentImageIdx]}
                alt={product.productName}
                className="w-full h-full object-contain mix-blend-multiply"
              />

              {/* Desktop Hover Arrows */}
              {allImages.length > 1 && (
                <>
                  <button
                    onClick={prevImage}
                    className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/80 hover:bg-white flex items-center justify-center rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                  >
                    <FiChevronLeft size={20} />
                  </button>
                  <button
                    onClick={nextImage}
                    className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/80 hover:bg-white flex items-center justify-center rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                  >
                    <FiChevronRight size={20} />
                  </button>
                </>
              )}

              {/* Dots Pagination */}
              {allImages.length > 1 && (
                <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-1.5">
                  {allImages.map((_, idx) => (
                    <button
                      key={idx}
                      onClick={() => setCurrentImageIdx(idx)}
                      className={`w-2 h-2 rounded-full transition-colors ${currentImageIdx === idx ? 'bg-black w-4' : 'bg-gray-300'}`}
                      aria-label={`Go to slide ${idx + 1}`}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Thumbnails */}
            {allImages.length > 1 && (
              <div className="flex gap-3 overflow-x-auto hide-scrollbar pb-2">
                {allImages.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setCurrentImageIdx(idx)}
                    className={`relative w-20 h-24 shrink-0 overflow-hidden border transition-colors ${currentImageIdx === idx ? 'border-black' : 'border-transparent hover:border-gray-200'}`}
                  >
                    <div className="w-full h-full bg-[#F7F7F7] flex items-center justify-center">
                      <img src={img} alt={`Thumbnail ${idx}`} className="w-full h-full object-contain mix-blend-multiply" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Product Details */}
          <div className="w-full md:w-2/5 flex flex-col pt-2">
            <h1 className="text-2xl lg:text-3xl font-medium tracking-tight uppercase text-black mb-2 leading-snug">
              {product.productName}
            </h1>

            {/* Compact Shopee-style Rating Summary Shortcut (scrolls down to Reviews section) */}
            <button
              type="button"
              onClick={() => document.getElementById('product-reviews')?.scrollIntoView({ behavior: 'smooth' })}
              className="inline-flex items-center gap-2 text-xs text-gray-600 hover:text-black mb-4 w-max transition-colors"
            >
              <span className="inline-flex items-center gap-1 font-bold text-black">
                <FiStar size={14} className={reviewStats.totalReviews > 0 ? 'fill-amber-400 text-amber-400' : 'text-gray-300'} />
                {reviewStats.totalReviews > 0 ? Number(reviewStats.avgRating).toFixed(1) : '0.0'}
              </span>
              <span className="text-gray-300">|</span>
              <span className="underline underline-offset-2">
                {reviewStats.totalReviews} {isEnglish ? 'Reviews' : 'Ulasan'}
              </span>
            </button>

            <div className="text-base text-gray-700 mb-8 font-medium">
              Rp {displayPrice.toLocaleString('id-ID')}
            </div>

            {/* Colors Selector */}
            {uniqueColors.length > 0 && (
              <div className="mb-6">
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
                    {isEnglish ? 'COLOR:' : 'WARNA:'}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-black">
                    {selectedColor || (isEnglish ? 'SELECT COLOR' : 'PILIH WARNA')}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {uniqueColors.map((colorObj, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleColorClick(colorObj)}
                      title={colorObj.name}
                      className={`w-8 h-8 rounded-full border-2 transition-all ${
                        selectedColor === colorObj.name ? 'border-black scale-110' : 'border-gray-200 hover:border-gray-400'
                      }`}
                      style={{ backgroundColor: colorObj.code || '#f3f4f6' }}
                    >
                      {!colorObj.code && <span className="text-[8px] text-gray-500 uppercase">{colorObj.name.substring(0, 2)}</span>}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Size Selector */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
                    {isEnglish ? 'SIZE:' : 'UKURAN:'}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-black">
                    {selectedSize || (isEnglish ? 'SELECT SIZE' : 'PILIH UKURAN')}
                  </span>
                </div>
                {product.sizeChartImage && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenAccordion('size');
                      setIsSizeGuideModalOpen(true);
                    }}
                    className="text-[10px] font-bold uppercase tracking-widest text-gray-600 hover:text-black underline underline-offset-4 transition-colors"
                  >
                    {isEnglish ? 'Size Guide' : 'Panduan Ukuran'}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {uniqueSizes.map((size) => (
                  <button
                    key={size}
                    onClick={() => setSelectedSize(size)}
                    className={`w-12 h-10 flex items-center justify-center text-xs border transition-colors ${selectedSize === size
                      ? 'border-black text-black'
                      : 'border-gray-200 text-gray-600 hover:border-black'
                      }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            {/* Quantity */}
            <div className="mb-8">
              <div className="text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-3">
                {isEnglish ? 'QUANTITY' : 'JUMLAH'}
              </div>
              <div className="flex items-center border border-gray-200 w-32 h-10">
                <button
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="w-10 h-full flex items-center justify-center text-gray-500 hover:text-black transition-colors"
                >
                  <FiMinus size={14} />
                </button>
                <div className="flex-1 h-full flex items-center justify-center text-sm">
                  {quantity}
                </div>
                <button
                  onClick={() => setQuantity(Math.min(product.stockQuantity || 10, quantity + 1))}
                  className="w-10 h-full flex items-center justify-center text-gray-500 hover:text-black transition-colors"
                >
                  <FiPlus size={14} />
                </button>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-3 mb-12">
              <button
                id="add-to-bag-btn"
                onClick={handleAddToCart}
                disabled={isSelectionComplete && isOutOfStock}
                className={`flex-1 text-xs font-bold uppercase tracking-widest transition-colors h-12 flex items-center justify-center
                  ${(isSelectionComplete && isOutOfStock) 
                    ? 'bg-gray-200 text-gray-500 cursor-not-allowed' 
                    : 'bg-[#111111] text-white hover:bg-black'}`}
              >
                {isSelectionComplete && isOutOfStock
                  ? (isEnglish ? 'OUT OF STOCK' : 'STOK HABIS')
                  : (isEnglish ? 'ADD TO BAG' : 'TAMBAH KE KERANJANG')}
              </button>
              <button
                onClick={handleToggleWishlist}
                disabled={wishlistLoading}
                className={`w-12 h-12 border flex items-center justify-center transition-colors ${
                  isWishlisted 
                    ? 'border-red-500 text-red-500 bg-red-50 hover:bg-red-100' 
                    : 'border-gray-200 text-gray-600 hover:border-black hover:text-black'
                }`}
                aria-label="Add to Wishlist"
              >
                <FiHeart size={18} className={isWishlisted ? 'fill-current' : ''} />
              </button>
            </div>

            {/* Accordions */}
            <div className="border-t border-gray-200 divide-y divide-gray-200">

              {/* Product Details */}
              <div className="py-4">
                <button
                  onClick={() => setOpenAccordion(openAccordion === 'details' ? '' : 'details')}
                  className="w-full flex items-center justify-between text-left group"
                >
                  <span className="text-[11px] font-bold uppercase tracking-widest text-black">
                    {isEnglish ? 'PRODUCT DETAILS' : 'DETAIL PRODUK'}
                  </span>
                  <span className="text-gray-400 group-hover:text-black transition-colors">
                    {openAccordion === 'details' ? <FiMinus size={14} /> : <FiPlus size={14} />}
                  </span>
                </button>

                {openAccordion === 'details' && (
                  <div className="mt-4 text-[11px] leading-relaxed text-gray-600 pr-4 space-y-3">
                    <p>{descParts[0] || rawDesc}</p>
                    {descParts.length > 1 && (
                      <ul className="list-disc pl-4 space-y-1">
                        {descParts.slice(1).map((part, i) => (
                          <li key={i}>{part.replace(/^[-\*]\s*/, '')}</li>
                        ))}
                      </ul>
                    )}
                    {(product.versatile_uses || '').includes('Regular fit') && (
                      <ul className="list-disc pl-4 space-y-1 mt-3">
                        <li>Regular fit</li>
                        <li>{isEnglish ? 'Premium fabric blend' : 'Bahan kain berkualitas premium'}</li>
                        <li>{isEnglish ? 'Arianation signature tag at hem' : 'Label tenun khas Arianation'}</li>
                        <li>{isEnglish ? 'Designed in Malang, Indonesia' : 'Didesain di Malang, Indonesia'}</li>
                      </ul>
                    )}
                  </div>
                )}
              </div>

              {/* Size Guide */}
              <div className="py-4">
                <button
                  onClick={() => setOpenAccordion(openAccordion === 'size' ? '' : 'size')}
                  className="w-full flex items-center justify-between text-left group"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-widest text-black">
                      {isEnglish ? 'SIZE GUIDE' : 'PANDUAN UKURAN (SIZE GUIDE)'}
                    </span>
                    {product.sizeChartImage && (
                      <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 bg-gray-100 text-gray-700 rounded">
                        {product.sizeChartImage.toLowerCase().endsWith('.pdf') ? 'PDF' : 'CHART'}
                      </span>
                    )}
                  </div>
                  <span className="text-gray-400 group-hover:text-black transition-colors">
                    {openAccordion === 'size' ? <FiMinus size={14} /> : <FiPlus size={14} />}
                  </span>
                </button>
                {openAccordion === 'size' && (
                  <div className="mt-4 text-[11px] leading-relaxed text-gray-600">
                    {product.sizeChartImage ? (
                      (() => {
                        const rawUrl = product.sizeChartImage;
                        const normalizedUrl = rawUrl.startsWith('http://localhost:3001')
                          ? rawUrl.replace('http://localhost:3001', '')
                          : rawUrl;
                        const isPdf = normalizedUrl.toLowerCase().endsWith('.pdf');

                        if (isPdf) {
                          return (
                            <div className="w-full mt-2 space-y-3">
                              <div className="w-full h-64 rounded-lg border border-gray-200 overflow-hidden bg-gray-50">
                                <iframe
                                  src={normalizedUrl}
                                  title="Size Guide PDF"
                                  className="w-full h-full border-0"
                                />
                              </div>
                              <div className="flex items-center justify-between bg-gray-50 p-3 rounded-lg border border-gray-200">
                                <div className="flex items-center gap-2 text-gray-700 font-medium">
                                  <FiFileText size={16} className="text-red-500 shrink-0" />
                                  <span>{isEnglish ? 'Size Guide Document (PDF)' : 'Dokumen Panduan Ukuran (PDF)'}</span>
                                </div>
                                <a
                                  href={normalizedUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-black text-white text-[10px] font-bold uppercase tracking-widest rounded hover:bg-gray-800 transition-colors"
                                >
                                  <span>{isEnglish ? 'Open / Download PDF' : 'Buka / Unduh PDF'}</span>
                                  <FiExternalLink size={12} />
                                </a>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div className="w-full mt-2 space-y-2">
                            <div
                              onClick={() => setIsSizeGuideModalOpen(true)}
                              className="relative group cursor-zoom-in rounded-lg border border-gray-200 overflow-hidden bg-gray-50"
                            >
                              <img
                                src={normalizedUrl}
                                alt="Size Guide"
                                className="w-full h-auto max-h-80 object-contain mx-auto"
                              />
                              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                                <span className="opacity-0 group-hover:opacity-100 transition-opacity bg-white/95 text-black px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center gap-1.5">
                                  <FiMaximize2 size={12} /> {isEnglish ? 'Click to Enlarge' : 'Klik untuk Memperbesar'}
                                </span>
                              </div>
                            </div>
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => setIsSizeGuideModalOpen(true)}
                                className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-gray-600 hover:text-black transition-colors"
                              >
                                <FiMaximize2 size={11} /> {isEnglish ? 'Enlarge Size Guide Image' : 'Perbesar Gambar Size Guide'}
                              </button>
                            </div>
                          </div>
                        );
                      })()
                    ) : (
                      <p>
                        {isEnglish
                          ? 'Measurements are provided by the brand. Please check the fit before purchasing.'
                          : 'Ukuran disediakan sesuai standar produksi Arianation. Silakan periksa kecocokan ukuran sebelum melakukan pembelian.'}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Shipping & Returns */}
              <div className="py-4">
                <button
                  onClick={() => setOpenAccordion(openAccordion === 'shipping' ? '' : 'shipping')}
                  className="w-full flex items-center justify-between text-left group"
                >
                  <span className="text-[11px] font-bold uppercase tracking-widest text-black">
                    {isEnglish ? 'SHIPPING & RETURNS' : 'PENGIRIMAN & PENGEMBALIAN'}
                  </span>
                  <span className="text-gray-400 group-hover:text-black transition-colors">
                    {openAccordion === 'shipping' ? <FiMinus size={14} /> : <FiPlus size={14} />}
                  </span>
                </button>
                {openAccordion === 'shipping' && (
                  <div className="mt-4 text-[11px] leading-relaxed text-gray-600 space-y-2 pr-2">
                    {(() => {
                      const defaultId =
                        'Pengiriman: Pengiriman ke seluruh Indonesia melalui kurir rekanan resmi (JNE, J&T, SiCepat, IDexpress, dll.) yang dihitung otomatis berdasarkan berat produk saat checkout, atau tersedia opsi Ambil di Toko (Malang) gratis ongkir.\n\nPengembalian (Retur & Refund): Pengajuan retur atau pengembalian dana diterima maksimal 3x24 jam (hingga 7 hari) setelah pesanan diterima jika terdapat cacat produksi atau kesalahan pengiriman ukuran/produk (wajib menyertakan video unboxing & produk belum dipakai/dicuci).';
                      const defaultEn =
                        'Shipping: Nationwide delivery across Indonesia via official partner couriers (JNE, J&T, SiCepat, IDexpress, etc.) calculated automatically based on product weight at checkout, or free In-Store Pickup (Malang).\n\nReturns & Refunds: Return or refund requests are accepted within 3x24 hours (up to 7 days) after delivery if there is a manufacturing defect or wrong item/size shipped (unboxing video required, item must be unworn with tags attached).';

                      const rawShippingText = isEnglish
                        ? (shippingReturnsInfo.en || defaultEn)
                        : (shippingReturnsInfo.id || defaultId);

                      const paragraphs = rawShippingText.split('\n').filter(p => p.trim() !== '');
                      return paragraphs.map((para, idx) => {
                        const colonIdx = para.indexOf(':');
                        if (colonIdx > 0 && colonIdx < 40) {
                          const label = para.slice(0, colonIdx + 1);
                          const rest = para.slice(colonIdx + 1);
                          return (
                            <p key={idx}>
                              <strong className="text-gray-800">{label}</strong>
                              {rest}
                            </p>
                          );
                        }
                        return <p key={idx}>{para}</p>;
                      });
                    })()}
                  </div>
                )}
              </div>

            </div>

          </div>
        </div>

        {/* Customer Reviews Section (Bottom of Product Detail, Shopee/Tokopedia style) */}
        <section id="product-reviews" className="mt-20 pt-12 border-t border-gray-200">
          <ReviewSection
            reviews={reviews}
            stats={reviewStats}
            mode="retail"
            loading={reviewsLoading}
          />
        </section>
      </div>

      {/* Modal Lightbox Size Guide */}
      {isSizeGuideModalOpen && product.sizeChartImage && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsSizeGuideModalOpen(false)}
        >
          <div
            className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-widest text-black">
                  {isEnglish ? 'Size Guide' : 'Panduan Ukuran'} — {product.productName}
                </h3>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  {isEnglish ? 'Official Arianation size measurement guide' : 'Panduan ukuran resmi produk Arianation'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsSizeGuideModalOpen(false)}
                className="p-2 text-gray-400 hover:text-black hover:bg-gray-100 rounded-full transition-colors"
              >
                <FiX size={18} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1 flex items-center justify-center bg-gray-50">
              {(() => {
                const rawUrl = product.sizeChartImage;
                const normalizedUrl = rawUrl.startsWith('http://localhost:3001')
                  ? rawUrl.replace('http://localhost:3001', '')
                  : rawUrl;
                const isPdf = normalizedUrl.toLowerCase().endsWith('.pdf');

                if (isPdf) {
                  return (
                    <iframe
                      src={normalizedUrl}
                      title="Size Guide PDF Full"
                      className="w-full h-[70vh] border-0 rounded"
                    />
                  );
                }

                return (
                  <img
                    src={normalizedUrl}
                    alt="Size Guide Full"
                    className="max-w-full max-h-[70vh] object-contain rounded shadow-sm"
                  />
                );
              })()}
            </div>
            <div className="px-6 py-3 border-t border-gray-100 bg-white flex items-center justify-between">
              <span className="text-[11px] text-gray-500">
                {isEnglish
                  ? 'Please make sure the size fits before adding to bag.'
                  : 'Pastikan ukuran sesuai sebelum menambahkan ke keranjang.'}
              </span>
              <a
                href={
                  product.sizeChartImage.startsWith('http://localhost:3001')
                    ? product.sizeChartImage.replace('http://localhost:3001', '')
                    : product.sizeChartImage
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-black hover:underline"
              >
                <span>{isEnglish ? 'Open Original File' : 'Buka File Asli'}</span>
                <FiExternalLink size={12} />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
