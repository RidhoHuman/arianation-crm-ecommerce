import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Search, ShieldCheck, PackageSearch, AlertCircle, ArrowRight } from 'lucide-react';
import SEOHead from '../components/SEOHead';
import Breadcrumb from '../components/Breadcrumb';
import api from '../services/api';
import useUIStore from '../store/uiStore';

export default function TrackOrderLookup() {
  const navigate = useNavigate();
  const language = useUIStore((s) => s.language);
  const isEN = language === 'EN';

  const [orderIdentifier, setOrderIdentifier] = useState('');
  const [contact, setContact] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedId = orderIdentifier.trim();
    const trimmedContact = contact.trim();

    if (!trimmedId || !trimmedContact) {
      setError(
        isEN
          ? 'Please enter both your Order ID/Number and your Email or Phone Number.'
          : 'Mohon isi ID/Nomor Pesanan beserta Email atau Nomor Telepon penerima.'
      );
      return;
    }

    try {
      setLoading(true);
      const res = await api.post('/orders/lookup', {
        orderIdentifier: trimmedId,
        contact: trimmedContact,
      });

      const foundOrderId = res.data?.data?.id || res.data?.id;
      if (foundOrderId) {
        try {
          sessionStorage.setItem(`track_contact_${foundOrderId}`, trimmedContact);
        } catch (storageErr) {
          // ignore sessionStorage error
        }
        navigate(`/order-tracking/${foundOrderId}`);
      } else {
        setError(
          isEN
            ? 'Order could not be loaded. Please check your details.'
            : 'Pesanan tidak dapat dimuat. Silakan periksa kembali data Anda.'
        );
      }
    } catch (err) {
      const serverMsg = err.response?.data?.message;
      if (isEN && serverMsg) {
        if (serverMsg.includes('tidak ditemukan')) {
          setError('Order not found. Please double-check your Order ID or Order Number.');
        } else if (serverMsg.includes('tidak sesuai')) {
          setError('The Email or Phone Number entered does not match this order.');
        } else {
          setError(serverMsg);
        }
      } else {
        setError(
          serverMsg ||
            (isEN
              ? 'Order not found or contact details do not match.'
              : 'Pesanan tidak ditemukan atau Email/Nomor Telepon tidak sesuai.')
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-black text-aria-charcoal dark:text-white pt-10 pb-24 transition-colors">
      <SEOHead
        title={isEN ? 'Track Order - Arianation' : 'Lacak Pesanan - Arianation'}
        description={
          isEN
            ? 'Track your Arianation order status and shipment in real time.'
            : 'Lacak status pesanan dan pengiriman Arianation Anda secara real-time.'
        }
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6">
        <Breadcrumb
          items={[
            { label: isEN ? 'Home' : 'Beranda', href: '/' },
            { label: isEN ? 'Track Order' : 'Lacak Pesanan' },
          ]}
        />

        <div className="max-w-xl mx-auto mt-10">
          <div className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 p-8 sm:p-12 shadow-sm">
            <div className="flex flex-col items-center text-center mb-8">
              <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-gray-900 flex items-center justify-center mb-4 text-aria-charcoal dark:text-white">
                <PackageSearch className="w-6 h-6" />
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[0.15em] uppercase mb-3">
                {isEN ? 'Track Your Order' : 'Lacak Pesanan Anda'}
              </h1>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 leading-relaxed max-w-md">
                {isEN
                  ? 'Enter your Order ID / Order Number along with the Email or Phone Number used during checkout to view real-time order and shipping status.'
                  : 'Masukkan ID Pesanan / Nomor Pesanan beserta Email atau Nomor HP yang digunakan saat checkout untuk melihat status pesanan & pengiriman secara real-time.'}
              </p>
            </div>

            {error && (
              <div className="mb-6 p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-300 text-xs sm:text-sm flex items-start gap-3">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-xs font-bold tracking-widest uppercase text-gray-700 dark:text-gray-300 mb-2">
                  {isEN ? 'Order ID / Order Number *' : 'ID Pesanan / Nomor Pesanan *'}
                </label>
                <input
                  type="text"
                  value={orderIdentifier}
                  onChange={(e) => setOrderIdentifier(e.target.value)}
                  placeholder={
                    isEN
                      ? 'e.g. ORD-1793190046953-870 or cmvs31zhl...'
                      : 'Contoh: ORD-1793190046953-870 atau cmvs31zhl...'
                  }
                  className="w-full border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-aria-charcoal dark:text-white px-4 py-3.5 text-sm focus:outline-none focus:border-aria-charcoal dark:focus:border-white transition-colors"
                  required
                />
                <p className="mt-1.5 text-[11px] text-gray-400 dark:text-gray-500">
                  {isEN
                    ? 'Found in your order confirmation email or invoice.'
                    : 'Dapat dilihat pada email konfirmasi pesanan atau halaman invoice Anda.'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold tracking-widest uppercase text-gray-700 dark:text-gray-300 mb-2">
                  {isEN ? 'Email or Phone Number *' : 'Email atau Nomor Telepon Penerima *'}
                </label>
                <input
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder={
                    isEN
                      ? 'e.g. name@email.com or 08123456789'
                      : 'Contoh: nama@email.com atau 08123456789'
                  }
                  className="w-full border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-aria-charcoal dark:text-white px-4 py-3.5 text-sm focus:outline-none focus:border-aria-charcoal dark:focus:border-white transition-colors"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-aria-charcoal text-white dark:bg-white dark:text-black py-4 text-xs sm:text-sm font-bold tracking-[0.2em] uppercase hover:bg-aria-maroon dark:hover:bg-gray-200 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Search className="w-4 h-4" />
                {loading
                  ? isEN
                    ? 'Searching Order...'
                    : 'Mencari Pesanan...'
                  : isEN
                  ? 'Track Order'
                  : 'Lacak Pesanan'}
              </button>
            </form>

            {/* Security Note */}
            <div className="mt-8 pt-6 border-t border-gray-100 dark:border-gray-800 flex items-start gap-3 text-xs text-gray-500 dark:text-gray-400">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                {isEN
                  ? 'Privacy Protection: Both your Order ID/Number and recipient Email/Phone are verified to ensure your shipping address and order details remain private.'
                  : 'Perlindungan Privasi: Verifikasi kombinasi ID/Nomor Pesanan dan Email/Nomor HP memastikan alamat pengiriman serta data pesanan Anda tetap aman.'}
              </p>
            </div>

            {/* Member Login Shortcut */}
            <div className="mt-6 bg-gray-50 dark:bg-gray-900/60 p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              <span className="text-gray-600 dark:text-gray-400">
                {isEN
                  ? 'Ordered using a registered member account?'
                  : 'Memesan menggunakan akun member terdaftar?'}
              </span>
              <Link
                to="/login"
                className="font-bold uppercase tracking-widest text-aria-charcoal dark:text-white hover:text-aria-maroon inline-flex items-center gap-1"
              >
                {isEN ? 'Sign In' : 'Masuk Akun'}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

