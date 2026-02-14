import React, { useState } from 'react';
import { TrendingUp, Zap, ChevronRight, Crown, Sparkles, Star } from 'lucide-react';
import { UserState, ScanResult } from '../types';
import UpgradeModal from './UpgradeModal';
import { useOrientation } from '../hooks/useOrientation';
import { useModalState } from '../hooks/useModal';

interface DashboardViewProps {
  userData: UserState;
  onSelectScan: (scan: ScanResult) => void;
  onViewAll: () => void;
}

const DashboardView: React.FC<DashboardViewProps> = ({ userData, onSelectScan, onViewAll }) => {
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const { isLandscape, containerRef } = useOrientation();
  useModalState(showUpgradeModal);

  // Calculate true average from history
  const history = userData.history || [];
  const calculatedAvg = history.length > 0
    ? (history.reduce((acc, curr) => acc + (curr.overall_rating || curr.score || 0), 0) / history.length).toFixed(1)
    : "0.0";

  // Calculate real aesthetic trend (difference between recent and older scores)
  const calculateTrend = () => {
    if (history.length < 2) return 0;

    // Sort by date (oldest first)
    const sortedByDate = [...history].sort((a, b) => {
      const dateA = new Date(a.image_date || a.date || 0).getTime();
      const dateB = new Date(b.image_date || b.date || 0).getTime();
      return dateA - dateB;
    });

    // Split into older half and recent half
    const midpoint = Math.floor(sortedByDate.length / 2);
    const olderScans = sortedByDate.slice(0, midpoint);
    const recentScans = sortedByDate.slice(midpoint);

    // Calculate averages for each half
    const olderAvg = olderScans.reduce((acc, s) => acc + (s.overall_rating || s.score || 0), 0) / olderScans.length;
    const recentAvg = recentScans.reduce((acc, s) => acc + (s.overall_rating || s.score || 0), 0) / recentScans.length;

    return recentAvg - olderAvg;
  };

  const aestheticTrend = calculateTrend();

  // Dynamic Streak Calculation
  const calculateStreak = () => {
    if (history.length === 0) return 0;

    // Get unique dates from history (YYYY-MM-DD format)
    const scanDates = new Set(
      history.map(h => {
        const d = h.image_date || h.date;
        // Basic normalization if date is "TODAY" or "NOW"
        if (d === 'TODAY' || d === 'NOW') return new Date().toISOString().split('T')[0];
        return d;
      })
    );

    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    // If no scan today and no scan yesterday, streak is broken (0)
    if (!scanDates.has(todayStr) && !scanDates.has(yesterdayStr)) {
      return 0;
    }

    // Start from the most recent valid streak date
    let currentStreak = 0;
    let checkDate = scanDates.has(todayStr) ? new Date(today) : new Date(yesterday);

    while (true) {
      const checkStr = checkDate.toISOString().split('T')[0];
      if (scanDates.has(checkStr)) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }

    return currentStreak;
  };

  const dynamicStreak = calculateStreak();

  // Calculate average comparativeOverall from all scans
  const avgPercentile = history.length > 0
    ? Math.round(
        history.reduce((acc, curr) => acc + (curr.comparativeOverall ?? 0), 0) / history.length
      )
    : 0;
  const percentileLabel = avgPercentile >= 50 ? 'Top' : 'Bottom';

  // Configuration for the SVG chart dimensions
  const width = 400;
  const height = 90; 
  const padding = 15; 

  // Dynamic Chart Path generation
  const getChartPath = () => {
    if (history.length === 0) {
      // If no data, return a baseline path
      return `M0,${height - padding} L${width},${height - padding}`;
    }

    // Sort by date (oldest first), take last 6, to show progression from left (oldest) to right (newest)
    const sortedByDate = [...history].sort((a, b) => {
      const dateA = new Date(a.image_date || a.date || 0).getTime();
      const dateB = new Date(b.image_date || b.date || 0).getTime();
      return dateA - dateB;
    });
    const scores = sortedByDate.slice(-6).map(s => s.overall_rating || s.score || 0);

    if (scores.length === 1) {
      // If only one score, draw a flat line at that score's height
      const y = height - (scores[0] / 10 * (height - padding * 2) + padding);
      return `M0,${y} L${width},${y}`;
    }

    const step = width / (scores.length - 1);
    let path = `M0,${height - (scores[0] / 10 * (height - padding * 2) + padding)}`;
    scores.forEach((s, i) => {
      if (i === 0) return;
      const x = i * step;
      const y = height - (s / 10 * (height - padding * 2) + padding);
      path += ` L${x},${y}`;
    });
    return path;
  };

  const chartPath = getChartPath();
  const areaPath = `${chartPath} L${width},${height} L0,${height} Z`;

  // Performance Metrics Card Component (reusable)
  const PerformanceMetricsCard = ({ className = "" }: { className?: string }) => (
    <div className={`relative overflow-hidden rounded-2xl bg-surface-dark/60 backdrop-blur-sm border border-white/10 p-5 group hover:border-neon-teal/30 transition-colors duration-500 ${className}`}>
      <div className="absolute -top-20 -right-20 w-60 h-60 bg-neon-teal/10 rounded-full blur-[80px] pointer-events-none"></div>
      <div className="flex justify-between items-start mb-6 relative z-10">
        <div>
          <p className="text-xs font-bold text-neon-teal uppercase tracking-widest mb-1 flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]">sensors</span>
            Performance Metrics
          </p>
          <div className="flex items-baseline gap-2">
            <span className="text-5xl font-bold tracking-tighter text-white drop-shadow-[0_0_10px_rgba(0,240,255,0.3)]">{calculatedAvg}</span>
            <span className="text-lg text-gray-500 font-light">/10</span>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <div className={`flex items-center gap-1 px-3 py-1.5 rounded-full border shadow-[0_0_10px_rgba(0,240,255,0.1)] ${
            aestheticTrend >= 0
              ? 'bg-neon-teal/10 text-neon-teal border-neon-teal/20'
              : 'bg-red-500/10 text-red-400 border-red-500/20'
          }`}>
            <span className="material-symbols-outlined text-[16px]">
              {aestheticTrend >= 0 ? 'trending_up' : 'trending_down'}
            </span>
            <span className="text-xs font-bold">
              {aestheticTrend >= 0 ? '+' : ''}{aestheticTrend.toFixed(1)}
            </span>
          </div>
          <p className="text-[10px] text-gray-500 font-mono mt-1 uppercase tracking-tighter">Aesthetic Trend</p>
        </div>
      </div>

      <div className="relative h-14 w-full mb-4">
        <svg className="w-full h-full" preserveAspectRatio="none" viewBox={`0 0 ${width} ${height}`}>
          <defs>
            <linearGradient id="chartGradient" x1="0%" x2="0%" y1="0%" y2="100%">
              <stop offset="0%" stopColor="#00f0ff" stopOpacity="0.3"></stop>
              <stop offset="100%" stopColor="#00f0ff" stopOpacity="0"></stop>
            </linearGradient>
          </defs>
          <line stroke="white" strokeOpacity="0.05" strokeWidth="1" x1="0" x2={width} y1={height * 0.2} y2={height * 0.2}></line>
          <line stroke="white" strokeOpacity="0.05" strokeWidth="1" x1="0" x2={width} y1={height * 0.5} y2={height * 0.5}></line>
          <line stroke="white" strokeOpacity="0.05" strokeWidth="1" x1="0" x2={width} y1={height * 0.8} y2={height * 0.8}></line>
          <path d={areaPath} fill="url(#chartGradient)"></path>
          <path className="chart-path" d={chartPath} fill="none" stroke="#00f0ff" strokeLinecap="round" strokeWidth="3"></path>
          {history.length > 0 && (() => {
            const newestScan = [...history].sort((a, b) => {
              const dateA = new Date(a.image_date || a.date || 0).getTime();
              const dateB = new Date(b.image_date || b.date || 0).getTime();
              return dateB - dateA;
            })[0];
            const newestScore = newestScan.overall_rating || newestScan.score || 0;
            return (
              <circle
                className="shadow-neon"
                cx={width}
                cy={height - (newestScore / 10 * (height - padding * 2) + padding)}
                fill="#00f0ff"
                r="4"
                stroke="#000"
                strokeWidth="1"
              />
            );
          })()}
        </svg>
        <div className="absolute inset-0 flex justify-between items-end pointer-events-none px-1">
          <span className="text-[8px] text-gray-600 font-mono">HIST</span>
          <span className="text-[8px] text-gray-600 font-mono">AVG</span>
          <span className="text-[8px] text-gray-600 font-mono">DATA</span>
          <span className="text-[8px] text-neon-teal font-mono font-bold tracking-tighter">NOW</span>
        </div>
      </div>

      <div className="flex justify-between items-center text-sm text-gray-400">
        <p className="text-[10px] font-mono bg-white/5 px-2 py-0.5 rounded border border-white/10 uppercase">v2.0_Active</p>
      </div>
    </div>
  );

  // Stats Grid Component (reusable)
  const StatsGrid = () => (
    <div className="grid grid-cols-2 gap-3">
      {/* Streak Card */}
      <div className="flex flex-col justify-between gap-2 rounded-xl py-3 px-4 bg-surface-dark border border-white/5 hover:border-neon-teal/30 transition-all group">
        <div className="flex justify-between items-center">
          <div className="w-8 h-8 rounded-lg bg-gray-900 flex items-center justify-center group-hover:bg-neon-teal/10 transition-colors">
            <span className="material-symbols-outlined text-gray-400 group-hover:text-neon-teal text-[20px] transition-colors">local_fire_department</span>
          </div>
          <span className="text-[13px] text-neon-teal/70 font-mono uppercase">Current Streak</span>
        </div>
        <div>
          <p className="text-2xl font-bold leading-tight text-white group-hover:text-neon-teal transition-colors">
            {dynamicStreak} {dynamicStreak === 1 ? 'Day' : 'Days'}
          </p>
        </div>
      </div>

      {/* Percentile Card */}
      <div className="flex flex-col justify-between gap-2 rounded-xl py-3 px-4 bg-surface-dark border border-white/5 hover:border-neon-teal/30 transition-all group">
        <div className="flex justify-between items-center">
          <div className="w-8 h-8 rounded-lg bg-gray-900 flex items-center justify-center group-hover:bg-neon-teal/10 transition-colors">
            <span className="material-symbols-outlined text-gray-400 group-hover:text-neon-teal text-[20px] transition-colors">verified</span>
          </div>
          <span className="text-[13px] text-neon-teal/70 font-mono uppercase">Percentile</span>
        </div>
        <div>
          <p className="text-2xl font-bold leading-tight text-white group-hover:text-neon-teal transition-colors">
            {percentileLabel} <span className="text-neon-teal">{100 - avgPercentile}%</span>
          </p>
        </div>
      </div>
    </div>
  );

  // Recent Analysis Section Component (reusable)
  const RecentAnalysis = () => (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-lg font-bold leading-tight tracking-tight text-white flex items-center gap-2">
          <span className="w-1 h-5 bg-neon-teal rounded-full"></span>
          Recent Analysis
        </h2>
        <button
          onClick={onViewAll}
          className="text-xs font-bold text-neon-teal hover:text-white uppercase tracking-wider transition-colors"
        >
          View Log
        </button>
      </div>
      <div className="flex overflow-x-auto gap-4 pb-4 no-scrollbar snap-x">
        {history.length > 0 ? (
          <>
            {[...history].sort((a, b) => {
              const dateA = new Date(a.image_date || a.date || 0).getTime();
              const dateB = new Date(b.image_date || b.date || 0).getTime();
              return dateB - dateA;
            }).map((scan) => (
              <div
                key={scan.id}
                onClick={() => onSelectScan(scan)}
                className="snap-center shrink-0 w-36 flex flex-col gap-2 group cursor-pointer"
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-gray-800 border border-transparent group-hover:border-neon-teal/50 transition-all">
                  <div
                    className="absolute inset-0 bg-cover bg-center opacity-80 group-hover:opacity-100 transition-all duration-500 group-hover:scale-105"
                    style={{ backgroundImage: `url("${scan.img}")` }}
                  ></div>
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent"></div>
                  <div className="absolute bottom-2 left-2 right-2">
                    <div className="flex justify-between items-end">
                      <span className="font-bold text-neon-teal text-xl drop-shadow-md">{(scan.overall_rating || scan.score || 0).toFixed(1)}</span>
                      <span className="material-symbols-outlined text-white/70 text-[18px]">face</span>
                    </div>
                  </div>
                </div>
                <div className="mt-1 px-0.5">
                  <p className="text-[12px] font-bold text-gray-500 font-mono uppercase tracking-wider">
                    {scan.image_date || scan.date}
                  </p>
                </div>
              </div>
            ))}

            {/* Upgrade to Plus Card */}
            <div
              className="snap-center shrink-0 w-36 flex flex-col gap-2 group cursor-pointer"
              onClick={() => setShowUpgradeModal(true)}
            >
              <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-gradient-to-br from-[#FFD700]/20 via-black to-[#FFA500]/10 border border-[#FFD700]/20 group-hover:border-[#FFD700] transition-all flex flex-col items-center justify-center p-4 text-center shadow-[0_0_15px_rgba(255,215,0,0.1)] group-hover:shadow-[0_0_25px_rgba(255,215,0,0.3)]">
                <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"></div>
                <div className="relative z-10">
                  <div className="w-12 h-12 rounded-full bg-[#FFD700]/10 flex items-center justify-center mx-auto mb-3 border border-[#FFD700]/20 group-hover:scale-110 transition-transform shadow-[0_0_15px_rgba(255,215,0,0.2)]">
                    <Crown size={24} className="text-[#FFD700] animate-pulse" />
                  </div>
                  <div className="bg-[#FFD700] text-black text-[8px] font-black px-2 py-0.5 rounded-full mb-2 inline-block shadow-lg">PLUS</div>
                  <p className="text-[10px] font-black text-white uppercase tracking-tighter leading-tight">Unlock Neural Intelligence</p>
                  <p className="text-[7px] text-gray-500 font-bold uppercase tracking-widest mt-2">Deeper Metrics</p>
                </div>
              </div>
              <div className="mt-1 px-0.5">
                <p className="text-[10px] font-bold text-[#FFD700] font-mono uppercase tracking-wider">Upgrade</p>
              </div>
            </div>
          </>
        ) : (
          <div className="w-full py-12 flex flex-col items-center justify-center opacity-20 text-center uppercase border border-dashed border-white/10 rounded-2xl">
            <span className="material-symbols-outlined text-[48px] mb-4">analytics</span>
            <p className="text-xs font-black tracking-widest">No Vector Data Found</p>
          </div>
        )}
      </div>
    </div>
  );

  // Landscape layout
  if (isLandscape) {
    return (
      <div ref={containerRef} className="fixed inset-0 flex flex-row bg-black animate-in fade-in duration-700 font-display">
        {/* Left Side - Performance Metrics */}
        <div className="w-1/2 h-full flex flex-col p-4 overflow-hidden">
          {/* Header */}
          <div className="flex justify-between items-center mb-4">
            <h1 className="text-3xl font-black italic tracking-tighter text-white lowercase">sann<span className="text-neon-teal">r</span></h1>
            <div className="bg-surface-dark/60 backdrop-blur-md border border-white/10 rounded-full pl-3 pr-1 py-1 flex items-center gap-2 shadow-lg">
              <span className="text-[9px] text-gray-400 font-bold tracking-widest uppercase">Credits</span>
              <div className="bg-neon-teal text-black text-[9px] font-black px-2 py-0.5 rounded-full">
                {userData.credits}
              </div>
            </div>
          </div>

          {/* Performance Card - fills remaining space */}
          <PerformanceMetricsCard className="flex-1" />
        </div>

        {/* Right Side - Stats & Recent Analysis */}
        <div className="w-1/2 h-full flex flex-col p-4 overflow-y-auto">
          <StatsGrid />
          <div className="mt-6 flex-1">
            <RecentAnalysis />
          </div>
          {/* Footer spacing for navigation */}
          <div className="h-20 shrink-0"></div>
        </div>

        <UpgradeModal isOpen={showUpgradeModal} onClose={() => setShowUpgradeModal(false)} />
      </div>
    );
  }

  // Portrait layout - original design
  return (
    <div ref={containerRef} className="flex flex-col animate-in fade-in duration-700 font-display">
      {/* sannr Header */}
      <div className="px-6 pt-10 pb-6 flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-black italic tracking-tighter text-white lowercase">sann<span className="text-neon-teal">r</span></h1>
        </div>

        <div className="bg-surface-dark/60 backdrop-blur-md border border-white/10 rounded-full pl-3 pr-1 py-1 flex items-center gap-3 shadow-lg">
          <span className="text-[10px] text-gray-400 font-bold tracking-widest uppercase">Credits</span>
          <div className="bg-neon-teal text-black text-[10px] font-black px-2.5 py-1 rounded-full shadow-[0_0_10px_rgba(0, 240, 255, 0.5)]">
            {userData.credits}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-6 p-4">
        <PerformanceMetricsCard />
        <StatsGrid />

        {/* Recent Analysis Section */}
        <div className="mt-2 mb-8 -mx-4 px-4">
          <RecentAnalysis />
        </div>
      </div>

      {/* Footer spacing for navigation */}
      <div className="h-28"></div>

      <UpgradeModal isOpen={showUpgradeModal} onClose={() => setShowUpgradeModal(false)} />
    </div>
  );
};

export default DashboardView;