import React, { useState, useEffect } from 'react';
import { X, Crown, Zap, Check, Star, Layers } from 'lucide-react';

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const UpgradeModal: React.FC<UpgradeModalProps> = ({ isOpen, onClose }) => {
  const [promoCode, setPromoCode] = useState('');
  const [isVisible, setIsVisible] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      requestAnimationFrame(() => setIsVisible(true));
    } else {
      setIsVisible(false);
      const timer = setTimeout(() => setShouldRender(false), 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const handleRedeemPromo = () => {
    if (!promoCode.trim()) return;
    if (typeof window.Android !== 'undefined' && window.Android) {
      window.Android.postMessage(JSON.stringify({ action: 'redeemPromo', promoCode: promoCode.trim() }));
    }
  };

  const handleUpgrade = (plan: 'plus_monthly' | 'pro_monthly') => {
    if (typeof window.Android !== 'undefined' && window.Android) {
      window.Android.postMessage(JSON.stringify({ action: 'upgrade', plan }));
    }
  };

  if (!shouldRender) return null;

  return (
    <div className={`fixed inset-0 z-[100] bg-black/80 backdrop-blur-xl flex items-center justify-center p-6 transition-opacity duration-300 ${isVisible ? 'opacity-100' : 'opacity-0'}`}>
      <div className="w-full max-w-sm bg-black/40 border border-white/10 rounded-[32px] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-6 pt-8 pb-4 text-center relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 active:scale-90 transition-all"
          >
            <X size={18} />
          </button>
          <div className="w-14 h-14 rounded-full bg-yellow-500/10 flex items-center justify-center mx-auto mb-4 border border-yellow-500/20">
            <Crown size={24} className="text-yellow-500" />
          </div>
          <h3 className="text-xl font-black italic uppercase tracking-tighter text-white leading-none">Upgrade Plan</h3>
          <p className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] mt-3 leading-relaxed">Unlock your full potential</p>
        </div>

        {/* Promo Code Section */}
        <div className="px-6 pb-4">
          <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
            <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest mb-3">Promo Code</p>
            <div className="flex gap-2">
              <input
                type="text"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                placeholder="Enter code"
                className="flex-1 h-12 bg-white/5 border border-white/10 rounded-xl px-4 text-white text-sm font-mono focus:outline-none focus:border-[#00E5FF] transition-colors placeholder:text-gray-600 uppercase"
              />
              <button
                onClick={handleRedeemPromo}
                className="h-12 px-5 rounded-xl text-[9px] font-black uppercase tracking-widest active:scale-95 transition-all bg-[#00E5FF] text-black"
              >
                Redeem
              </button>
            </div>
          </div>
        </div>

        {/* Plus Plan */}
        <div className="px-6 pb-4">
          <div className="bg-white/5 border border-[#00E5FF]/30 rounded-2xl p-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-[#00E5FF]/10 flex items-center justify-center border border-[#00E5FF]/20">
                <Zap size={18} className="text-[#00E5FF]" />
              </div>
              <div>
                <h4 className="text-sm font-black text-white uppercase tracking-tight">Plus</h4>
                <p className="text-[10px] font-bold text-gray-500">$2.99 / Month</p>
              </div>
            </div>
            <div className="space-y-1.5 mb-3">
              <div className="flex items-center gap-2">
                <Check size={12} className="text-[#00E5FF]" />
                <span className="text-[11px] font-medium text-gray-400">75 ad-free scans monthly</span>
              </div>
              <div className="flex items-center gap-2">
                <Check size={12} className="text-[#00E5FF]" />
                <span className="text-[11px] font-medium text-gray-400">Fully detailed scans</span>
              </div>
              <div className="flex items-center gap-2">
                <Check size={12} className="text-[#00E5FF]" />
                <span className="text-[11px] font-medium text-gray-400">History and tracking</span>
              </div>
            </div>
            <button
              onClick={() => handleUpgrade('plus_monthly')}
              className="w-full h-12 rounded-xl bg-[#00E5FF]/10 border border-[#00E5FF] text-[10px] font-black text-[#00E5FF] uppercase tracking-widest active:scale-95 transition-all"
            >
              Upgrade
            </button>
          </div>
        </div>

        {/* Pro Plan */}
        <div className="px-6 pb-4">
          <div className="bg-white/5 border border-yellow-500/30 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-yellow-500/10 flex items-center justify-center border border-yellow-500/20">
                  <Star size={18} className="text-yellow-500" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-white uppercase tracking-tight">Pro</h4>
                  <p className="text-[10px] font-bold text-gray-500">$4.99 / Month</p>
                </div>
              </div>
              <div className="px-2 py-1 bg-yellow-500/20 border border-yellow-500/30 rounded-lg">
                <span className="text-[8px] font-black text-yellow-500 uppercase tracking-wider">Popular</span>
              </div>
            </div>
            <div className="space-y-1.5 mb-3">
              <div className="flex items-center gap-2">
                <Check size={12} className="text-yellow-500" />
                <span className="text-[11px] font-medium text-white">150 ad-free scans monthly</span>
              </div>
              <div className="flex items-center gap-2">
                <Check size={12} className="text-yellow-500" />
                <span className="text-[11px] font-medium text-white">Fully detailed scans</span>
              </div>
              <div className="flex items-center gap-2">
                <Check size={12} className="text-yellow-500" />
                <span className="text-[11px] font-medium text-white">History and tracking</span>
              </div>
              <div className="flex items-center gap-2">
                <Layers size={12} className="text-yellow-500" />
                <span className="text-[11px] font-medium text-white">Scan comparisons tracking variances</span>
              </div>
            </div>
            <button
              onClick={() => handleUpgrade('pro_monthly')}
              className="w-full h-12 rounded-xl bg-yellow-500 text-[10px] font-black text-black uppercase tracking-widest active:scale-95 transition-all shadow-[0_0_20px_rgba(234,179,8,0.3)]"
            >
              Upgrade
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

export default UpgradeModal;
