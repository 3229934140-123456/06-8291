import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Lock, CreditCard } from 'lucide-react';
import api from '@/lib/api';

interface PaywallVideo {
  title: string;
  price: number;
  id: string;
}

interface PaywallModalProps {
  video: PaywallVideo;
  onClose: () => void;
  onPaymentSuccess: (token: string) => void;
}

export default function PaywallModal({ video, onClose, onPaymentSuccess }: PaywallModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handlePurchase = async () => {
    setLoading(true);
    setError('');

    try {
      const createRes = await api.post('/pay/create', { video_id: video.id });
      const orderId = createRes.data?.order_id || createRes.data?.orderId;

      if (!orderId) {
        setError('创建订单失败');
        return;
      }

      const confirmRes = await api.post('/pay/confirm', { order_id: orderId });
      const playToken = confirmRes.data?.playToken;

      if (!playToken) {
        setError('支付确认失败');
        return;
      }

      onPaymentSuccess(playToken);
    } catch (err: any) {
      setError(err?.response?.data?.message || '支付失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-center justify-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

        <motion.div
          className="relative z-10 w-full max-w-md mx-4 rounded-2xl border border-vod-border bg-vod-card/95 backdrop-blur-xl shadow-2xl overflow-hidden"
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        >
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white/40 hover:text-white transition-colors z-10"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="p-8 text-center">
            <div className="w-16 h-16 rounded-full bg-vod-accent/10 flex items-center justify-center mx-auto mb-6">
              <Lock className="w-8 h-8 text-vod-accent" />
            </div>

            <h2 className="text-xl font-bold text-white mb-2 line-clamp-2">
              {video.title}
            </h2>

            <p className="text-vod-muted text-sm mb-6">该视频为付费内容，购买后即可观看</p>

            <div className="mb-8">
              <span className="text-vod-accent text-5xl font-bold">
                ¥{video.price.toFixed(2)}
              </span>
            </div>

            {error && (
              <div className="mb-4 px-4 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                {error}
              </div>
            )}

            <button
              onClick={handlePurchase}
              disabled={loading}
              className="btn-primary w-full flex items-center justify-center gap-2 py-3 rounded-xl text-base font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <CreditCard className="w-5 h-5" />
                  立即购买
                </>
              )}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
