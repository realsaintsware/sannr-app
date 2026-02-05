import React, { useMemo, useState } from 'react';
import { Activity, ArrowUpDown, Calendar, ChevronRight, History, Star, Trash2, User, Zap } from 'lucide-react';
import { UserState, ScanResult } from '../types';

interface LogsViewProps {
  userData: UserState;
  onSelectScan: (scan: ScanResult) => void;
  /**
   * Legacy prop (local-only state mutation). Kept optional for backwards compat,
   * but Room should be the only source of truth for history.
   */
  onUpdateUser?: React.Dispatch<React.SetStateAction<UserState>>;
}

type SortField = 'image_date' | 'overall_rating' | 'facial_structure_rating' | 'physique_rating' | 'presence_vibe_rating';
type SortOrder = 'asc' | 'desc';

const LogsView: React.FC<LogsViewProps> = ({ userData, onSelectScan, onUpdateUser }) => {
  const [sortBy, setSortBy] = useState<SortField>('image_date');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  const sortedHistory = useMemo(() => {
    const history = [...(userData.history || [])];
    return history.sort((a, b) => {
      let valA: any = a[sortBy];
      let valB: any = b[sortBy];

      // Handle potentially missing values
      if (valA === undefined || valA === null) valA = sortBy === 'image_date' ? '' : 0;
      if (valB === undefined || valB === null) valB = sortBy === 'image_date' ? '' : 0;

      if (sortBy === 'image_date') {
        const dateA = new Date(valA).getTime();
        const dateB = new Date(valB).getTime();
        return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
      } else {
        return sortOrder === 'desc' ? (valB as number) - (valA as number) : (valA as number) - (valB as number);
      }
    });
  }, [userData.history, sortBy, sortOrder]);

  const toggleSortOrder = () => {
    setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
  };

  /**
   * Room is the source of truth for scan history.
   * Deleting a scan must be requested via native so Room can persist + rehydrate.
   * We do NOT mutate history locally here.
   */
  const handleDelete = (e: React.MouseEvent, scanId: string | number) => {
    e.stopPropagation(); // Prevent opening the scan

    if (!window.confirm('ARE YOU SURE? THIS EVALUATION WILL BE PERMANENTLY DELETED.')) return;

    try {
      // Prefer native bridge.
      if (typeof window.Android !== 'undefined' && window.Android) {
        window.Android?.postMessage(
          JSON.stringify({
            action: 'deleteScan',
            payload: { id: scanId }
          })
        );
        return;
      }

      // Web-only fallback: if legacy local deletion is still desired in web builds,
      // allow it ONLY when onUpdateUser is provided.
      if (onUpdateUser) {
        onUpdateUser(prev => ({
          ...prev,
          history: (prev.history || []).filter(h => h.id !== scanId)
        }));
      } else {
        console.warn('Delete requested but native bridge missing and no onUpdateUser provided.');
      }
    } catch (err) {
      console.error('Failed to request deleteScan', err);
      alert('Failed to delete evaluation.');
    }
  };

  const sortOptions = [
    { field: 'image_date' as SortField, label: 'Date', icon: <Calendar size={12} /> },
    { field: 'overall_rating' as SortField, label: 'Overall', icon: <Star size={12} /> },
    { field: 'facial_structure_rating' as SortField, label: 'Face', icon: <User size={12} /> },
    { field: 'physique_rating' as SortField, label: 'Body', icon: <Activity size={12} /> },
    { field: 'presence_vibe_rating' as SortField, label: 'Vibe', icon: <Zap size={12} /> },
  ];

  return (
    <div className="flex flex-col animate-in fade-in duration-500">
      <div className="px-6 pt-10 pb-4 flex justify-between items-end">
        <div>
          <div className="flex items-center gap-1.5 mb-1 opacity-60">
            <History size={12} className="text-[#00E5FF]" />
            <span className="text-[10px] font-mono tracking-widest text-[#00E5FF]">DATA_LOGS_V1</span>
          </div>
          <h1 className="text-3xl font-black italic tracking-tighter text-white uppercase">History</h1>
        </div>
        
        <div className="flex gap-2">
          <button 
            onClick={toggleSortOrder}
            className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-all active:scale-90 ${sortOrder === 'asc' ? 'bg-[#00E5FF]/10 border-[#00E5FF] text-[#00E5FF]' : 'bg-white/5 border-white/10 text-gray-400'}`}
          >
            <ArrowUpDown size={18} className={sortOrder === 'desc' ? 'rotate-180 transition-transform' : 'transition-transform'} />
          </button>
        </div>
      </div>

      {/* Sorting Controls */}
      <div className="px-6 mb-6 overflow-x-auto no-scrollbar flex gap-2">
        {sortOptions.map((opt) => (
          <button
            key={opt.field}
            onClick={() => setSortBy(opt.field)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-[9px] font-black uppercase tracking-widest transition-all whitespace-nowrap active:scale-95
              ${sortBy === opt.field 
                ? 'bg-[#00E5FF]/10 text-[#00E5FF] border-[#00E5FF] shadow-[0_0_15px_rgba(0,229,255,0.1)]' 
                : 'bg-white/5 border-white/10 text-gray-500 hover:text-white hover:border-white/20'
              }
            `}
          >
            {opt.icon}
            {opt.label}
          </button>
        ))}
      </div>

      <div className="px-6 pb-32">
        <div className="space-y-3">
          {sortedHistory.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center opacity-30 text-center px-10 uppercase">
              <History size={48} className="mb-4" />
              <p className="text-sm font-bold tracking-widest">No scans recorded yet</p>
            </div>
          ) : (
            sortedHistory.map((scan) => (
              <HistoryCard 
                key={scan.id} 
                scan={scan} 
                onClick={() => onSelectScan(scan)} 
                onDelete={(e) => handleDelete(e, scan.id)}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
};

const HistoryCard: React.FC<{ scan: ScanResult; onClick: () => void; onDelete: (e: React.MouseEvent) => void }> = ({ scan, onClick, onDelete }) => {
  const displayScore = scan.overall_rating || scan.score || 0;
  
  return (
    <button 
      onClick={onClick}
      className="w-full h-24 bg-white/[0.03] border border-white/5 rounded-2xl p-2.5 flex items-center gap-4 active:scale-[0.99] transition-all hover:bg-white/[0.08] hover:border-white/10 cursor-pointer group text-left relative overflow-hidden"
    >
      <div className="w-20 h-full rounded-xl bg-gray-800 bg-cover bg-center shrink-0 relative overflow-hidden shadow-inner" style={{ backgroundImage: `url(${scan.img})` }}>
        <div className="absolute bottom-1 right-1 bg-black/80 px-2 py-0.5 rounded-lg text-[10px] font-black text-white border border-white/10 backdrop-blur-md">
          {displayScore.toFixed(1)}
        </div>
      </div>
      <div className="flex-1 min-w-0 py-1 flex flex-col justify-between h-full">
        <div>
          <div className="flex justify-between items-start mb-0.5">
            <span className="text-[9px] font-bold text-gray-500 tracking-wide uppercase">
              {scan.image_date || scan.date}
            </span>
          </div>
          <div className="text-sm font-black text-white truncate uppercase italic tracking-tighter">{scan.label}</div>
        </div>
        
        <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
          <div 
            className="h-full bg-[#00E5FF] rounded-full shadow-[0_0_8px_#00E5FF]" 
            style={{ width: `${displayScore * 10}%` }} 
          />
        </div>
      </div>
      
      <div className="flex flex-col gap-2 h-full justify-center">
        <button 
          onClick={onDelete}
          className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 hover:bg-red-500/20 active:scale-90 transition-all group/del"
          title="Delete Scan"
        >
          <Trash2 size={16} className="group-hover/del:scale-110 transition-transform" />
        </button>
        <div className="p-2.5 text-gray-700 group-hover:text-white transition-colors">
          <ChevronRight size={16} />
        </div>
      </div>
    </button>
  );
};

export default LogsView;