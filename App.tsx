import React, { useEffect, useState } from 'react';
import { Home, User, ScanLine, History, Lightbulb } from 'lucide-react';

import DashboardView from './components/DashboardView';
import ProfileView from './components/ProfileView';
import ScanView from './components/ScanView';
import ResultDetailView from './components/ResultDetailView';
import LogsView from './components/LogsView';
import TipsView from './components/TipsView';
import { useOrientation } from './hooks/useOrientation';
import { useModal } from './hooks/useModal';

import { AppTab, UserState, ScanResult, FaceAnalysisData } from './types';

declare global {
  interface Window {
    Android?: { postMessage: (message: string) => void };
    receiveFromNative?: (payload: any) => void;
  }
}

// IMPORTANT:
// Scan history is owned by Room. The web layer must not seed, persist, or mutate scan history.
const INITIAL_USER: UserState = {
  credits: 5,
  avgScore: 0.0,
  streak: 0,
  history: []
};

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [userData, setUserData] = useState<UserState>(INITIAL_USER);
  const [viewingScan, setViewingScan] = useState<ScanResult | null>(null);
  const [pendingScanImage, setPendingScanImage] = useState<string | null>(null);
  const [pendingFaceAnalysis, setPendingFaceAnalysis] = useState<FaceAnalysisData | null>(null);
  const { isLandscape } = useOrientation();
  const { isModalOpen } = useModal();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab, viewingScan?.id]);

  // Load lightweight local settings only (NO history).
  useEffect(() => {
    const saved = localStorage.getItem('sannr_user_data');
    if (!saved) return;

    try {
      const parsed = JSON.parse(saved);
      setUserData(prev => ({
        ...prev,
        credits: typeof parsed?.credits === 'number' ? parsed.credits : prev.credits
      }));
    } catch (e) {
      console.error('Failed to load user settings', e);
    }
  }, []);

  // Persist lightweight local settings only (NO history).
  useEffect(() => {
    try {
      localStorage.setItem('sannr_user_data', JSON.stringify({ credits: userData.credits }));
    } catch (e) {
      console.warn('Failed to persist user settings', e);
    }
  }, [userData.credits]);

  // Native bridge wiring.
  useEffect(() => {
    // Tell native the UI is ready so it can push Room scans (even empty).
    try {
      window.Android?.postMessage(JSON.stringify({ action: 'uiReady' }));
    } catch (e) {
      console.warn('Failed to post uiReady', e);
    }

    window.receiveFromNative = (payload: any) => {
      // Daily tokens/credits (includes gender)
      if (payload && typeof payload === 'object' && 'dailyTokens' in payload) {
        const dailyTokens = Number((payload as any).dailyTokens);
        if (!Number.isNaN(dailyTokens)) {
          console.log('[SANNR DEBUG] Daily tokens:', dailyTokens);
        }
        setUserData(prev => ({
          ...prev,
          credits: 'tokens' in payload ? (payload as any).tokens : prev.credits,
          plan: 'plan' in payload ? (payload as any).plan : prev.plan,
          swToken: 'swToken' in payload ? (payload as any).swToken : prev.swToken,
          deviceId: 'deviceId' in payload ? (payload as any).deviceId : prev.deviceId,
          gender: 'gender' in payload ? (payload as any).gender : prev.gender,
        }));
        console.log('[SANNR DEBUG] Updated user data - tokens:', (payload as any).tokens, 'plan:', (payload as any).plan, 'deviceId:', (payload as any).deviceId, 'gender:', (payload as any).gender);
        return;
      }

      // Standalone gender update
      if (payload && typeof payload === 'object' && 'gender' in payload && !('dailyTokens' in payload)) {
        setUserData(prev => ({
          ...prev,
          gender: (payload as any).gender
        }));
        console.log('[SANNR DEBUG] Updated gender:', (payload as any).gender);
        return;
      }

      // Scan image ready from native camera/library
      if (payload && typeof payload === 'object' && payload.action === 'scanImageReady' && 'imageData' in payload) {
        console.log('[SANNR DEBUG] Received scanImageReady from native');
        setPendingScanImage((payload as any).imageData);

        // Capture face analysis data if present
        if (payload.faceDetected && payload.landmarks) {
          setPendingFaceAnalysis({
            faceDetected: true,
            imageWidth: payload.imageWidth,
            imageHeight: payload.imageHeight,
            landmarks: payload.landmarks,
            symmetryPercent: payload.symmetryPercent ?? 0,
            mouthToFaceWidthPercent: payload.mouthToFaceWidthPercent ?? 0,
            faceRatio: payload.faceRatio,
            mouthToNoseRatio: payload.mouthToNoseRatio,
            eyeSpacingRatio: payload.eyeSpacingRatio,
            noseToFaceRatio: payload.noseToFaceRatio,
            faceQualityScore: payload.faceQualityScore,
            faceQualityFlags: payload.faceQualityFlags ?? [],
            goldenScore: payload.goldenScore,
            goldenBreakdown: payload.goldenBreakdown,
          });
        } else {
          setPendingFaceAnalysis(null);
        }

        setActiveTab('scan');
        return;
      }

      // Scan history (Room authoritative)
      if (payload && typeof payload === 'object' && 'scans' in payload) {
        const scansRaw = (payload as any).scans;

        let parsed: any[] = [];
        try {
          parsed = Array.isArray(scansRaw)
            ? scansRaw
            : (typeof scansRaw === 'string' ? JSON.parse(scansRaw) : []);
        } catch (e) {
          console.warn('Failed to parse scans payload', e);
          parsed = [];
        }

        // Debug: log the first scan's raw structure to see what Room is sending
        if (parsed.length > 0) {
          console.log('[SANNR DEBUG] Scan length:', parsed.length);
          console.log('[SANNR DEBUG] Raw scan from Room:', JSON.stringify(parsed[0], null, 2));
          console.log('[SANNR DEBUG] Raw scan keys:', Object.keys(parsed[0]));
        }

        if (!Array.isArray(parsed)) return;

        // Normalize only for key compatibility (aliasing fields). Do NOT invent scan history.
        const normalized: ScanResult[] = parsed.map((s: any, i: number) => {
          const overall = Number(s.overall ?? s.overall_rating ?? s.overallRating ?? s.score ?? 0);

          // Prefer stable IDs supplied by Room; otherwise fall back to a stable composite.
          const stableId =
            s.id ??
            s.scanId ??
            s.scan_id ??
            s.uuid ??
            s.scan_uuid ??
            `${s.image_date ?? s.imageDate ?? s.date ?? ''}-${s.img ?? s.imageUri ?? s.image_uri ?? ''}-${i}`;

          // Normalize all rating fields (handle snake_case and camelCase)
          // Room sends: physique, face, vibe (not physique_rating, facial_structure_rating, etc.)
          const physiqueRating = Number(s.physique_rating ?? s.physiqueRating ?? s.physique ?? 0);
          const facialStructureRating = Number(s.facial_structure_rating ?? s.facialStructureRating ?? s.facial_structure ?? s.face ?? 0);
          const presenceVibeRating = Number(s.presence_vibe_rating ?? s.presenceVibeRating ?? s.presence_vibe ?? s.vibeRating ?? s.vibe ?? 0);

          // Normalize feedback arrays (ensure they are always arrays)
          const ensureArray = (val: any): string[] => {
            if (Array.isArray(val)) return val;
            if (typeof val === 'string') {
              try {
                const parsed = JSON.parse(val);
                return Array.isArray(parsed) ? parsed : [];
              } catch {
                return val ? [val] : [];
              }
            }
            return [];
          };
          const positiveFeedback = ensureArray(s.positive_feedback ?? s.positiveFeedback ?? s.positives);
          const negativeFeedback = ensureArray(s.negative_feedback ?? s.negativeFeedback ?? s.negatives);
          const suggestions = ensureArray(s.suggestions ?? s.recommendation ?? s.recommendations);
          const resources = ensureArray(s.resources ?? s.scientificContext ?? s.scientific_context);

          // Normalize summary fields
          // Room sends: summary, imageSummary
          const evaluatorSummary = s.evaluator_summary ?? s.evaluatorSummary ?? s.summary ?? '';
          const imageSummary = s.image_summary ?? s.imageSummary ?? s.image_evaluation_summary ?? s.imageEvaluationSummary ?? '';
          const facialShape = s.facial_shape ?? s.facialShape ?? s.faceShape ?? '';

          // Normalize comparative insights (may come as JSON string from Room)
          let comparativeInsightsRaw = s.comparative_insights ?? s.comparativeInsights ?? null;
          if (typeof comparativeInsightsRaw === 'string') {
            try {
              comparativeInsightsRaw = JSON.parse(comparativeInsightsRaw);
            } catch {
              comparativeInsightsRaw = null;
            }
          }
          // Normalize comparativeOverall (direct percentile field from Room)
          const comparativeOverall = Number(s.comparativeOverall ?? s.comparative_overall ?? 0);

          const comparativeInsights = comparativeInsightsRaw ?? {
            overall_percentile: s.overall_percentile ?? s.overallPercentile ?? comparativeOverall ?? 0,
            facial_structure_percentile: s.facial_structure_percentile ?? s.facialStructurePercentile ?? 0,
            physique_percentile: s.physique_percentile ?? s.physiquePercentile ?? 0,
            presence_percentile: s.presence_percentile ?? s.presencePercentile ?? 0,
            summary: s.percentile_summary ?? s.percentileSummary ?? ''
          };

          return {
            ...s,
            id: stableId,
            img: s.img ?? s.imageUri ?? s.image_uri ?? '',
            score: Number(s.score ?? overall),
            overall_rating: overall,
            image_date: s.image_date ?? s.imageDate ?? s.date ?? '',
            label: s.label ?? facialShape ?? '',
            physique_rating: physiqueRating,
            facial_structure_rating: facialStructureRating,
            presence_vibe_rating: presenceVibeRating,
            facial_shape: facialShape,
            positive_feedback: positiveFeedback,
            negative_feedback: negativeFeedback,
            suggestions: suggestions,
            resources: resources,
            evaluator_summary: evaluatorSummary,
            image_summary: imageSummary,
            comparative_insights: comparativeInsights,
            comparativeOverall: comparativeOverall,
            goldenScore: s.goldenScore != null ? Number(s.goldenScore) : undefined,
            goldenBreakdown: s.goldenBreakdown ?? undefined,
            symmetryPercent: s.symmetryPercent != null ? Number(s.symmetryPercent) : undefined,
            mouthToFaceWidthPercent: s.mouthToFaceWidthPercent != null ? Number(s.mouthToFaceWidthPercent) : undefined,
            eyeSpacingRatio: s.eyeSpacingRatio != null ? Number(s.eyeSpacingRatio) : undefined,
            faceRatio: s.faceRatio != null ? Number(s.faceRatio) : undefined,
            noseToFaceRatio: s.noseToFaceRatio != null ? Number(s.noseToFaceRatio) : undefined,
          } as ScanResult;
        });

        const avg = normalized.length
          ? Number(
              (
                normalized.reduce((acc: number, s: any) => acc + Number(s.overall_rating ?? s.score ?? 0), 0) /
                normalized.length
              ).toFixed(1)
            )
          : 0.0;

        setUserData(prev => ({ ...prev, history: normalized, avgScore: avg }));
        return;
      }
    };

    return () => {
      delete window.receiveFromNative;
    };
  }, []);

  const handleNewScan = (result: Partial<ScanResult>) => {
    // Room is the source of truth for history.
    // We only navigate to the result screen; we do NOT append to local history.
    const fullResult: ScanResult = {
      ...(result as ScanResult),
      id: (result as any).id ?? Date.now(),
      date: (result as any).date ?? 'NOW',
      image_date: result.image_date || new Date().toISOString().split('T')[0]
    };

    // Credits are allowed to be tracked locally (native will also sync dailyTokens).
    setUserData(prev => ({ ...prev, credits: Math.max(0, prev.credits - 1) }));

    setViewingScan(fullResult);
    setActiveTab('result');
  };

  const handleUpdateScan = (updatedScan: ScanResult) => {
    // Do not mutate local history; ask native/Room to persist updates.
    try {
      window.Android?.postMessage(JSON.stringify({ action: 'updateScan', payload: updatedScan }));
    } catch (e) {
      console.warn('Failed to post updateScan', e);
    }

    // Keep the details screen feeling responsive; Room will re-hydrate history.
    setViewingScan(updatedScan);
  };

  const handleOpenScan = (scan: ScanResult) => {
    setViewingScan(scan);
    setActiveTab('result');
  };

  if (activeTab === 'scan') {
    return (
      <ScanView
        onBack={() => setActiveTab('dashboard')}
        onResult={handleNewScan}
        credits={userData.credits}
        swToken={userData.swToken}
        deviceId={userData.deviceId}
        pendingScanImage={pendingScanImage}
        onClearPendingScanImage={() => setPendingScanImage(null)}
        pendingFaceAnalysis={pendingFaceAnalysis}
        onClearPendingFaceAnalysis={() => setPendingFaceAnalysis(null)}
      />
    );
  }

  return (
    <div className="relative w-full min-h-screen bg-black font-sans flex flex-col text-white selection:bg-[#00E5FF] selection:text-black overflow-x-hidden">
      <div className="fixed inset-0 z-0 pointer-events-none">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-30"
          style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1550684848-fac1c5b4e853?q=80&w=2070")' }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black via-black/90 to-black" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:40px_40px] opacity-20" />
      </div>

      <div className="relative z-10 flex-1 flex flex-col">
        {activeTab === 'dashboard' ? (
          <DashboardView userData={userData} onSelectScan={handleOpenScan} onViewAll={() => setActiveTab('logs')} />
        ) : activeTab === 'logs' ? (
          // IMPORTANT: do not pass onUpdateUser here; LogsView must not mutate history locally.
          <LogsView userData={userData} onSelectScan={handleOpenScan} />
        ) : activeTab === 'tips' ? (
          <TipsView />
        ) : activeTab === 'result' && viewingScan ? (
          <ResultDetailView
            scan={viewingScan}
            history={userData.history}
            onBack={() => {
              setViewingScan(null);
              setActiveTab('dashboard');
            }}
            onUpdateScan={handleUpdateScan}
            swToken={userData.swToken}
          />
        ) : activeTab === 'profile' ? (
          <ProfileView userData={userData} onUpdateUser={setUserData} />
        ) : (
          <DashboardView userData={userData} onSelectScan={handleOpenScan} onViewAll={() => setActiveTab('logs')} />
        )}
      </div>

      <div className={`fixed bottom-0 left-0 right-0 z-50 pb-6 pt-10 px-4 pointer-events-none transition-opacity duration-300 ${isLandscape ? '' : 'bg-gradient-to-t from-black via-black/90 to-transparent'} ${isModalOpen ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
        <div className="max-w-fit mx-auto flex items-center justify-center gap-1 bg-black/40 backdrop-blur-xl border border-white/10 rounded-3xl p-1 pointer-events-auto shadow-[0_10px_40px_rgba(0,0,0,0.8)]">
          <NavIcon icon={<Home size={18} />} label="HOME" isActive={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} />
          <NavIcon icon={<History size={18} />} label="LOGS" isActive={activeTab === 'logs'} onClick={() => setActiveTab('logs')} />

          <div className="relative mx-2">
            <button
              onClick={() => setActiveTab('scan')}
              className="group relative w-14 h-14 rounded-full flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
            >
              <div className="absolute inset-0 bg-[#00E5FF] rounded-full blur-md opacity-20 group-hover:opacity-40 transition-opacity" />
              <div className="relative w-11 h-11 bg-white rounded-full flex items-center justify-center shadow-[0_0_15px_rgba(0,229,255,0.5)] z-10">
                <ScanLine size={18} className="text-black" strokeWidth={2.5} />
              </div>
            </button>
            <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap">
              <span className="text-[7px] font-bold text-[#00E5FF] tracking-[0.2em] uppercase">Scan</span>
            </div>
          </div>

          <NavIcon icon={<Lightbulb size={18} />} label="TIPS" isActive={activeTab === 'tips'} onClick={() => setActiveTab('tips')} />
          <NavIcon icon={<User size={18} />} label="PROFILE" isActive={activeTab === 'profile'} onClick={() => setActiveTab('profile')} />
        </div>
      </div>
    </div>
  );
};

const NavIcon: React.FC<{ icon: React.ReactNode; label: string; isActive: boolean; onClick: () => void }> = ({
  icon,
  label,
  isActive,
  onClick
}) => (
  <button
    onClick={onClick}
    className={`flex flex-col items-center gap-0.5 p-1 transition-all active:scale-95 w-11 group ${
      isActive ? 'opacity-100' : 'opacity-40 hover:opacity-80'
    }`}
  >
    <div className={`transition-transform duration-300 ${isActive ? 'text-white scale-105' : 'text-gray-300 group-hover:text-white'}`}>
      {icon}
    </div>
    <span className={`text-[6px] font-bold tracking-wider uppercase ${isActive ? 'text-[#00E5FF]' : 'text-gray-500'}`}>{label}</span>
  </button>
);

export default App;
