import React, { useState, useEffect, useRef } from 'react';
import { Lightbulb, Sparkles, Camera, Zap, ShieldCheck } from 'lucide-react';

const TipsView: React.FC = () => {
  const [isLandscape, setIsLandscape] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOrientationChange = () => {
      // Direct comparison of dimensions is the most reliable way to detect 
      // if the viewport is physically wider than it is tall in a WebView.
      const landscape = window.innerWidth > window.innerHeight;
      setIsLandscape(landscape);
    };

    // Initial check
    handleOrientationChange();

    // Listen for resize and orientation events
    window.addEventListener('resize', handleOrientationChange);
    window.addEventListener('orientationchange', handleOrientationChange);
    
    // Safety check with ResizeObserver
    const observer = new ResizeObserver(() => handleOrientationChange());
    if (containerRef.current) observer.observe(containerRef.current);

    return () => {
      window.removeEventListener('resize', handleOrientationChange);
      window.removeEventListener('orientationchange', handleOrientationChange);
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={containerRef} className="flex flex-col min-h-full animate-in fade-in duration-500 bg-black">
      {/* Header matching the screenshot style */}
      <div className="px-6 pt-12 pb-8 shrink-0">
        <div className="flex items-center gap-2 mb-2 opacity-80">
          <Lightbulb size={14} className="text-[#00E5FF]" />
          <span className="text-[10px] font-bold tracking-[0.3em] text-[#00E5FF] uppercase">AESTHETIC_GUIDE_V4</span>
        </div>
        <h1 className="text-5xl font-[900] italic tracking-tighter text-white uppercase leading-none">
          Tips & Insights
        </h1>
      </div>

      <div className="px-6 pb-32 flex-1">
        {/* 
          STRICT LAYOUT LOGIC:
          Portrait: 1 tip per row (grid-cols-1)
          Landscape: 2 columns (grid-cols-2)
        */}
        <div className={`grid gap-5 ${isLandscape ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <TipCard 
            icon={<Camera size={22} className="text-[#00E5FF]" />}
            title="Lighting is Everything"
            description="Direct sunlight can be too harsh. Try 'Golden Hour' or soft indoor lighting to highlight facial structure without deep shadows."
            tag="BASICS"
          />
          <TipCard 
            icon={<Sparkles size={22} className="text-[#FFB800]" />}
            title="Find Your Angle"
            description="Symmetry is a key metric. Ensure your camera is eye-level and your head is straight for the most accurate AI score."
            tag="ADVANCED"
          />
          <TipCard 
            icon={<Zap size={22} className="text-[#00FF94]" />}
            title="Background Contrast"
            description="A neutral, non-cluttered background helps the AI focus entirely on your aesthetic features and vibe."
            tag="PRO"
          />
          <TipCard 
            icon={<ShieldCheck size={22} className="text-purple-400" />}
            title="Consistent Tracking"
            description="Scan at similar times of day to see how your style and grooming affect your score over time."
            tag="STRATEGY"
          />
          
          {/* Footer element spanning both columns if landscape */}
          <div className={`${isLandscape ? 'col-span-2' : 'col-span-1'} bg-white/5 border border-dashed border-white/10 rounded-[32px] p-8 text-center mt-4`}>
            <p className="text-[10px] text-gray-500 font-black tracking-[0.4em] uppercase mb-3">More insights coming soon</p>
            <div className="flex justify-center gap-3">
              <div className="w-1.5 h-1.5 bg-[#00E5FF] rounded-full animate-pulse shadow-[0_0_8px_#00E5FF]" />
              <div className="w-1.5 h-1.5 bg-[#00E5FF] rounded-full animate-pulse delay-100 shadow-[0_0_8px_#00E5FF]" />
              <div className="w-1.5 h-1.5 bg-[#00E5FF] rounded-full animate-pulse delay-200 shadow-[0_0_8px_#00E5FF]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const TipCard: React.FC<{ icon: React.ReactNode; title: string; description: string; tag: string }> = ({ 
  icon, title, description, tag 
}) => (
  <div className="bg-[#0A0A0A] border border-white/10 rounded-[32px] p-7 relative overflow-hidden group hover:border-[#00E5FF]/30 transition-all duration-300 h-full flex flex-col">
    {/* Ghost icon in background */}
    <div className="absolute top-0 right-0 p-6 opacity-[0.03] group-hover:opacity-[0.07] transition-opacity pointer-events-none scale-150">
      {icon}
    </div>
    
    <div className="flex items-center justify-between mb-8">
      <div className="p-3.5 bg-black rounded-2xl border border-white/5 shadow-inner">
        {icon}
      </div>
      <div className="px-4 py-1.5 bg-white/10 rounded-full border border-white/5">
        <span className="text-[9px] font-black text-gray-400 tracking-[0.2em] uppercase">
          {tag}
        </span>
      </div>
    </div>

    <h3 className="text-xl font-black text-white mb-4 uppercase tracking-tighter leading-tight">
      {title}
    </h3>
    <p className="text-sm text-gray-400 leading-relaxed uppercase tracking-tight font-medium">
      {description}
    </p>
  </div>
);

export default TipsView;