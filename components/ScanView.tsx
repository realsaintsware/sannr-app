import React, { useState, useRef, useEffect } from 'react';
import {
  User, Activity, Zap, RefreshCw, Terminal,
  ChevronLeft, Star, ScanLine, Loader2, X, PlusCircle,
  ZoomIn, ZoomOut, Move, Calendar, Camera, Library
} from 'lucide-react';
import { evaluateAesthetic } from '../services/saintsServices';
import { ScanResult, FaceAnalysisData } from '../types';
import FaceOverlayCanvas from './FaceOverlayCanvas';

interface ScanViewProps {
  onBack: () => void;
  onResult: (result: Partial<ScanResult>) => void;
  credits: number;
  swToken?: string;
  deviceId?: string;
  pendingScanImage?: string | null;
  onClearPendingScanImage?: () => void;
  pendingFaceAnalysis?: FaceAnalysisData | null;
  onClearPendingFaceAnalysis?: () => void;
}

const ScanView: React.FC<ScanViewProps> = ({ onBack, onResult, credits, swToken, deviceId, pendingScanImage, onClearPendingScanImage, pendingFaceAnalysis, onClearPendingFaceAnalysis }) => {
  const [selected, setSelected] = useState({ face: true, body: false, vibe: false });
  const [preview, setPreview] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const [logMessages, setLogMessages] = useState<string[]>([]);
  const [imageDate, setImageDate] = useState<string>(new Date().toISOString().split('T')[0]);

  // Face analysis overlay
  const [faceData, setFaceData] = useState<FaceAnalysisData | null>(null);
  const [overlaySize, setOverlaySize] = useState({ w: 0, h: 0 });

  // Transform States
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const dateInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const toggle = (key: keyof typeof selected) => setSelected(prev => ({ ...prev, [key]: !prev[key] }));

  // Handle incoming image from native app
  useEffect(() => {
    if (pendingScanImage) {
      setPreview(pendingScanImage);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setImageDate(new Date().toISOString().split('T')[0]);
      onClearPendingScanImage?.();

      if (pendingFaceAnalysis) {
        setFaceData(pendingFaceAnalysis);
        onClearPendingFaceAnalysis?.();
      }
    }
  }, [pendingScanImage, onClearPendingScanImage, pendingFaceAnalysis, onClearPendingFaceAnalysis]);

  // Track image container size for overlay canvas
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      setOverlaySize({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const getCost = () => {
    let cost = 0;
    if (selected.face) cost += 1;
    if (selected.body) cost += 1;
    if (selected.vibe) cost += 1;
    return cost > 0 ? cost : 1;
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result as string);
        setZoom(1);
        setOffset({ x: 0, y: 0 });
        setImageDate(new Date().toISOString().split('T')[0]);
      };
      reader.readAsDataURL(f);
    }
  };

  const addLog = (msg: string) => {
    setLogMessages(prev => [msg, ...prev].slice(0, 4));
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('.ui-control')) return;
    if (isAnalyzing || !preview) return;
    setIsDragging(true);
    dragStart.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || isAnalyzing) return;
    setOffset({
      x: e.clientX - dragStart.current.x,
      y: e.clientY - dragStart.current.y
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    setIsDragging(false);
    if ((e.target as HTMLElement).hasPointerCapture(e.pointerId)) {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    }
  };

  const formatDateLabel = (dateStr: string) => {
    const today = new Date().toISOString().split('T')[0];
    if (dateStr === today) return "DATE";
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase();
    } catch {
      return "DATE";
    }
  };

  const captureCroppedImage = (): string => {
    if (!imageRef.current || !containerRef.current) return preview || "";
    
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return preview || "";

    const rect = containerRef.current.getBoundingClientRect();
    const scaleFactor = 2; 
    canvas.width = rect.width * scaleFactor; 
    canvas.height = rect.height * scaleFactor;

    ctx.fillStyle = "black";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const img = imageRef.current;
    const imgAspect = img.naturalWidth / img.naturalHeight;
    const canvasAspect = canvas.width / canvas.height;
    
    let baseWidth, baseHeight;
    if (imgAspect > canvasAspect) {
      baseHeight = canvas.height;
      baseWidth = canvas.height * imgAspect;
    } else {
      baseWidth = canvas.width;
      baseHeight = canvas.width / imgAspect;
    }

    ctx.save();
    ctx.translate(canvas.width / 2 + (offset.x * scaleFactor), canvas.height / 2 + (offset.y * scaleFactor));
    ctx.scale(zoom, zoom);
    ctx.drawImage(img, -baseWidth / 2, -baseHeight / 2, baseWidth, baseHeight);
    ctx.restore();

    return canvas.toDataURL('image/jpeg', 0.9);
  };

  const handleStartAnalysis = async () => {
    if (!preview || credits < getCost()) return;
    
    const croppedPreview = captureCroppedImage();
    setIsAnalyzing(true);
    setShowLogs(true);
    setLogMessages(["Initializing neural pathways..."]);
    
    const logs = [
      "Detecting facial landmarks...",
      "Connecting to Saintsware Eval Engine...",
      "Analyzing developmental stability...",
      "Evaluating physiological markers...",
      "Cross-referencing evolutionary metrics...",
      "Finalizing intelligence readout..."
    ];

    let logIdx = 0;
    const logInterval = setInterval(() => {
      if (logIdx < logs.length) {
        addLog(logs[logIdx]);
        logIdx++;
      }
    }, 400);

    try {
      if (!swToken) {
        throw new Error("Not authorized. Please restart the app.");
      }
      const response = await evaluateAesthetic(croppedPreview, swToken, deviceId);
      clearInterval(logInterval);
      addLog("Analysis complete. Syncing report...");
      
      const overallRating = response.overall_rating ?? 0;
      const physiqueRating = response.physique_rating ?? 0;
      const facialRating = response.facial_structure_rating ?? 0;
      const vibeRating = response.presence_vibe_rating ?? 0;

      const mappedResult: Partial<ScanResult> = {
        score: overallRating,
        label: response.facial_shape ? response.facial_shape.toUpperCase() : 'ANALYZED',
        img: croppedPreview,
        image_date: imageDate,
        overall_rating: overallRating,
        physique_rating: physiqueRating,
        facial_structure_rating: facialRating,
        facial_shape: response.facial_shape || "Oval",
        presence_vibe_rating: vibeRating,
        positive_feedback: response.positive_feedback || [],
        negative_feedback: response.negative_feedback || [],
        suggestions: response.suggestions || [],
        resources: response.resources || [],
        evaluator_summary: response.evaluator_summary || "Subject analysis finalized.",
        image_summary: response.image_summary || response.evaluation_summary || "Vector Evaluation Complete",
        comparative_insights: response.comparative_insights || {
          overall_percentile: 0,
          facial_structure_percentile: 0,
          physique_percentile: 0,
          presence_percentile: 0,
          summary: "No comparison data available."
        },
        symmetryPercent: faceData?.symmetryPercent,
        mouthToFaceWidthPercent: faceData?.mouthToFaceWidthPercent,
        eyeSpacingRatio: faceData?.eyeSpacingRatio,
        faceRatio: faceData?.faceRatio,
        noseToFaceRatio: faceData?.noseToFaceRatio,
        goldenScore: faceData?.goldenScore,
        goldenBreakdown: faceData?.goldenBreakdown,
        attributes: {
          face: `${facialRating.toFixed(1)}`,
          body: `${physiqueRating.toFixed(1)}`,
          vibe: `${vibeRating.toFixed(1)}`,
          shape: response.facial_shape || 'Oval',
          symmetry: `${facialRating.toFixed(1)}`,
          midlineAlign: "OPTIMAL",
          eyeBalance: "HIGH",
          jawSymmetry: facialRating > 5 ? "DEFINED" : "SOFT"
        }
      };
      
      setTimeout(() => {
        onResult(mappedResult);
        setIsAnalyzing(false);
      }, 500);
      if (typeof window.Android !== 'undefined' && window.Android) {
        console.log("[SANNR DEBUG] postScan payload:", JSON.stringify(mappedResult, null, 2));
        window.Android?.postMessage(
          JSON.stringify({ action: "postScan", payload: mappedResult })
        );
      } else {
        console.log("Not senting to native", mappedResult);
      }
    } catch (err) {
      console.error("ScanView: Analysis failed", err);
      addLog("ERROR: API sequence interrupted.");
      clearInterval(logInterval);
      setIsAnalyzing(false);
      alert(`Analysis failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
    }
  };

  const isCustomDate = imageDate !== new Date().toISOString().split('T')[0];

  return (
    <div className="fixed inset-0 z-[100] bg-black font-sans select-none flex flex-col animate-in fade-in duration-300 overflow-hidden">
      <header className="px-6 pt-10 pb-4 flex items-center justify-between z-[110] shrink-0 bg-black/50 backdrop-blur-sm border-b border-white/5">
        <button 
          onClick={onBack} 
          disabled={isAnalyzing}
          className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center transition-colors hover:bg-white/10 disabled:opacity-50"
        >
          <ChevronLeft size={20} className="text-white" />
        </button>
        <div className="text-center">
          <h2 className="text-lg font-black italic tracking-tighter text-white uppercase drop-shadow-[0_0_8px_rgba(0,229,255,0.4)]">Input Vector</h2>
          <div className="flex items-center justify-center gap-1 opacity-40">
            <span className="w-1 h-1 bg-[#00E5FF] rounded-full animate-pulse" />
            <span className="text-[8px] font-mono text-[#00E5FF] tracking-widest uppercase">SAINTSWARE_EVAL_V1</span>
          </div>
        </div>
        <div className="w-12 h-12 bg-black/40 backdrop-blur-md border border-white/10 rounded-full flex flex-col items-center justify-center">
          <span className="text-[8px] text-gray-500 font-bold uppercase">Bal</span>
          <span className="text-[10px] text-[#00E5FF] font-black">{credits}</span>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto no-scrollbar">
        <div className="px-6 mt-6 relative flex flex-col">
          <div 
            ref={containerRef}
            className="relative aspect-[3/4] w-full rounded-3xl overflow-hidden bg-[#0A0A0A] border border-white/10 shadow-2xl flex flex-col items-center justify-center touch-none"
          >
            {preview ? (
              <div 
                className="h-full w-full relative overflow-hidden bg-black"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
              >
                <img 
                  ref={imageRef}
                  src={preview} 
                  className={`w-full h-full object-cover pointer-events-none transition-transform duration-75 ${isDragging ? '' : 'ease-out'}`} 
                  style={{ 
                    transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${zoom})`,
                    transformOrigin: 'center center'
                  }}
                  alt="Selected Vector" 
                />
                
                {faceData && faceData.landmarks.length > 0 && overlaySize.w > 0 && !isAnalyzing && (
                  <div
                    className="absolute inset-0 pointer-events-none z-10"
                    style={{
                      transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${zoom})`,
                      transformOrigin: 'center center',
                    }}
                  >
                    <FaceOverlayCanvas
                      faceData={faceData}
                      containerWidth={overlaySize.w}
                      containerHeight={overlaySize.h}
                    />
                  </div>
                )}

                <div className="absolute inset-0 border-[30px] border-black/40 pointer-events-none transition-opacity duration-300" style={{ opacity: isDragging ? 1 : 0.6 }}>
                  <div className="w-full h-full border border-white/10 grid grid-cols-3 grid-rows-3 opacity-20">
                    {[...Array(9)].map((_, i) => <div key={i} className="border-[0.5px] border-white/20" />)}
                  </div>
                </div>
                
                <div className="absolute inset-0 z-[120] pointer-events-none">
                  <div className="absolute top-4 left-4 right-4 flex justify-between items-start pointer-events-none">
                     {!isAnalyzing && (
                      <div className="flex flex-col gap-2 pointer-events-auto ui-control" onPointerDown={e => e.stopPropagation()}>
                        <button 
                          onClick={() => setZoom(prev => Math.min(prev + 0.1, 3))}
                          className="w-10 h-10 rounded-xl bg-black/60 backdrop-blur-md border border-white/10 flex items-center justify-center text-white active:scale-90 shadow-lg"
                        >
                          <ZoomIn size={18} />
                        </button>
                        <button 
                          onClick={() => setZoom(prev => Math.max(prev - 0.1, 0.5))}
                          className="w-10 h-10 rounded-xl bg-black/60 backdrop-blur-md border border-white/10 flex items-center justify-center text-white active:scale-90 shadow-lg"
                        >
                          <ZoomOut size={18} />
                        </button>
                        
                        <label className="relative w-10 h-10 block cursor-pointer">
                          <input 
                            ref={dateInputRef}
                            type="date" 
                            value={imageDate} 
                            onChange={(e) => setImageDate(e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            className="absolute inset-0 w-full h-full opacity-0 z-[10] cursor-pointer"
                          />
                          <div 
                            className={`absolute inset-0 w-full h-full rounded-xl bg-black/60 backdrop-blur-md border flex flex-col items-center justify-center transition-all duration-300 z-[5]
                              ${isCustomDate ? 'border-[#00E5FF] text-[#00E5FF] shadow-[0_0_15px_rgba(0,229,255,0.3)]' : 'border-[#00E5FF]/40 text-[#00E5FF] shadow-lg'}
                            `}
                          >
                            <Calendar size={16} />
                            <span className="text-[6px] font-black uppercase mt-0.5 tracking-tighter">
                              {formatDateLabel(imageDate)}
                            </span>
                          </div>
                          {isCustomDate && (
                             <div className="absolute -top-1 -right-1 w-2 h-2 bg-[#00E5FF] rounded-full animate-pulse border border-black z-[20]" />
                          )}
                        </label>
                      </div>
                    )}
                    
                    {!isAnalyzing && (
                      <button
                        onClick={() => { setPreview(null); setFaceData(null); }}
                        onPointerDown={e => e.stopPropagation()}
                        className="ui-control w-10 h-10 rounded-full bg-black/60 backdrop-blur-md border border-white/10 flex items-center justify-center text-white active:scale-90 shadow-lg pointer-events-auto"
                      >
                        <X size={18} />
                      </button>
                    )}
                  </div>

                  {!isAnalyzing && !isDragging && (
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none animate-pulse flex flex-col items-center gap-2 opacity-30">
                       <Move size={24} className="text-white" />
                       <span className="text-[8px] font-black text-white uppercase tracking-[0.2em]">Adjust Vector</span>
                    </div>
                  )}

                  <div className={`absolute inset-0 pointer-events-none z-10 transition-opacity duration-500 ${isAnalyzing ? 'opacity-100' : 'opacity-0'}`}>
                    <div className="absolute top-0 w-full h-1 bg-[#00E5FF] shadow-[0_0_20px_#00E5FF] animate-[scan_2s_ease-in-out_infinite]"></div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center min-h-[400px] gap-6">
                <div className="flex gap-6">
                  {/* Camera Button */}
                  <div
                    onClick={() => {
                      if (window.Android) {
                        window.Android.postMessage(JSON.stringify({ action: 'launchCamera' }));
                      }
                    }}
                    className="flex flex-col items-center gap-3 cursor-pointer group"
                  >
                    <div className="w-24 h-24 rounded-full bg-[#00E5FF]/5 flex items-center justify-center border border-[#00E5FF]/20 group-hover:scale-110 group-hover:bg-[#00E5FF]/10 transition-all relative">
                      <div className="absolute inset-0 bg-[#00E5FF]/5 blur-2xl rounded-full" />
                      <Camera size={40} className="text-[#00E5FF] drop-shadow-[0_0_10px_rgba(0,229,255,0.5)]" />
                    </div>
                    <p className="text-gray-400 text-[10px] font-bold uppercase tracking-[0.2em] group-hover:text-[#00E5FF] transition-colors">Camera</p>
                  </div>

                  {/* Library Button */}
                  <div
                    onClick={() => {
                      if (window.Android) {
                        window.Android.postMessage(JSON.stringify({ action: 'launchLibrary' }));
                      } else {
                        // Fallback for web testing
                        fileInputRef.current?.click();
                      }
                    }}
                    className="flex flex-col items-center gap-3 cursor-pointer group"
                  >
                    <div className="w-24 h-24 rounded-full bg-[#00E5FF]/5 flex items-center justify-center border border-[#00E5FF]/20 group-hover:scale-110 group-hover:bg-[#00E5FF]/10 transition-all relative">
                      <div className="absolute inset-0 bg-[#00E5FF]/5 blur-2xl rounded-full" />
                      <Library size={40} className="text-[#00E5FF] drop-shadow-[0_0_10px_rgba(0,229,255,0.5)]" />
                    </div>
                    <p className="text-gray-400 text-[10px] font-bold uppercase tracking-[0.2em] group-hover:text-[#00E5FF] transition-colors">Library</p>
                  </div>
                </div>
                <div className="text-center space-y-2 mt-2">
                  <p className="text-white font-black italic uppercase tracking-tighter text-xl">Upload Vector</p>
                  <p className="text-gray-500 text-[10px] font-bold uppercase tracking-[0.3em] max-w-[240px] leading-relaxed">
                    Capture or select a clear portrait for evaluation
                  </p>
                </div>
                <input ref={fileInputRef} type="file" className="hidden" accept="image/*" onChange={handleFileSelect} />
              </div>
            )}

            <div className="absolute bottom-6 left-4 right-4 z-[130] transition-all duration-500 ease-out pointer-events-auto">
              {!showLogs ? (
                <div className="bg-black/60 backdrop-blur-xl border border-white/10 rounded-2xl p-1.5 flex gap-1.5 shadow-2xl">
                  <ToggleBtn label="FACE" active={selected.face} onClick={() => toggle('face')} icon={<User size={14} />} disabled={isAnalyzing} />
                  <ToggleBtn label="BODY" active={selected.body} onClick={() => toggle('body')} icon={<Activity size={14} />} disabled={isAnalyzing} />
                  <ToggleBtn label="VIBE" active={selected.vibe} onClick={() => toggle('vibe')} icon={<Zap size={14} />} disabled={isAnalyzing} />
                </div>
              ) : (
                <div className="bg-black/80 backdrop-blur-2xl border border-[#00E5FF]/30 rounded-2xl p-4 shadow-2xl shadow-black/80 animate-in zoom-in-95 duration-500">
                  <div className="flex justify-between items-center mb-2.5">
                    <h3 className="text-[8px] font-black text-[#00E5FF] uppercase tracking-[0.2em] flex items-center gap-2">
                      <Terminal size={10} className={isAnalyzing ? 'animate-pulse' : ''} />
                      Neural Diagnostics
                    </h3>
                    {isAnalyzing && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[7px] font-mono text-[#00E5FF] animate-pulse uppercase">Syncing...</span>
                        <Loader2 size={8} className="animate-spin text-[#00E5FF]" />
                      </div>
                    )}
                  </div>
                  <div className="space-y-1 h-[80px] overflow-hidden font-mono text-[8px]">
                    {logMessages.map((msg, i) => (
                      <p key={i} className="text-gray-300 border-l border-[#00E5FF]/30 pl-2 py-0.5 animate-in fade-in slide-in-from-left-2 uppercase leading-tight">
                        <span className="text-[#00E5FF]/40 mr-1.5">[{new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute:'2-digit', second:'2-digit' })}]</span>
                        {msg}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="px-6 pt-8 pb-32 space-y-6">
          <div className="space-y-6">
            <button 
              onClick={handleStartAnalysis}
              disabled={isAnalyzing || !preview || credits < getCost()}
              className={`
                w-full h-16 rounded-2xl font-black text-[11px] tracking-[0.3em] uppercase transition-all flex items-center justify-center gap-3 relative overflow-hidden active:scale-95 border
                ${(!preview || credits < getCost()) 
                  ? 'bg-gray-900 text-gray-600 border-white/5 cursor-not-allowed' 
                  : 'bg-[#00E5FF]/10 text-[#00E5FF] border-[#00E5FF] shadow-[0_0_30px_rgba(0,229,255,0.3)] hover:bg-[#00E5FF]/15'
                }
              `}
            >
              {isAnalyzing ? (
                <>
                  <RefreshCw className="animate-spin" size={16} />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <ScanLine size={16} />
                  <span>Run Evaluation</span>
                  <div className={`absolute right-4 px-2 py-1 rounded text-[9px] border flex items-center gap-1 ${(!preview || credits < getCost()) ? 'bg-black/20 border-white/5' : 'bg-black/20 border-[#00E5FF]/30'}`}>
                    <Star size={8} fill="currentColor" />
                    {getCost()}
                  </div>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
      <style>{`
        @keyframes scan {
          0%, 100% { top: 0%; }
          50% { top: 100%; }
        }
        input[type="date"]::-webkit-calendar-picker-indicator {
          position: absolute;
          left: 0;
          top: 0;
          width: 100%;
          height: 100%;
          margin: 0;
          padding: 0;
          cursor: pointer;
          opacity: 0;
        }
      `}</style>
    </div>
  );
};

const ToggleBtn: React.FC<{ label: string; active: boolean; onClick: () => void; icon: React.ReactNode; disabled?: boolean }> = ({ 
  label, active, onClick, icon, disabled 
}) => (
  <button 
    onClick={onClick}
    disabled={disabled}
    className={`
      flex-1 h-11 rounded-xl flex items-center justify-center space-x-2 border transition-all duration-300 active:scale-95 disabled:opacity-50
      ${active 
        ? 'bg-[#00E5FF]/10 border-[#00E5FF] shadow-[0_0_20px_rgba(0,229,255,0.4)]' 
        : 'bg-white/5 border-white/10 hover:bg-white/10'
      }
    `}
  >
    <span className={active ? 'text-[#00E5FF]' : 'text-gray-500'}>
      {icon}
    </span>
    <span className={`text-[9px] font-black tracking-widest uppercase ${active ? 'text-[#00E5FF]' : 'text-gray-600'}`}>
      {label}
    </span>
  </button>
);

export default ScanView;
