import React, { useState, useEffect } from 'react';
import { Home, User, ScanLine, History, Lightbulb } from 'lucide-react';
import DashboardView from './components/DashboardView';
import ProfileView from './components/ProfileView';
import ScanView from './components/ScanView';
import ResultDetailView from './components/ResultDetailView';
import ComparisonView from './components/ComparisonView';
import LogsView from './components/LogsView';
import TipsView from './components/TipsView';
import { AppTab, UserState, ScanResult } from './types';

const INITIAL_USER: UserState = {
  credits: 5,
  avgScore: 7.0,
  streak: 23,
  history: [
    {
      id: 3,
      date: 'TODAY',
      image_date: new Date().toISOString().split('T')[0],
      img: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200',
      label: 'OVAL',
      score: 7.0,
      overall_rating: 7.0,
      physique_rating: 6.5,
      facial_structure_rating: 7.5,
      facial_shape: "Oval",
      presence_vibe_rating: 7.0,
      image_evaluation_summary: "Masculine Physique & Gaze",
      positive_feedback: [
        "Exhibits strong facial symmetry, a key indicator of genetic fitness and attractiveness.",
        "Maintains direct and engaging eye contact, signaling confidence and approachability.",
        "Displays a genuine, warm smile with visible dimples, which is consistently rated positively in social perception studies.",
        "Hair is well-groomed and styled effectively, complementing the facial structure.",
        "Visible upper body areas suggest a lean physique, indicating a healthy body fat percentage."
      ],
      negative_feedback: [
        "Jawline definition, while present, lacks the pronounced angularity often associated with peak male facial masculinity and attractiveness.",
        "Cheekbones are not highly prominent, which can reduce the perception of facial strength and definition.",
        "Upper body muscularity, based on visible areas, does not convey significant power or breadth, which is a strong evolutionary cue for male attractiveness.",
        "The overall expression, while friendly, lacks a certain intensity or gravitas that can signal higher status or dominance, potentially limiting perceived versatility in social contexts."
      ],
      suggestions: [
        "Implement a targeted resistance training program focusing on shoulder and upper back development to enhance the V-taper and perceived masculine breadth.",
        "Explore exercises or lifestyle adjustments (e.g., consistent chewing of harder foods) aimed at further defining the masseter muscles and jawline.",
        "Experiment with slight variations in hair styling that could further emphasize the angles of the face, such as a slightly higher fade or more defined part.",
        "Practice cultivating a broader range of non-verbal expressions, including more assertive or serious gazes, to expand your perceived emotional range and presence.",
        "Ensure consistent hydration and a balanced diet to optimize skin health and overall vitality, which subtly contributes to perceived attractiveness."
      ],
      resources: [
        "Buss, D. M. (1989). Sex differences in human mate preferences: Evolutionary hypotheses tested in 37 cultures. Behavioral and Brain Sciences, 12(1), 1-14.",
        "Little, A. C., Burt, D. M., & Perrett, D. I. (2006). What is good looking and what is not: The perception of attractiveness. In The Handbook of Evolutionary Psychology (pp. 283-304). John Wiley & Sons.",
        "Singh, D. (1993). Adaptive significance of female physical attractiveness: Role of waist-to-hip ratio. Journal of Personality and Social Psychology, 65(2), 293-307.",
        "Tiddeman, B. P., Burt, D. M., & Perrett, D. I. (2001). Prototyping and transforming facial images for studies of attractiveness. Perception, 30(10), 1215-1231.",
        "DeBruine, L. M., Jones, B. C., Smith, F. G., & Little, A. C. (2005). The effect of facial masculinity/femininity on the perception of health. Perception, 34(10), 1199-1205."
      ],
      evaluator_summary: "You present with a highly approachable demeanor, characterized by symmetrical facial features and a genuine smile that fosters immediate engagement. While your current physique appears lean, there is an opportunity to significantly enhance perceived masculine strength through targeted muscular development. Focusing on increasing jawline definition and cultivating a broader range of expressive cues would further elevate your overall aesthetic impact.",
      comparative_insights: {
        overall_percentile: 70,
        facial_structure_percentile: 75,
        physique_percentile: 60,
        presence_percentile: 70,
        summary: "This individual's facial structure and engaging presence place him comfortably above average in overall attractiveness within the general population. While his physique is lean, it doesn't stand out as a primary strength compared to his facial appeal. Strategic improvements in muscularity and jawline definition would likely shift his comparative standing even higher."
      },
      attributes: { 
        face: '7.5/10', 
        body: '6.5/10', 
        vibe: '7.0/10', 
        shape: 'Oval',
        symmetry: '7.5/10' 
      }
    }
  ]
};

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [userData, setUserData] = useState<UserState>(INITIAL_USER);
  const [viewingScan, setViewingScan] = useState<ScanResult | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab, viewingScan?.id]);

  useEffect(() => {
    const saved = localStorage.getItem('sannr_user_data');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.history)) {
          setUserData(parsed);
        }
      } catch (e) {
        console.error("Failed to load user data", e);
      }
    }
  }, []);

  useEffect(() => {
    const saveData = () => {
      try {
        localStorage.setItem('sannr_user_data', JSON.stringify(userData));
      } catch (e) {
        if (e instanceof DOMException && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED')) {
          setUserData(prev => ({
            ...prev,
            history: prev.history.slice(0, 3)
          }));
        }
      }
    };
    saveData();
  }, [userData]);

  useEffect(() => {
    // Notify native that UI is ready
    if (window.Android) {
      console.log("Sending UI ready message to native");
      window.Android.postMessage(
        JSON.stringify({ action: "uiReady" })
      );
    } else {
      
    }

    // Receive data from native
    window.receiveFromNative = (payload) => {
      console.log("Received data from native:", payload);
      if (
        payload &&
        typeof payload === "object" &&
        "dailyTokens" in payload
      ) {
        const dailyTokens = Number((payload as any).dailyTokens);
        if (!isNaN(dailyTokens)) {
          console.log("Received daily tokens from native:", dailyTokens);
          setUserData(prev => ({
            ...prev,
            credits: dailyTokens
          }));
        }
      } else if (payload && typeof payload === "object" && "scans" in payload) {
        const scansRaw = (payload as any).scans;
        console.log("Received scans from native:", scansRaw);

        const parsed = Array.isArray(scansRaw)
          ? scansRaw
          : (typeof scansRaw === "string" ? JSON.parse(scansRaw) : []);

        if (!Array.isArray(parsed)) return;

        const normalized = parsed.map((s: any, i: number) => {
          const overall = Number(s.overall ?? s.overall_rating ?? s.score ?? 0);

          return {
            ...s,
            id: s.id ?? Date.now() + i,

            // Dashboard expects these:
            img: s.img ?? s.imageUri ?? s.image_uri ?? "",
            score: Number(s.score ?? overall),
            overall_rating: Number(s.overall_rating ?? overall),
            image_date: s.image_date ?? s.imageDate ?? s.date ?? "",

            // keep label consistent too
            label: s.label ?? s.facialShape ?? ""
          };
        });

        console.log("scansRaw type:", typeof scansRaw, "isArray:", Array.isArray(scansRaw));
        console.log("parsed length:", Array.isArray(parsed) ? parsed.length : "not array");
        console.log("first parsed item:", Array.isArray(parsed) ? parsed[0] : parsed);

        setUserData(prev => ({ ...prev, history: normalized }));
      }
    };

    return () => {
      delete window.receiveFromNative;
    };
  }, []);

  const handleNewScan = (result: Partial<ScanResult>) => {
    const fullResult: ScanResult = {
      ...(result as ScanResult),
      id: Date.now(),
      date: 'NOW',
      image_date: result.image_date || new Date().toISOString().split('T')[0]
    };

    setUserData(prev => {
      const newHistory = [fullResult, ...prev.history].slice(0, 15);
      const newAvg = (newHistory.reduce((acc, curr) => acc + curr.overall_rating, 0) / newHistory.length).toFixed(1);
      return {
        ...prev,
        credits: Math.max(0, prev.credits - 1),
        history: newHistory,
        avgScore: parseFloat(newAvg)
      };
    });
  
    setViewingScan(fullResult);
    setActiveTab('result');
  };

  const handleUpdateScan = (updatedScan: ScanResult) => {
    setUserData(prev => ({
      ...prev,
      history: prev.history.map(h => h.id === updatedScan.id ? updatedScan : h)
    }));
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
          <LogsView userData={userData} onUpdateUser={setUserData} onSelectScan={handleOpenScan} />
        ) : activeTab === 'tips' ? (
          <TipsView />
        ) : (activeTab === 'result' && viewingScan) ? (
          <ResultDetailView 
            scan={viewingScan} 
            history={userData.history}
            onBack={() => { setViewingScan(null); setActiveTab('dashboard'); }}
            onUpdateScan={handleUpdateScan}
          />
        ) : activeTab === 'profile' ? (
          <ProfileView userData={userData} onUpdateUser={setUserData} />
        ) : (
          <DashboardView userData={userData} onSelectScan={handleOpenScan} onViewAll={() => setActiveTab('logs')} />
        )}
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-50 bg-gradient-to-t from-black via-black/90 to-transparent pb-6 pt-10 px-4 pointer-events-none">
        <div className="max-w-fit mx-auto flex items-center justify-center gap-1 bg-black/40 backdrop-blur-xl border border-white/10 rounded-3xl p-1 pointer-events-auto shadow-[0_10px_40px_rgba(0,0,0,0.8)]">
          <NavIcon 
            icon={<Home size={18} />} 
            label="HOME" 
            isActive={activeTab === 'dashboard'} 
            onClick={() => setActiveTab('dashboard')} 
          />
          <NavIcon 
            icon={<History size={18} />} 
            label="LOGS" 
            isActive={activeTab === 'logs'} 
            onClick={() => setActiveTab('logs')} 
          />
          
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

          <NavIcon 
            icon={<Lightbulb size={18} />} 
            label="TIPS" 
            isActive={activeTab === 'tips'} 
            onClick={() => setActiveTab('tips')} 
          />
          <NavIcon 
            icon={<User size={18} />} 
            label="PROFILE" 
            isActive={activeTab === 'profile'} 
            onClick={() => setActiveTab('profile')} 
          />
        </div>
      </div>
    </div>
  );
};

const NavIcon: React.FC<{ icon: React.ReactNode; label: string; isActive: boolean; onClick: () => void }> = ({ 
  icon, label, isActive, onClick 
}) => (
  <button 
    onClick={onClick}
    className={`flex flex-col items-center gap-0.5 p-1 transition-all active:scale-95 w-11 group ${isActive ? 'opacity-100' : 'opacity-40 hover:opacity-80'}`}
  >
    <div className={`transition-transform duration-300 ${isActive ? 'text-white scale-105' : 'text-gray-300 group-hover:text-white'}`}>
      {icon}
    </div>
    <span className={`text-[6px] font-bold tracking-wider uppercase ${isActive ? 'text-[#00E5FF]' : 'text-gray-500'}`}>{label}</span>
  </button>
);

export default App;
