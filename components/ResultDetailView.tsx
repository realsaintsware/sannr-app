import { Share2, ScanLine, Activity, User, Zap, Star, ChevronUp, ChevronDown, ChevronLeft, Layers, X, Loader2, Check, AlertCircle, Calendar, RefreshCw, FileText, Lightbulb } from 'lucide-react';
import React, { useState, useRef, useEffect } from 'react';
import { ScanResult, ComparisonResult } from '../types';
import { compareAesthetics } from '../services/saintsServices';
import ComparisonView from './ComparisonView';
import { useOrientation } from '../hooks/useOrientation';
import { useModalState } from '../hooks/useModal';

// --- Qualitative label helpers (matching old Kotlin MetricBadgeRow logic) ---

function symmetryLabel(v: number): { text: string; closeness: number } {
  const text = v <= 6 ? 'excellent' : v <= 12 ? 'good' : v <= 25 ? 'fair' : 'poor';
  const closeness = Math.max(0, Math.min(1, 1 - v / 25));
  return { text, closeness };
}

function mouthFaceWidthLabel(vPct: number): { text: string; closeness: number } {
  const text = vPct >= 33 && vPct <= 45 ? 'ideal' : vPct < 33 ? 'narrower than ideal' : 'wider than ideal';
  let closeness: number;
  if (vPct >= 33 && vPct <= 45) {
    closeness = 1;
  } else if (vPct >= 28 && vPct < 33) {
    closeness = (vPct - 28) / (33 - 28);
  } else if (vPct > 45 && vPct <= 50) {
    closeness = (50 - vPct) / (50 - 45);
  } else {
    closeness = 0;
  }
  return { text, closeness: Math.max(0, Math.min(1, closeness)) };
}

function signedDeviationPct(value: number, ideal: number): number {
  return ((value - ideal) / ideal) * 100;
}

function qualitativeDevLabel(signedPct: number, lowWord: string, hiWord: string): string {
  const abs = Math.abs(signedPct);
  if (abs < 5) return 'ideal';
  const word = signedPct < 0 ? lowWord : hiWord;
  if (abs < 15) return `slightly ${word}`;
  return word;
}

function closenessFromDev(signedPct: number, capPct: number = 30): number {
  return Math.max(0, Math.min(1, 1 - Math.abs(signedPct) / capPct));
}

function closenessColor(c: number): string {
  if (c >= 0.7) return 'text-[#00FF94]';
  if (c >= 0.4) return 'text-[#FFD700]';
  return 'text-[#FF4B4B]';
}

interface ResultDetailViewProps {
  scan: ScanResult;
  history: ScanResult[];
  onBack: () => void;
  onUpdateScan: (scan: ScanResult) => void;
  swToken?: string;
}

const ResultDetailView: React.FC<ResultDetailViewProps> = ({ scan, history, onBack, onUpdateScan, swToken }) => {
  console.log("[SANNR DEBUG] ResultDetailView received scan:", JSON.stringify(scan, null, 2));

  const { isLandscape, containerRef } = useOrientation();
  const [scanExpanded, setScanExpanded] = useState(false);
  const [isDateExpanded, setIsDateExpanded] = useState(false);
  const [positiveMarkersExpanded, setPositiveMarkersExpanded] = useState(true);
  const [negativeMarkersExpanded, setNegativeMarkersExpanded] = useState(true);
  const [suggestionsExpanded, setSuggestionsExpanded] = useState(true);
  const [resourcesExpanded, setResourcesExpanded] = useState(true);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [showEditDateModal, setShowEditDateModal] = useState(false);
  const [selectedForComparison, setSelectedForComparison] = useState<ScanResult | null>(null);
  const [isComparing, setIsComparing] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [comparisonResult, setComparisonResult] = useState<ComparisonResult | null>(null);

  // Fade in/out state for modals
  const [compareModalVisible, setCompareModalVisible] = useState(false);
  const [compareModalRender, setCompareModalRender] = useState(false);
  const [dateModalVisible, setDateModalVisible] = useState(false);
  const [dateModalRender, setDateModalRender] = useState(false);

  // Register modals with context
  useModalState(showCompareModal);
  useModalState(showEditDateModal);

  useEffect(() => {
    if (showCompareModal) {
      setCompareModalRender(true);
      requestAnimationFrame(() => setCompareModalVisible(true));
    } else {
      setCompareModalVisible(false);
      const timer = setTimeout(() => setCompareModalRender(false), 300);
      return () => clearTimeout(timer);
    }
  }, [showCompareModal]);

  useEffect(() => {
    if (showEditDateModal) {
      setDateModalRender(true);
      requestAnimationFrame(() => setDateModalVisible(true));
    } else {
      setDateModalVisible(false);
      const timer = setTimeout(() => setDateModalRender(false), 300);
      return () => clearTimeout(timer);
    }
  }, [showEditDateModal]);
  
  // Carousel States
  const [activeMarkerIndex, setActiveMarkerIndex] = useState(0);
  const [activeNegativeIndex, setActiveNegativeIndex] = useState(0);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(0);
  const [activeResourceIndex, setActiveResourceIndex] = useState(0);
  
  const carouselRef = useRef<HTMLDivElement>(null);
  const negativeCarouselRef = useRef<HTMLDivElement>(null);
  const suggestionCarouselRef = useRef<HTMLDivElement>(null);
  const resourceCarouselRef = useRef<HTMLDivElement>(null);
  const shareRef = useRef<HTMLDivElement>(null);

  // Edit Date State
  const [tempDate, setTempDate] = useState(scan?.image_date ?? new Date().toISOString().split('T')[0]);

  // Keep edit-date modal in sync when navigating between scans
  useEffect(() => {
    setTempDate(scan?.image_date ?? new Date().toISOString().split('T')[0]);
  }, [scan?.id, scan?.image_date]);


  // Draggable State for the HUD
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartPos = useRef({ x: 0, y: 0 });
  const boxStartPos = useRef({ x: 0, y: 0 });
  const dragThreshold = 5;
  const hasMoved = useRef(false);

  // SVG Progress Ring
  const size = 64; 
  const strokeWidth = 5;
  const center = size / 2;
  const radius = center - strokeWidth;
  const circumference = 2 * Math.PI * radius;
  const scoreValue = typeof scan?.overall_rating === 'number' ? scan.overall_rating : 0;
  const offset = circumference - (scoreValue / 10) * circumference;

  const handlePointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    hasMoved.current = false;
    dragStartPos.current = { x: e.clientX, y: e.clientY };
    boxStartPos.current = { x: pos.x, y: pos.y };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartPos.current.x;
    const dy = e.clientY - dragStartPos.current.y;
    if (Math.abs(dx) > dragThreshold || Math.abs(dy) > dragThreshold) hasMoved.current = true;
    setPos({ x: boxStartPos.current.x + dx, y: boxStartPos.current.y + dy });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    setIsDragging(false);
    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    if (!hasMoved.current) setScanExpanded(!scanExpanded);
  };

  const handleShare = async () => {
    if (!shareRef.current || isSharing) return;
    setIsSharing(true);
    try {
      // @ts-ignore
      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(shareRef.current, {
        useCORS: true,
        backgroundColor: '#000',
        scale: 2,
        logging: false,
        onclone: (clonedDoc: Document) => {
          // Hide standard UI elements that shouldn't be in the final image
          const toHide = clonedDoc.querySelectorAll('.no-share');
          toHide.forEach(el => (el as HTMLElement).style.display = 'none');
          
          // Show the watermarks only for share
          const watermark = clonedDoc.querySelector('.share-watermark');
          if (watermark) (watermark as HTMLElement).style.opacity = '1';

          // Ensure HUD is visible and expanded in the share
          const shareHud = clonedDoc.querySelector('.share-hud') as HTMLElement;
          if (shareHud) {
            shareHud.style.display = 'block';
            shareHud.style.opacity = '1';
            // Subtle lift for expanded state in share capture
            shareHud.style.transform = 'translate3d(0px, -20px, 0)';
            
            const expandedPart = shareHud.querySelector('.hud-expanded-content') as HTMLElement;
            if (expandedPart) expandedPart.style.display = 'block';
            
            const arrowUp = shareHud.querySelector('.hud-arrow-up') as HTMLElement;
            const arrowDown = shareHud.querySelector('.hud-arrow-down') as HTMLElement;
            if (arrowUp) arrowUp.style.display = 'block';
            if (arrowDown) arrowDown.style.display = 'none';
          }

          // Show the extra technical details list at the bottom if desired
          const techDetails = clonedDoc.querySelector('.share-technical-details');
          if (techDetails) (techDetails as HTMLElement).style.display = 'grid';
          
          // Layout adjustment for capture container
          const shareTarget = clonedDoc.querySelector('[data-share-container]');
          if (shareTarget) (shareTarget as HTMLElement).style.paddingBottom = '40px';
        }
      });
      const link = document.createElement('a');
      link.download = `sannr-eval-${scan.id}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      console.error("Share capture failed", err);
    } finally {
      setIsSharing(false);
    }
  };

  const handleStartComparison = async () => {
    if (!selectedForComparison) return;
    setIsComparing(true);
    try {
      const isScanMoreRecent = (scan.image_date || '') >= (selectedForComparison.image_date || '');
      const recentImg = isScanMoreRecent ? scan.img : selectedForComparison.img;
      const olderImg = isScanMoreRecent ? selectedForComparison.img : scan.img;

      if (!swToken) {
        throw new Error("Not authorized. Please restart the app.");
      }
      const res = await compareAesthetics(recentImg, olderImg, swToken);
      setComparisonResult(res);
      setShowCompareModal(false);
    } catch (err) {
      console.error(err);
      alert("Aesthetic comparison failed.");
    } finally {
      setIsComparing(false);
    }
  };

  const handleUpdateDate = () => {
    // Update native/Room
    if (typeof window.Android !== 'undefined' && window.Android) {
      console.log("[SANNR DEBUG] updateScanDate scanId:", scan.id, "date:", tempDate);
      window.Android?.postMessage(
        JSON.stringify({
          action: 'updateScanDate',
          scanId: scan.id,
          date: tempDate
        })
      );
    }
    // Update local state for immediate UI feedback
    onUpdateScan({ ...scan, image_date: tempDate });
    setShowEditDateModal(false);
  };

  const handleCarouselScroll = () => {
    if (!carouselRef.current) return;
    const width = carouselRef.current.offsetWidth;
    const scrollLeft = carouselRef.current.scrollLeft;
    const index = Math.round(scrollLeft / (width * 0.85));
    if (index !== activeMarkerIndex) setActiveMarkerIndex(index);
  };

  const handleNegativeCarouselScroll = () => {
    if (!negativeCarouselRef.current) return;
    const width = negativeCarouselRef.current.offsetWidth;
    const scrollLeft = negativeCarouselRef.current.scrollLeft;
    const index = Math.round(scrollLeft / (width * 0.85));
    if (index !== activeNegativeIndex) setActiveNegativeIndex(index);
  };

  const handleSuggestionCarouselScroll = () => {
    if (!suggestionCarouselRef.current) return;
    const width = suggestionCarouselRef.current.offsetWidth;
    const scrollLeft = suggestionCarouselRef.current.scrollLeft;
    const index = Math.round(scrollLeft / (width * 0.85));
    if (index !== activeSuggestionIndex) setActiveSuggestionIndex(index);
  };

  const handleResourceCarouselScroll = () => {
    if (!resourceCarouselRef.current) return;
    const width = resourceCarouselRef.current.offsetWidth;
    const scrollLeft = resourceCarouselRef.current.scrollLeft;
    const index = Math.round(scrollLeft / (width * 0.85));
    if (index !== activeResourceIndex) setActiveResourceIndex(index);
  };

  const formatDateString = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase();
    } catch {
      return dateStr.toUpperCase();
    }
  };

  if (comparisonResult) {
    const isScanMoreRecent = (scan.image_date || '') >= (selectedForComparison?.image_date || '');
    const recentObj = isScanMoreRecent ? scan : selectedForComparison!;
    const olderObj = isScanMoreRecent ? selectedForComparison! : scan;

    return (
      <ComparisonView 
        recent={recentObj} 
        older={olderObj} 
        result={comparisonResult} 
        onBack={() => setComparisonResult(null)} 
      />
    );
  }

  // If scan is missing (race condition or bad selection), show a safe fallback instead of a blank screen.
  if (!scan) {
    return (
      <div className="fixed inset-0 bg-black text-white flex flex-col">
        <div className="px-6 pt-10 pb-4 flex items-center justify-between border-b border-white/10 bg-black/60 backdrop-blur">
          <button
            onClick={onBack}
            className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center"
            aria-label="Back"
          >
            <ChevronLeft size={20} className="text-white" />
          </button>
          <div className="text-center">
            <div className="text-[11px] font-black tracking-[0.25em] uppercase text-white/80">Result</div>
            <div className="text-[8px] font-mono text-white/40 tracking-widest uppercase">no scan loaded</div>
          </div>
          <div className="w-12 h-12" />
        </div>

        <div className="flex-1 flex items-center justify-center px-8">
          <div className="max-w-sm w-full bg-white/5 border border-white/10 rounded-2xl p-6 text-center">
            <div className="text-lg font-black italic tracking-tight">Nothing to display</div>
            <p className="text-white/60 text-sm mt-2">
              This usually means the selected scan doesn’t exist in Room yet, or the selection payload was empty.
            </p>
            <button
              onClick={onBack}
              className="mt-5 w-full h-12 rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 transition font-black uppercase tracking-widest text-[10px]"
            >
              Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Subtle lift for expansion to prevent overlapping focus areas while keeping metrics visible
  const expansionLift = scanExpanded ? -20 : 0;

  // Landscape: side-by-side with fixed hero, Portrait: stacked vertical scroll
  if (isLandscape) {
    return (
      <div ref={containerRef} className="fixed inset-0 flex flex-row bg-black">
        {/* Hero - Left Half Fixed */}
        <div className="w-1/2 h-full relative shrink-0">
          <img
            src={scan.img}
            className="absolute inset-0 w-full h-full object-cover"
            alt="Subject"
          />

          {/* Back Button */}
          <div className="absolute top-10 left-6 z-20">
            <button
              onClick={onBack}
              className="p-3 bg-black/40 backdrop-blur-md rounded-full border border-white/10 text-white active:scale-90 transition-all group"
            >
              <ChevronLeft size={20} className="group-hover:-translate-x-0.5 transition-transform" />
            </button>
          </div>

          {/* Action Buttons */}
          <div className="absolute top-10 right-6 z-20 flex flex-col items-end gap-3">
            <button
              onClick={() => setShowCompareModal(true)}
              className="p-3 bg-black/40 backdrop-blur-md rounded-full border border-white/10 text-[#00E5FF] active:scale-90 transition-transform flex items-center justify-center shadow-xl"
            >
              <Layers size={20} />
            </button>
            <button
              onClick={() => {
                setTempDate(scan.image_date);
                setShowEditDateModal(true);
              }}
              className="p-3 bg-black/40 backdrop-blur-md rounded-full border border-white/10 text-[#00E5FF] active:scale-90 transition-transform flex items-center justify-center shadow-xl"
            >
              <Calendar size={20} />
            </button>
          </div>

          {/* HUD */}
          <div
            className="absolute bottom-[50px] left-6 z-50 touch-none select-none"
            style={{
              transform: `translate3d(${pos.x}px, ${pos.y + expansionLift}px, 0)`,
              transition: isDragging ? 'none' : 'transform 0.3s cubic-bezier(0.2, 0, 0.2, 1)'
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
          >
            <div className="bg-black/60 backdrop-blur-xl border border-white/10 p-2.5 rounded-2xl w-[170px] shadow-2xl shadow-black opacity-80 group active:opacity-100 transition-opacity">
              <div className="flex flex-col">
                <div className="w-full flex items-center justify-between pb-1 mb-1 border-b border-white/5 cursor-grab">
                  <div className="flex items-center space-x-2 pointer-events-none">
                    <ScanLine size={14} className="text-[#00E5FF] animate-pulse" />
                    <span className="text-white text-[9px] font-black tracking-[0.2em] uppercase whitespace-nowrap">VECTOR_STATUS</span>
                  </div>
                  <div className="pointer-events-none">
                    {scanExpanded ? <ChevronUp size={12} className="text-white/50" /> : <ChevronDown size={12} className="text-white/50" />}
                  </div>
                </div>
                <VectorStatusMetrics scan={scan} scanExpanded={scanExpanded} />
              </div>
            </div>
          </div>
        </div>

        {/* Content - Right Half Scrollable */}
        <div className="w-1/2 h-full overflow-y-auto bg-black">
          {/* Score Card */}
          <div className="relative z-30 px-6 pt-10 mb-6">
            <div className="bg-black/60 backdrop-blur-xl border border-white/10 rounded-3xl p-5 shadow-2xl">
              <div className="flex items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Star size={10} className="text-[#00E5FF] fill-[#00E5FF]" />
                    <span className="text-[9px] font-black text-[#00E5FF] tracking-[0.2em] whitespace-nowrap">Evaluation Vector</span>
                  </div>
                  <h2 className="text-xl font-black text-white italic tracking-tighter leading-tight break-words">
                    {scan.image_summary || "Vector Analysis Complete"}
                  </h2>
                </div>
                <div className="relative shrink-0 w-16 h-16 flex items-center justify-center">
                  <div className="absolute inset-0 bg-[#00E5FF] rounded-full blur-xl opacity-20 pointer-events-none" />
                  <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90 z-10 overflow-visible">
                    <circle cx={center} cy={center} r={radius} stroke="rgba(255,255,255,0.08)" strokeWidth={strokeWidth} fill="transparent" />
                    <circle cx={center} cy={center} r={radius} stroke="#00E5FF" strokeWidth={strokeWidth} fill="transparent" strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round" style={{ filter: 'drop-shadow(0 0 4px rgba(0, 229, 255, 0.6))' }} className="transition-all duration-1000 ease-out" />
                  </svg>
                  <div className="absolute inset-0 z-20 flex items-center justify-center">
                    <span className="text-lg font-black text-white leading-none tracking-tighter text-center">
                      {scoreValue.toFixed(1)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Attribute Pills */}
          <div className="px-6 mb-6">
            <div className="grid grid-cols-3 gap-3">
              <AttributePill icon={<Activity size={22} />} label="FACE" value={`${(scan.facial_structure_rating ?? 0).toFixed(1)}`} />
              <AttributePill icon={<Zap size={22} />} label="VIBE" value={`${(scan.presence_vibe_rating ?? 0).toFixed(1)}`} />
              <AttributePill icon={<User size={22} />} label="BODY" value={`${(scan.physique_rating ?? 0).toFixed(1)}`} />
            </div>
          </div>

          {/* Feedback Sections */}
          <div className="px-6 pb-32">
            <div className="space-y-8">
              {/* Evaluator Summary */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <ScanLine size={16} className="text-gray-500" />
                  <h3 className="text-xs font-bold text-gray-500 tracking-[0.2em]">Evaluator Summary</h3>
                </div>
                <div className="bg-white/5 border border-white/10 rounded-2xl p-6 relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                    <RefreshCw size={48} />
                  </div>
                  <p className="text-white/90 text-base leading-normal font-medium tracking-tight font-summary">
                    {scan.evaluator_summary}
                  </p>
                </div>
              </div>

              {/* Positive Markers */}
              <div className="space-y-4">
                <button
                  onClick={() => setPositiveMarkersExpanded(!positiveMarkersExpanded)}
                  className="w-full flex items-center justify-between group active:scale-95 transition-transform px-1"
                >
                  <div className="flex items-center gap-2">
                    <Check size={16} className="text-[#00FF94]" />
                    <h3 className="text-xs font-bold text-gray-500 tracking-[0.2em] uppercase">
                      Positive Identifiers ({scan.positive_feedback?.length || 0})
                    </h3>
                  </div>
                  <ChevronDown size={16} className={`text-gray-600 transition-transform duration-300 ${positiveMarkersExpanded ? 'rotate-180' : ''}`} />
                </button>
                {positiveMarkersExpanded && (
                  <div className="space-y-2">
                    {scan.positive_feedback?.map((f, i) => (
                      <div key={i} className="bg-white/5 border border-white/10 rounded-2xl p-4">
                        <p className="text-white/90 text-sm leading-relaxed font-medium tracking-tight italic">"{f}"</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Negative Markers */}
              <div className="space-y-4">
                <button
                  onClick={() => setNegativeMarkersExpanded(!negativeMarkersExpanded)}
                  className="w-full flex items-center justify-between group active:scale-95 transition-transform px-1"
                >
                  <div className="flex items-center gap-2">
                    <AlertCircle size={16} className="text-[#FF4B4B]" />
                    <h3 className="text-xs font-bold text-gray-500 tracking-[0.2em] uppercase">
                      Critical Variance ({scan.negative_feedback?.length || 0})
                    </h3>
                  </div>
                  <ChevronDown size={16} className={`text-gray-600 transition-transform duration-300 ${negativeMarkersExpanded ? 'rotate-180' : ''}`} />
                </button>
                {negativeMarkersExpanded && (
                  <div className="space-y-2">
                    {scan.negative_feedback?.map((f, i) => (
                      <div key={i} className="bg-white/5 border border-white/10 rounded-2xl p-4">
                        <p className="text-white/90 text-sm leading-relaxed font-medium tracking-tight italic">"{f}"</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Suggestions */}
              <div className="space-y-4">
                <button
                  onClick={() => setSuggestionsExpanded(!suggestionsExpanded)}
                  className="w-full flex items-center justify-between group active:scale-95 transition-transform px-1"
                >
                  <div className="flex items-center gap-2">
                    <Lightbulb size={16} className="text-[#00E5FF]" />
                    <h3 className="text-xs font-bold text-gray-500 tracking-[0.2em] uppercase">
                      Optimized Roadmap ({scan.suggestions?.length || 0})
                    </h3>
                  </div>
                  <ChevronDown size={16} className={`text-gray-600 transition-transform duration-300 ${suggestionsExpanded ? 'rotate-180' : ''}`} />
                </button>
                {suggestionsExpanded && (
                  <div className="space-y-2">
                    {scan.suggestions?.map((f, i) => (
                      <div key={i} className="bg-white/5 border border-white/10 rounded-2xl p-4">
                        <p className="text-white/90 text-sm leading-relaxed font-medium tracking-tight italic">"{f}"</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Resources */}
              <div className="space-y-4">
                <button
                  onClick={() => setResourcesExpanded(!resourcesExpanded)}
                  className="w-full flex items-center justify-between group active:scale-95 transition-transform px-1"
                >
                  <div className="flex items-center gap-2">
                    <FileText size={16} className="text-gray-500" />
                    <h3 className="text-xs font-bold text-gray-500 tracking-[0.2em] uppercase">
                      Scientific Context ({scan.resources?.length || 0})
                    </h3>
                  </div>
                  <ChevronDown size={16} className={`text-gray-600 transition-transform duration-300 ${resourcesExpanded ? 'rotate-180' : ''}`} />
                </button>
                {resourcesExpanded && (
                  <div className="space-y-2">
                    {scan.resources?.map((r, i) => (
                      <div key={i} className="bg-white/5 border border-white/10 rounded-2xl p-4">
                        <p className="text-gray-400 text-[10px] leading-relaxed font-mono uppercase tracking-tight">{r}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Edit Date Modal */}
        {dateModalRender && (
          <div className={`fixed inset-0 z-[110] bg-black/60 backdrop-blur-xl flex items-center justify-center p-6 transition-opacity duration-300 ${dateModalVisible ? 'opacity-100' : 'opacity-0'}`}>
            <div className="w-full max-w-sm bg-black/40 backdrop-blur-3xl border border-white/10 rounded-[32px] overflow-hidden shadow-[0_0_50px_rgba(0,0,0,0.5)]">
              <div className="px-6 pt-8 pb-4 text-center">
                <div className="w-12 h-12 rounded-full bg-[#00E5FF]/10 flex items-center justify-center mx-auto mb-4 border border-[#00E5FF]/20">
                  <Calendar size={20} className="text-[#00E5FF]" />
                </div>
                <h3 className="text-xl font-black italic uppercase tracking-tighter text-white">Temporal Calibration</h3>
                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-1">Adjust vector capture timestamp</p>
              </div>
              <div className="p-8 space-y-6">
                <div className="relative group">
                  <input
                    type="date"
                    value={tempDate}
                    onChange={(e) => setTempDate(e.target.value)}
                    className="w-full h-16 bg-white/5 border border-white/10 rounded-2xl px-5 text-white font-mono text-lg focus:outline-none focus:border-[#00E5FF] transition-colors appearance-none"
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => setShowEditDateModal(false)}
                    className="flex-1 h-14 rounded-2xl border border-white/10 bg-white/5 text-[10px] font-black text-gray-400 uppercase tracking-widest active:scale-95 transition-all"
                  >
                    Abort
                  </button>
                  <button
                    onClick={handleUpdateDate}
                    className="flex-1 h-14 rounded-2xl bg-[#00E5FF] text-[10px] font-black text-black uppercase tracking-widest active:scale-95 transition-all shadow-[0_0_20px_rgba(0,229,255,0.4)]"
                  >
                    Calibrate
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Comparison Modal */}
        {compareModalRender && (
          <div className={`fixed inset-0 z-[100] bg-black/95 backdrop-blur-2xl flex flex-col transition-opacity duration-300 ${compareModalVisible ? 'opacity-100' : 'opacity-0'}`}>
            <div className="px-6 pt-12 pb-6 flex items-center justify-between border-b border-white/5">
              <div>
                <h2 className="text-2xl font-black italic uppercase tracking-tighter text-white">Baseline Comparison</h2>
                <p className="text-[10px] font-bold text-[#00E5FF] uppercase tracking-widest mt-1">Select vector for variance report</p>
              </div>
              <button onClick={() => setShowCompareModal(false)} className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white active:scale-90">
                <X size={24} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 pt-6 space-y-4 pb-32">
              {history.filter(h => h.id !== scan.id).map(h => {
                const displayScore = h.overall_rating || h.score || 0;
                const isSelected = selectedForComparison?.id === h.id;
                return (
                  <div key={h.id} className="relative">
                    <button
                      onClick={() => setSelectedForComparison(isSelected ? null : h)}
                      className={`w-full p-3 flex items-center gap-4 rounded-3xl border transition-all ${isSelected ? 'bg-[#00E5FF]/10 border-[#00E5FF] shadow-lg' : 'bg-white/5 border-white/10'}`}
                    >
                      <div className="w-20 h-20 rounded-2xl overflow-hidden bg-gray-900 shrink-0 border border-white/10 relative">
                        <img src={h.img} className="w-full h-full object-cover" alt="Scan thumbnail" />
                        <div className="absolute bottom-1 right-1 bg-black/80 px-2 py-0.5 rounded-lg text-[10px] font-black text-white border border-white/10 backdrop-blur-md">
                          {displayScore.toFixed(1)}
                        </div>
                      </div>
                      <div className={`flex-1 text-left py-1 transition-opacity duration-300 ${isSelected ? 'opacity-0' : 'opacity-100'}`}>
                        <span className="text-[8px] font-black text-gray-500 uppercase tracking-widest">{formatDateString(h.image_date)}</span>
                        <div className="text-sm font-black text-white uppercase italic tracking-tighter">{h.image_summary || "IDENTIFIED"}</div>
                      </div>
                    </button>
                    {isSelected && (
                      <button
                        onClick={handleStartComparison}
                        disabled={isComparing}
                        className="absolute right-3 top-1/2 -translate-y-1/2 h-12 px-4 rounded-2xl font-black text-[9px] tracking-[0.2em] uppercase transition-all flex items-center justify-center gap-2 active:scale-95 border bg-[#00E5FF]/10 text-[#00E5FF] border-[#00E5FF] shadow-[0_0_20px_rgba(0,229,255,0.3)]"
                      >
                        {isComparing ? <Loader2 size={14} className="animate-spin" /> : <><Layers size={14} /><span>Run Comparison</span></>}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Portrait mode - original layout
  return (
    <div ref={containerRef} className="relative w-full bg-black flex flex-col min-h-screen">
      {/* Hero Container - Fixed left panel in landscape, stacked in portrait */}
      <div className="relative w-full h-[500px]">
        <div ref={shareRef} data-share-container className="absolute inset-0 bg-black">
          {/* Hero Image */}
          <img
            src={scan.img}
            className="absolute inset-0 w-full h-full object-cover"
            alt="Subject"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/10 to-transparent" />
          
          {/* Share Watermark - Only visible in export, lowercase brand with teal 'r' */}
          <div className="share-watermark absolute top-10 left-8 z-50 flex flex-col pointer-events-none opacity-0 transition-opacity font-summary">
            <span className="text-white text-4xl italic tracking-tighter leading-none lowercase">sann<span className="text-[#00f0ff]">r</span></span>
            <span className="text-white/60 text-[9px] font-bold tracking-[0.2em] uppercase mt-1">{formatDateString(scan.image_date)}</span>
          </div>

          <div className="absolute top-10 left-6 z-20 no-share">
            <button 
              onClick={onBack}
              className="p-3 bg-black/40 backdrop-blur-md rounded-full border border-white/10 text-white active:scale-90 transition-all group"
            >
              <ChevronLeft size={20} className="group-hover:-translate-x-0.5 transition-transform" />
            </button>
          </div>

          {/* Action Button Column (Share, Compare, Date) */}
          <div className="absolute top-10 right-6 z-20 flex flex-col items-end gap-3 no-share">
            {/* <button 
              onClick={handleShare}
              disabled={isSharing}
              className="p-3 bg-black/40 backdrop-blur-md rounded-full border border-white/10 text-white active:scale-90 transition-transform shadow-xl flex items-center justify-center disabled:opacity-50"
            >
              {isSharing ? <Loader2 size={20} className="animate-spin" /> : <Share2 size={20} />}
            </button> */}
            
            <button 
              onClick={() => setShowCompareModal(true)}
              className="p-3 bg-black/40 backdrop-blur-md rounded-full border border-white/10 text-[#00E5FF] active:scale-90 transition-transform flex items-center justify-center shadow-xl"
            >
              <Layers size={20} />
            </button>

            {/* Date Pill Button */}
            <div 
              className={`flex items-center justify-end bg-black/40 backdrop-blur-md rounded-full border transition-all duration-300 ease-out shadow-xl h-[46px] overflow-hidden ${isDateExpanded ? 'border-[#00E5FF] px-1' : 'border-white/10 w-[46px] px-0'}`}
            >
              <div 
                onClick={() => {
                  setTempDate(scan.image_date);
                  setShowEditDateModal(true);
                }}
                className={`flex flex-col items-end transition-all duration-300 ease-out overflow-hidden cursor-pointer ${isDateExpanded ? 'max-w-[120px] opacity-100 mx-3' : 'max-w-0 opacity-0 mx-0'}`}
              >
                <span className="text-[7px] font-black text-gray-500 tracking-[0.2em] uppercase whitespace-nowrap">Captured On</span>
                <span className="text-[9px] font-black text-[#00E5FF] tracking-tighter uppercase font-mono whitespace-nowrap">
                  {formatDateString(scan.image_date)}
                </span>
              </div>
              <button 
                onClick={() => setIsDateExpanded(!isDateExpanded)}
                className="shrink-0 w-[44px] h-[44px] rounded-full flex items-center justify-center transition-all active:scale-90 text-[#00E5FF]"
              >
                <Calendar size={20} />
              </button>
            </div>
          </div>

          {/* Draggable HUD - Now included in share by default, toggleable in clone */}
          <div 
            className="share-hud absolute bottom-[50px] left-6 z-50 touch-none select-none"
            style={{ 
              transform: `translate3d(${pos.x}px, ${pos.y + expansionLift}px, 0)`,
              transition: isDragging ? 'none' : 'transform 0.3s cubic-bezier(0.2, 0, 0.2, 1)'
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
          >
            <div className="bg-black/60 backdrop-blur-xl border border-white/10 p-2.5 rounded-2xl w-[170px] shadow-2xl shadow-black opacity-80 group active:opacity-100 transition-opacity">
              <div className="flex flex-col">
                <div className="w-full flex items-center justify-between pb-1 mb-1 border-b border-white/5 cursor-grab active:grabbing">
                  <div className="flex items-center space-x-2 pointer-events-none">
                    <ScanLine size={14} className="text-[#00E5FF] animate-pulse" />
                    <span className="text-white text-[9px] font-black tracking-[0.2em] uppercase whitespace-nowrap">VECTOR_STATUS</span>
                  </div>
                  <div className="pointer-events-none">
                    <div className="hud-arrow-up" style={{ display: scanExpanded ? 'block' : 'none' }}>
                       <ChevronUp size={12} className="text-white/50" />
                    </div>
                    <div className="hud-arrow-down" style={{ display: scanExpanded ? 'none' : 'block' }}>
                       <ChevronDown size={12} className="text-white/50" />
                    </div>
                  </div>
                </div>
      
                <VectorStatusMetrics scan={scan} scanExpanded={scanExpanded} useStyleToggle />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Scrollable Content Panel - Right side in landscape, below hero in portrait */}
      <div className={`bg-black ${isLandscape ? 'ml-[50%] w-1/2 h-screen overflow-y-auto' : 'w-full'}`}>
        {/* Main Score Card - Flow-based relative positioning for reliability */}
        <div className={`relative z-30 px-6 mb-6 ${isLandscape ? 'pt-10' : '-mt-10'}`}>
          <div className="bg-black/60 backdrop-blur-xl border border-white/10 rounded-3xl p-5 shadow-2xl backdrop-blur-md">
            <div className="flex items-center justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <Star size={10} className="text-[#00E5FF] fill-[#00E5FF]" />
                  <span className="text-[9px] font-black text-[#00E5FF] tracking-[0.2em] whitespace-nowrap">Evaluation Vector</span>
                </div>
                <h2 className="text-xl font-black text-white italic tracking-tighter leading-tight break-words">
                  {scan.image_summary || "Vector Analysis Complete"}
                </h2>
              </div>
              
              {/* Score Circle Container - Refined for perfect centering in capture and UI */}
              <div className="relative shrink-0 w-16 h-16 flex items-center justify-center">
                <div className="absolute inset-0 bg-[#00E5FF] rounded-full blur-xl opacity-20 pointer-events-none" />
                <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90 z-10 overflow-visible">
                  <circle cx={center} cy={center} r={radius} stroke="rgba(255,255,255,0.08)" strokeWidth={strokeWidth} fill="transparent" />
                  <circle cx={center} cy={center} r={radius} stroke="#00E5FF" strokeWidth={strokeWidth} fill="transparent" strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round" style={{ filter: 'drop-shadow(0 0 4px rgba(0, 229, 255, 0.6))' }} className="transition-all duration-1000 ease-out" />
                </svg>
                {/* Absolute overlay ensures perfect center regardless of flex flow */}
                <div className="absolute inset-0 z-20 flex items-center justify-center">
                  <span className="text-lg font-black text-white leading-none tracking-tighter text-center">
                    {scoreValue.toFixed(1)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 mb-6">
          <div className="grid grid-cols-3 gap-3">
            <AttributePill 
              icon={<Activity size={22} />} 
              label="FACE" 
              value={`${(scan.facial_structure_rating ?? 0).toFixed(1)}`} 
            />
            <AttributePill 
              icon={<Zap size={22} />} 
              label="VIBE" 
              value={`${(scan.presence_vibe_rating ?? 0).toFixed(1)}`} 
            />
            <AttributePill 
              icon={<User size={22} />} 
              label="BODY" 
              value={`${(scan.physique_rating ?? 0).toFixed(1)}`} 
            />
          </div>
        </div>

        {/* EXTRA TECHNICAL DETAILS LIST - Hidden by default, shown in share capture footer */}
        <div className="share-technical-details hidden grid-cols-2 gap-x-8 gap-y-3 border-t border-white/10 pt-6 mt-2 px-6 pb-4">
          <ShareStat label="FACIAL SHAPE" value={scan.facial_shape || 'Oval'} />
          <ShareStat label="SYMMETRY" value="OPTIMAL" />
          <ShareStat label="PERCENTILE" value={`${scan.comparative_insights?.overall_percentile ?? 0}%`} />
          <ShareStat label="STATUS" value="VERIFIED_V2" />
        </div>

        <div className="px-6 pb-32 no-share">
        <div className="space-y-8 animate-in fade-in duration-700">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <ScanLine size={16} className="text-gray-500" />
              <h3 className="text-xs font-bold text-gray-500 tracking-[0.2em]">Evaluator Summary</h3>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6 relative overflow-hidden">
               <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                  <RefreshCw size={48} />
               </div>
               <p className="text-white/90 text-base leading-normal font-medium tracking-tight font-summary">
                  {scan.evaluator_summary}
               </p>
            </div>
          </div>

          {/* POSITIVE MARKERS */}
          <div className="space-y-4">
             <button 
              onClick={() => setPositiveMarkersExpanded(!positiveMarkersExpanded)}
              className="w-full flex items-center justify-between group active:scale-95 transition-transform px-1"
             >
                <div className="flex items-center gap-2">
                  <Check size={16} className="text-[#00FF94]" />
                  <h3 className="text-xs font-bold text-gray-500 tracking-[0.2em] uppercase">
                    Positive Identifiers ({scan.positive_feedback?.length || 0})
                  </h3>
                </div>
                <ChevronDown size={16} className={`text-gray-600 transition-transform duration-300 ${positiveMarkersExpanded ? 'rotate-180' : ''}`} />
             </button>
            
            <div className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] ${positiveMarkersExpanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
              <div className="overflow-hidden">
                <div 
                  ref={carouselRef}
                  onScroll={handleCarouselScroll}
                  className="flex gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2"
                >
                  {scan.positive_feedback?.map((f, i) => (
                    <div key={i} className="shrink-0 w-[85vw] snap-center bg-white/5 border border-white/10 rounded-3xl p-6 min-h-[140px] flex flex-col justify-center text-center">
                       <p className="text-white/90 text-sm leading-relaxed font-medium tracking-tight italic">
                          "{f}"
                       </p>
                    </div>
                  ))}
                  <div className="shrink-0 w-2" />
                </div>
                <div className="flex items-center justify-center gap-1.5 mt-2">
                  {scan.positive_feedback?.map((_, i) => (
                    <div key={i} className={`h-1 rounded-full transition-all duration-300 ${activeMarkerIndex === i ? 'w-4 bg-[#00FF94]' : 'w-1 bg-white/10'}`} />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* NEGATIVE MARKERS */}
          <div className="space-y-4">
             <button 
              onClick={() => setNegativeMarkersExpanded(!negativeMarkersExpanded)}
              className="w-full flex items-center justify-between group active:scale-95 transition-transform px-1"
             >
                <div className="flex items-center gap-2">
                  <AlertCircle size={16} className="text-[#FF4B4B]" />
                  <h3 className="text-xs font-bold text-gray-500 tracking-[0.2em] uppercase">
                    Critical Variance ({scan.negative_feedback?.length || 0})
                  </h3>
                </div>
                <ChevronDown size={16} className={`text-gray-600 transition-transform duration-300 ${negativeMarkersExpanded ? 'rotate-180' : ''}`} />
             </button>
            
            <div className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] ${negativeMarkersExpanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
              <div className="overflow-hidden">
                <div 
                  ref={negativeCarouselRef}
                  onScroll={handleNegativeCarouselScroll}
                  className="flex gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2"
                >
                  {scan.negative_feedback?.map((f, i) => (
                    <div key={i} className="shrink-0 w-[85vw] snap-center bg-white/5 border border-white/10 rounded-3xl p-6 min-h-[140px] flex flex-col justify-center text-center">
                       <p className="text-white/90 text-sm leading-relaxed font-medium tracking-tight italic">
                          "{f}"
                       </p>
                    </div>
                  ))}
                  <div className="shrink-0 w-2" />
                </div>
                <div className="flex items-center justify-center gap-1.5 mt-2">
                  {scan.negative_feedback?.map((_, i) => (
                    <div key={i} className={`h-1 rounded-full transition-all duration-300 ${activeNegativeIndex === i ? 'w-4 bg-[#FF4B4B]' : 'w-1 bg-white/10'}`} />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* SUGGESTIONS (OPTIMIZED ROADMAP) */}
          <div className="space-y-4">
             <button 
              onClick={() => setSuggestionsExpanded(!suggestionsExpanded)}
              className="w-full flex items-center justify-between group active:scale-95 transition-transform px-1"
             >
                <div className="flex items-center gap-2">
                  <Lightbulb size={16} className="text-[#00E5FF]" />
                  <h3 className="text-xs font-bold text-gray-500 tracking-[0.2em] uppercase">
                    Optimized Roadmap ({scan.suggestions?.length || 0})
                  </h3>
                </div>
                <ChevronDown size={16} className={`text-gray-600 transition-transform duration-300 ${suggestionsExpanded ? 'rotate-180' : ''}`} />
             </button>
            
            <div className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] ${suggestionsExpanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
              <div className="overflow-hidden">
                <div 
                  ref={suggestionCarouselRef}
                  onScroll={handleSuggestionCarouselScroll}
                  className="flex gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2"
                >
                  {scan.suggestions?.map((f, i) => (
                    <div key={i} className="shrink-0 w-[85vw] snap-center bg-white/5 border border-white/10 rounded-3xl p-6 min-h-[140px] flex flex-col justify-center text-center">
                       <p className="text-white/90 text-sm leading-relaxed font-medium tracking-tight italic">
                          "{f}"
                       </p>
                    </div>
                  ))}
                  <div className="shrink-0 w-2" />
                </div>
                <div className="flex items-center justify-center gap-1.5 mt-2">
                  {scan.suggestions?.map((_, i) => (
                    <div key={i} className={`h-1 rounded-full transition-all duration-300 ${activeSuggestionIndex === i ? 'w-4 bg-[#00E5FF]' : 'w-1 bg-white/10'}`} />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* RESOURCES (SCIENTIFIC CONTEXT) */}
          <div className="space-y-4">
             <button 
              onClick={() => setResourcesExpanded(!resourcesExpanded)}
              className="w-full flex items-center justify-between group active:scale-95 transition-transform px-1"
             >
                <div className="flex items-center gap-2">
                  <FileText size={16} className="text-gray-500" />
                  <h3 className="text-xs font-bold text-gray-500 tracking-[0.2em] uppercase">
                    Scientific Context ({scan.resources?.length || 0})
                  </h3>
                </div>
                <ChevronDown size={16} className={`text-gray-600 transition-transform duration-300 ${resourcesExpanded ? 'rotate-180' : ''}`} />
             </button>
            
            <div className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] ${resourcesExpanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
              <div className="overflow-hidden">
                <div 
                  ref={resourceCarouselRef}
                  onScroll={handleResourceCarouselScroll}
                  className="flex gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2"
                >
                  {scan.resources?.map((r, i) => (
                    <div key={i} className="shrink-0 w-[85vw] snap-center bg-white/5 border border-white/10 rounded-3xl p-6 min-h-[140px] flex flex-col justify-center text-center">
                       <div className="flex items-center justify-center gap-2 mb-2 opacity-50">
                          <div className="w-6 h-6 rounded-full border border-white/20 flex items-center justify-center text-[8px] font-black">
                             {String(i + 1).padStart(2, '0')}
                          </div>
                       </div>
                       <p className="text-gray-400 text-[10px] leading-relaxed font-mono uppercase tracking-tight">
                          {r}
                       </p>
                    </div>
                  ))}
                  <div className="shrink-0 w-2" />
                </div>
                <div className="flex items-center justify-center gap-1.5 mt-2">
                  {scan.resources?.map((_, i) => (
                    <div key={i} className={`h-1 rounded-full transition-all duration-300 ${activeResourceIndex === i ? 'w-4 bg-gray-500' : 'w-1 bg-white/10'}`} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      </div>
      {/* End of Scrollable Content Panel */}

      {/* Edit Date Modal */}
      {dateModalRender && (
        <div className={`fixed inset-0 z-[110] bg-black/60 backdrop-blur-xl flex items-center justify-center p-6 transition-opacity duration-300 ${dateModalVisible ? 'opacity-100' : 'opacity-0'}`}>
           <div className="w-full max-sm:w-full max-w-sm bg-black/40 backdrop-blur-3xl border border-white/10 rounded-[32px] overflow-hidden shadow-[0_0_50px_rgba(0,0,0,0.5)]">
              <div className="px-6 pt-8 pb-4 text-center">
                 <div className="w-12 h-12 rounded-full bg-[#00E5FF]/10 flex items-center justify-center mx-auto mb-4 border border-[#00E5FF]/20">
                    <Calendar size={20} className="text-[#00E5FF]" />
                 </div>
                 <h3 className="text-xl font-black italic uppercase tracking-tighter text-white">Temporal Calibration</h3>
                 <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-1">Adjust vector capture timestamp</p>
              </div>

              <div className="p-8 space-y-6">
                 <div className="relative group">
                    <input 
                      type="date" 
                      value={tempDate}
                      onChange={(e) => setTempDate(e.target.value)}
                      className="w-full h-16 bg-white/5 border border-white/10 rounded-2xl px-5 text-white font-mono text-lg focus:outline-none focus:border-[#00E5FF] transition-colors appearance-none"
                    />
                    <div className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500 group-focus-within:text-[#00E5FF]">
                       <Calendar size={20} />
                    </div>
                 </div>

                 <div className="flex gap-3 pt-2">
                    <button 
                      onClick={() => setShowEditDateModal(false)}
                      className="flex-1 h-14 rounded-2xl border border-white/10 bg-white/5 text-[10px] font-black text-gray-400 uppercase tracking-widest active:scale-95 transition-all"
                    >
                      Abort
                    </button>
                    <button 
                      onClick={handleUpdateDate}
                      className="flex-1 h-14 rounded-2xl bg-[#00E5FF] text-[10px] font-black text-black uppercase tracking-widest active:scale-95 transition-all shadow-[0_0_20px_rgba(0,229,255,0.4)]"
                    >
                      Calibrate
                    </button>
                 </div>
              </div>
           </div>
        </div>
      )}

      {/* Comparison Modal */}
      {compareModalRender && (
        <div className={`fixed inset-0 z-[100] bg-black/95 backdrop-blur-2xl flex flex-col transition-opacity duration-300 ${compareModalVisible ? 'opacity-100' : 'opacity-0'}`}>
          <div className="px-6 pt-12 pb-6 flex items-center justify-between border-b border-white/5">
            <div>
              <h2 className="text-2xl font-black italic uppercase tracking-tighter text-white">Baseline Comparison</h2>
              <p className="text-[10px] font-bold text-[#00E5FF] uppercase tracking-widest mt-1">Select vector for variance report</p>
            </div>
            <button onClick={() => setShowCompareModal(false)} className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white active:scale-90">
              <X size={24} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 pt-6 space-y-4 no-scrollbar pb-32">
            {history.filter(h => h.id !== scan.id).map(h => {
              const displayScore = h.overall_rating || h.score || 0;
              const isSelected = selectedForComparison?.id === h.id;
              return (
                <div key={h.id} className="relative">
                  <button
                    onClick={() => setSelectedForComparison(isSelected ? null : h)}
                    className={`w-full p-3 flex items-center gap-4 rounded-3xl border transition-all ${isSelected ? 'bg-[#00E5FF]/10 border-[#00E5FF] shadow-lg' : 'bg-white/5 border-white/10'}`}
                  >
                    <div className="w-20 h-20 rounded-2xl overflow-hidden bg-gray-900 shrink-0 border border-white/10 relative">
                      <img src={h.img} className="w-full h-full object-cover" alt="Scan thumbnail" />
                      <div className="absolute bottom-1 right-1 bg-black/80 px-2 py-0.5 rounded-lg text-[10px] font-black text-white border border-white/10 backdrop-blur-md">
                        {displayScore.toFixed(1)}
                      </div>
                    </div>
                    <div className={`flex-1 text-left py-1 transition-opacity duration-300 ${isSelected ? 'opacity-0' : 'opacity-100'}`}>
                      <span className="text-[8px] font-black text-gray-500 uppercase tracking-widest">{formatDateString(h.image_date)}</span>
                      <div className="text-sm font-black text-white uppercase italic tracking-tighter">{h.image_summary || "IDENTIFIED"}</div>
                    </div>
                  </button>

                  {/* Run Comparison button overlay */}
                  {isSelected && (
                    <button
                      onClick={handleStartComparison}
                      disabled={isComparing}
                      className="absolute right-3 top-1/2 -translate-y-1/2 h-12 px-4 rounded-2xl font-black text-[9px] tracking-[0.2em] uppercase transition-all flex items-center justify-center gap-2 active:scale-95 border bg-[#00E5FF]/10 text-[#00E5FF] border-[#00E5FF] shadow-[0_0_20px_rgba(0,229,255,0.3)] hover:bg-[#00E5FF]/15"
                    >
                      {isComparing ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <>
                          <Layers size={14} />
                          <span>Run Comparison</span>
                          <div className="px-1.5 py-0.5 rounded bg-black/20 border border-[#00E5FF]/30 text-[8px] flex items-center gap-1">
                            <Star size={7} fill="currentColor" />
                            1
                          </div>
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

// Shared VECTOR_STATUS metrics for both landscape and portrait HUDs.
// When useStyleToggle is true, expanded content uses style={{ display }} for share-clone compatibility.
const VectorStatusMetrics: React.FC<{ scan: ScanResult; scanExpanded: boolean; useStyleToggle?: boolean }> = ({ scan, scanExpanded, useStyleToggle }) => {
  const sym = symmetryLabel(scan.symmetryPercent ?? 0);
  const hasFaceData = scan.symmetryPercent != null;

  const shapeDisplay = (scan.facial_shape || 'Oval').length > 20
    ? (scan.facial_shape || 'Oval').slice(0, 20) + '...'
    : (scan.facial_shape || 'Oval');

  // Compute expanded metric rows
  const expandedRows: { label: string; text: string; closeness: number }[] = [];
  if (hasFaceData) {
    const mfw = mouthFaceWidthLabel(scan.mouthToFaceWidthPercent ?? 0);
    expandedRows.push({ label: 'Mouth / Face W', ...mfw });

    if (scan.eyeSpacingRatio != null) {
      const dev = signedDeviationPct(scan.eyeSpacingRatio, 1.0);
      expandedRows.push({ label: 'Eye spacing', text: qualitativeDevLabel(dev, 'narrower', 'wider'), closeness: closenessFromDev(dev) });
    }
    if (scan.faceRatio != null) {
      const dev = signedDeviationPct(scan.faceRatio, 1.33);
      expandedRows.push({ label: 'Face H/W', text: qualitativeDevLabel(dev, 'shorter', 'taller'), closeness: closenessFromDev(dev) });
    }
    if (scan.noseToFaceRatio != null) {
      const dev = signedDeviationPct(scan.noseToFaceRatio, 0.33);
      expandedRows.push({ label: 'Nose/Face H', text: qualitativeDevLabel(dev, 'shorter nose', 'longer nose'), closeness: closenessFromDev(dev) });
    }
  }

  const showExpanded = scanExpanded && expandedRows.length > 0;

  const expandedContent = (
    <div className="mt-2 space-y-1.5">
      {expandedRows.map((row, i) => (
        <div key={i} className="flex justify-between text-[9px] font-bold">
          <span className="text-gray-500 uppercase tracking-tighter">{row.label}</span>
          <span className={`uppercase truncate ml-2 text-right ${closenessColor(row.closeness)}`}>{row.text}</span>
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-1.5 mt-1.5">
      <div className="flex justify-between text-[9px] font-bold">
        <span className="text-gray-500 uppercase tracking-tighter">Shape</span>
        <span className="text-white uppercase truncate ml-2 text-right">{shapeDisplay}</span>
      </div>
      {hasFaceData && (
        <div className="flex justify-between text-[9px] font-bold">
          <span className="text-gray-500 uppercase tracking-tighter">Symmetry drift</span>
          <span className={`uppercase truncate ml-2 text-right ${closenessColor(sym.closeness)}`}>{sym.text}</span>
        </div>
      )}
      {useStyleToggle ? (
        <div
          className="hud-expanded-content animate-in fade-in slide-in-from-top-2 duration-300"
          style={{ display: showExpanded ? 'block' : 'none' }}
        >
          {expandedContent}
        </div>
      ) : (
        showExpanded && expandedContent
      )}
    </div>
  );
};

const AttributePill: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({ icon, label, value }) => (
  <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col items-center gap-2 transition-colors hover:bg-white/10 min-h-[100px] justify-center text-center">
    <div className="text-[#00E5FF] opacity-70 shrink-0">{icon}</div>
    <div className="text-[10px] font-bold text-gray-500 tracking-[0.1em] uppercase shrink-0">{label}</div>
    <div className="text-[14px] font-black text-white uppercase leading-tight px-1">{value}</div>
  </div>
);

const ShareStat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex flex-col gap-1">
    <span className="text-[7px] font-black text-gray-500 tracking-[0.2em] uppercase">{label}</span>
    <span className="text-[10px] font-black text-white uppercase font-mono">{value}</span>
  </div>
);

export default ResultDetailView;