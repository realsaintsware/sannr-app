import React, { useEffect } from 'react';
import {
  ChevronLeft, ScanLine, Info, Activity, Fingerprint, Crosshair,
  TrendingUp, Sparkles, AlertTriangle, Layers, Dumbbell,
  Accessibility, Shirt
} from 'lucide-react';
import { ScanResult, ComparisonResult } from '../types';
import { useOrientation } from '../hooks/useOrientation';

interface ComparisonViewProps {
  recent: ScanResult;
  older: ScanResult;
  result: ComparisonResult;
  onBack: () => void;
}

const ComparisonView: React.FC<ComparisonViewProps> = ({ recent, older, result, onBack }) => {
  const { isLandscape, containerRef } = useOrientation();

  // Force scroll to top on mount to ensure hero starts at the top
  useEffect(() => {
    window.scrollTo(0, 0);
    // Secondary safety for mobile WebViews
    const timer = setTimeout(() => window.scrollTo(0, 0), 10);
    return () => clearTimeout(timer);
  }, []);

  // Landscape layout - Hero fixed on left, content scrolls on right
  if (isLandscape) {
    return (
      <div ref={containerRef} className="fixed inset-0 flex flex-row bg-black animate-in fade-in duration-500">
        {/* Hero - Left Half with stacked images */}
        <div className="w-1/2 h-full relative shrink-0 flex flex-col">
          {/* Header */}
          <div className="px-4 py-4 flex items-center justify-between z-50 bg-black/80 backdrop-blur-md border-b border-white/5">
            <button
              onClick={onBack}
              className="p-2 bg-white/5 rounded-full border border-white/10 text-white active:scale-90 transition-all hover:bg-white/10"
            >
              <ChevronLeft size={18} />
            </button>
            <div className="text-center">
              <h2 className="text-xs font-black italic tracking-[0.15em] text-white uppercase">Aesthetic Drift</h2>
              <p className="text-[7px] font-bold text-gray-500 uppercase tracking-widest">Variance Report</p>
            </div>
            <div className="w-9" />
          </div>

          {/* Stacked Images */}
          <div className="flex-1 flex flex-row overflow-hidden">
            {/* RECENT IMAGE */}
            <div className="flex-1 relative overflow-hidden border-r border-white/5">
              <img
                src={recent.img}
                className="w-full h-full object-cover object-top"
                alt="Recent"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/30" />

              <div className="absolute bottom-6 left-3 z-20">
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00E5FF] animate-pulse shadow-[0_0_8px_#00E5FF]" />
                  <span className="text-[7px] font-black text-[#00E5FF] uppercase tracking-[0.2em]">Latest</span>
                </div>
                <div className="text-[9px] font-black text-white uppercase tracking-tighter drop-shadow-md">
                  {recent.image_date || 'Current'}
                </div>
              </div>
            </div>

            {/* OLDER IMAGE */}
            <div className="flex-1 relative overflow-hidden">
              <img
                src={older.img}
                className="w-full h-full object-cover object-top opacity-80"
                alt="Older"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/30" />

              <div className="absolute bottom-6 right-3 z-20 text-right">
                <div className="flex items-center justify-end gap-1.5 mb-1">
                  <span className="text-[7px] font-black text-gray-400 uppercase tracking-[0.2em]">Baseline</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-gray-600" />
                </div>
                <div className="text-[9px] font-black text-white uppercase tracking-tighter drop-shadow-md">
                  {older.image_date || older.date}
                </div>
              </div>
            </div>

            {/* HUD OVERLAY */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-30">
              <div className="flex flex-col items-center">
                <div className="w-px h-12 bg-gradient-to-t from-[#00E5FF] to-transparent" />
                <div className="w-8 h-8 rounded-full border border-[#00E5FF]/50 bg-black/40 backdrop-blur-md flex items-center justify-center">
                  <Crosshair size={14} className="text-[#00E5FF] animate-pulse" />
                </div>
                <div className="w-px h-12 bg-gradient-to-b from-[#00E5FF] to-transparent" />
              </div>
            </div>
          </div>
        </div>

        {/* Content - Right Half Scrollable */}
        <div className="w-1/2 h-full overflow-y-auto bg-black">
          <div className="px-6 pt-8 pb-32">
            {/* Content Card */}
            <div className="bg-white/[0.03] backdrop-blur-2xl border border-white/10 rounded-3xl p-6 shadow-2xl">
              <div className="flex items-center gap-2 mb-4">
                <Fingerprint size={14} className="text-[#00E5FF]" />
                <span className="text-[9px] font-black text-gray-500 tracking-[0.2em] uppercase">Variance Analysis</span>
              </div>

              <h2 className="text-xl font-black italic text-white uppercase tracking-tighter leading-tight mb-4">
                Vector Transformation Summary
              </h2>

              <div className="p-4 bg-white/5 rounded-2xl border border-white/5 mb-8">
                <p className="text-white/80 text-xs leading-relaxed font-medium uppercase tracking-tight italic">
                  "{result.summary}"
                </p>
              </div>

              <div className="space-y-6">
                <ComparisonRow
                  icon={<TrendingUp size={16} className="text-[#00FF94]" />}
                  label="Complexion & Clarity"
                  value={result.complexion}
                />
                <ComparisonRow
                  icon={<Sparkles size={16} className="text-[#FFB800]" />}
                  label="Wrinkles & Texture"
                  value={result.wrinkles}
                />
                <ComparisonRow
                  icon={<Activity size={16} className="text-[#00E5FF]" />}
                  label="Facial Fat & Volume"
                  value={result.facialFat}
                />
                <ComparisonRow
                  icon={<Fingerprint size={16} className="text-purple-400" />}
                  label="Coloring & Depth"
                  value={result.coloring}
                />
                <ComparisonRow
                  icon={<Layers size={16} className="text-[#00FF94]" />}
                  label="Body Composition"
                  value={result.bodyComposition}
                />
                <ComparisonRow
                  icon={<Dumbbell size={16} className="text-[#FFB800]" />}
                  label="Musculature"
                  value={result.musculature}
                />
                <ComparisonRow
                  icon={<Accessibility size={16} className="text-[#00E5FF]" />}
                  label="Posture"
                  value={result.posture}
                />
                <ComparisonRow
                  icon={<Shirt size={16} className="text-pink-400" />}
                  label="Style Impact"
                  value={result.styleImpact}
                />
              </div>
            </div>

            {/* Action Footer */}
            <div className="mt-8">
              <button
                onClick={onBack}
                className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center gap-2 text-[10px] font-black text-gray-400 uppercase tracking-widest active:scale-95 transition-all"
              >
                Close Report
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Portrait layout - original stacked design
  return (
    <div ref={containerRef} className="relative w-full flex flex-col bg-black min-h-screen animate-in fade-in duration-500 pb-32 overflow-x-hidden">
      {/* HEADER - Relative to ensure hero starts exactly after it in flow */}
      <div className="px-6 pt-10 pb-6 flex items-center justify-between z-50 bg-black border-b border-white/5">
        <button
          onClick={onBack}
          className="p-3 bg-white/5 rounded-full border border-white/10 text-white active:scale-90 transition-all hover:bg-white/10"
        >
          <ChevronLeft size={20} />
        </button>
        <div className="text-center">
          <h2 className="text-sm font-black italic tracking-[0.2em] text-white uppercase">Aesthetic Drift</h2>
          <p className="text-[8px] font-bold text-gray-500 uppercase tracking-widest mt-0.5">Vector Variance Report</p>
        </div>
        <div className="w-11" /> {/* Spacer for balance */}
      </div>

      {/* HERO SIDE-BY-SIDE - Increased height and object-top for better face visibility */}
      <div className="relative w-full h-[520px] overflow-hidden flex bg-gray-950 shrink-0">
        {/* RECENT IMAGE */}
        <div className="flex-1 relative overflow-hidden h-full border-r border-white/5">
          <img
            src={recent.img}
            className="w-full h-full object-cover object-top"
            alt="Recent"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/30" />

          <div className="absolute bottom-10 left-4 z-20">
            <div className="flex items-center gap-1.5 mb-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00E5FF] animate-pulse shadow-[0_0_8px_#00E5FF]" />
              <span className="text-[7px] font-black text-[#00E5FF] uppercase tracking-[0.2em]">Latest</span>
            </div>
            <div className="text-[10px] font-black text-white uppercase tracking-tighter drop-shadow-md">
              {recent.image_date || 'Current'}
            </div>
          </div>
        </div>

        {/* OLDER IMAGE */}
        <div className="flex-1 relative overflow-hidden h-full">
          <img
            src={older.img}
            className="w-full h-full object-cover object-top opacity-80"
            alt="Older"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/30" />

          <div className="absolute bottom-10 right-4 z-20 text-right">
            <div className="flex items-center justify-end gap-1.5 mb-1">
              <span className="text-[7px] font-black text-gray-400 uppercase tracking-[0.2em]">Baseline</span>
              <span className="w-1.5 h-1.5 rounded-full bg-gray-600" />
            </div>
            <div className="text-[10px] font-black text-white uppercase tracking-tighter drop-shadow-md">
              {older.image_date || older.date}
            </div>
          </div>
        </div>

        {/* HUD OVERLAY */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-30">
          <div className="flex flex-col items-center">
            <div className="w-px h-20 bg-gradient-to-t from-[#00E5FF] to-transparent" />
            <div className="w-10 h-10 rounded-full border border-[#00E5FF]/50 bg-black/40 backdrop-blur-md flex items-center justify-center">
              <Crosshair size={16} className="text-[#00E5FF] animate-pulse" />
            </div>
            <div className="w-px h-20 bg-gradient-to-b from-[#00E5FF] to-transparent" />
          </div>
        </div>
      </div>

      {/* CONTENT CARD - Slightly reduced negative margin to prevent excessive "push up" */}
      <div className="px-6 -mt-6 relative z-30">
        <div className="bg-white/[0.03] backdrop-blur-2xl border border-white/10 rounded-3xl p-6 shadow-2xl">
          <div className="flex items-center gap-2 mb-4">
            <Fingerprint size={14} className="text-[#00E5FF]" />
            <span className="text-[9px] font-black text-gray-500 tracking-[0.2em] uppercase">Variance Analysis</span>
          </div>

          <h2 className="text-xl font-black italic text-white uppercase tracking-tighter leading-tight mb-4">
            Vector Transformation Summary
          </h2>

          <div className="p-4 bg-white/5 rounded-2xl border border-white/5 mb-8">
            <p className="text-white/80 text-xs leading-relaxed font-medium uppercase tracking-tight italic">
              "{result.summary}"
            </p>
          </div>

          <div className="space-y-6">
             <ComparisonRow
              icon={<TrendingUp size={16} className="text-[#00FF94]" />}
              label="Complexion & Clarity"
              value={result.complexion}
            />
            <ComparisonRow
              icon={<Sparkles size={16} className="text-[#FFB800]" />}
              label="Wrinkles & Texture"
              value={result.wrinkles}
            />
            <ComparisonRow
              icon={<Activity size={16} className="text-[#00E5FF]" />}
              label="Facial Fat & Volume"
              value={result.facialFat}
            />
            <ComparisonRow
              icon={<Fingerprint size={16} className="text-purple-400" />}
              label="Coloring & Depth"
              value={result.coloring}
            />
            <ComparisonRow
              icon={<Layers size={16} className="text-[#00FF94]" />}
              label="Body Composition"
              value={result.bodyComposition}
            />
            <ComparisonRow
              icon={<Dumbbell size={16} className="text-[#FFB800]" />}
              label="Musculature"
              value={result.musculature}
            />
            <ComparisonRow
              icon={<Accessibility size={16} className="text-[#00E5FF]" />}
              label="Posture"
              value={result.posture}
            />
            <ComparisonRow
              icon={<Shirt size={16} className="text-pink-400" />}
              label="Style Impact"
              value={result.styleImpact}
            />
          </div>
        </div>
      </div>

      {/* ACTION FOOTER */}
      <div className="px-6 mt-8">
        <button
          onClick={onBack}
          className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center gap-2 text-[10px] font-black text-gray-400 uppercase tracking-widest active:scale-95 transition-all"
        >
          Close Report
        </button>
      </div>
    </div>
  );
};

const ComparisonRow: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({ icon, label, value }) => (
  <div className="space-y-2">
    <div className="flex items-center gap-2 opacity-60">
      {icon}
      <span className="text-[11px] font-bold text-gray-400 tracking-widest uppercase">{label}</span>
    </div>
    <p className="text-[13px] text-white leading-relaxed pl-6 border-l border-white/10 ml-2">
      {value || "No significant variance detected."}
    </p>
  </div>
);

export default ComparisonView;