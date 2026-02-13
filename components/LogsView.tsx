import React, { useMemo, useState, useEffect } from 'react';
import { Activity, ArrowUpDown, Calendar, ChevronRight, History, Star, Trash2, User, Zap, X, Check, AlertTriangle } from 'lucide-react';
import { UserState, ScanResult } from '../types';
import { useModalState } from '../hooks/useModal';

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
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [scanToDelete, setScanToDelete] = useState<ScanResult | null>(null);

  // Register modal with context
  useModalState(showDeleteModal);

  // Fade in/out state for delete modal
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleteModalRender, setDeleteModalRender] = useState(false);

  useEffect(() => {
    if (showDeleteModal) {
      setDeleteModalRender(true);
      requestAnimationFrame(() => setDeleteModalVisible(true));
    } else {
      setDeleteModalVisible(false);
      const timer = setTimeout(() => setDeleteModalRender(false), 300);
      return () => clearTimeout(timer);
    }
  }, [showDeleteModal]);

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
   * Opens the delete confirmation modal
   */
  const handleDeleteClick = (e: React.MouseEvent, scan: ScanResult) => {
    e.stopPropagation(); // Prevent opening the scan
    setScanToDelete(scan);
    setShowDeleteModal(true);
  };

  /**
   * Room is the source of truth for scan history.
   * Deleting a scan must be requested via native so Room can persist + rehydrate.
   * Native sends back updated scans list after successful delete.
   */
  const confirmDelete = () => {
    if (!scanToDelete) return;

    try {
      // Prefer native bridge.
      if (typeof window.Android !== 'undefined' && window.Android) {
        console.log("[SANNR DEBUG] deleteScan scanId:", scanToDelete.id);
        window.Android?.postMessage(
          JSON.stringify({
            action: 'deleteScan',
            scanId: scanToDelete.id
          })
        );
        setShowDeleteModal(false);
        setScanToDelete(null);
        return;
      }

      // Web-only fallback: if legacy local deletion is still desired in web builds,
      // allow it ONLY when onUpdateUser is provided.
      if (onUpdateUser) {
        onUpdateUser(prev => ({
          ...prev,
          history: (prev.history || []).filter(h => h.id !== scanToDelete.id)
        }));
      } else {
        console.warn('Delete requested but native bridge missing and no onUpdateUser provided.');
      }

      setShowDeleteModal(false);
      setScanToDelete(null);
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
                onDelete={(e) => handleDeleteClick(e, scan)}
              />
            ))
          )}
        </div>
      </div>

      {/* DELETE CONFIRMATION MODAL */}
      {deleteModalRender && scanToDelete && (
        <div className={`fixed inset-0 z-[100] bg-black/80 backdrop-blur-xl flex items-center justify-center p-6 transition-opacity duration-300 ${deleteModalVisible ? 'opacity-100' : 'opacity-0'}`}>
          <div className="w-full max-w-sm bg-black/40 border border-white/10 rounded-[32px] overflow-hidden shadow-2xl pointer-events-auto">
            <div className="px-6 pt-8 pb-4 text-center">
              <div className="w-14 h-14 rounded-full bg-red-500/10 flex items-center justify-center mx-auto mb-4 border border-red-500/20">
                <AlertTriangle size={24} className="text-red-500" />
              </div>
              <h3 className="text-xl font-black italic uppercase tracking-tighter text-white leading-none">Delete Evaluation</h3>
              <p className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] mt-3 leading-relaxed">This action cannot be undone</p>
            </div>

            {/* Preview of scan to delete */}
            <div className="px-6 pb-4">
              <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex items-center gap-3">
                <div
                  className="w-14 h-14 rounded-xl bg-gray-800 bg-cover bg-center shrink-0"
                  style={{ backgroundImage: `url(${scanToDelete.img})` }}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-[9px] font-bold text-gray-500 uppercase tracking-wide">
                    {scanToDelete.image_date || scanToDelete.date}
                  </p>
                  <p className="text-sm font-black text-white truncate uppercase italic tracking-tighter">
                    {scanToDelete.label || 'Evaluation'}
                  </p>
                  <p className="text-[10px] font-bold text-[#00E5FF]">
                    Score: {(scanToDelete.overall_rating || scanToDelete.score || 0).toFixed(1)}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 pt-2 space-y-4">
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowDeleteModal(false);
                    setScanToDelete(null);
                  }}
                  className="flex-1 h-14 rounded-2xl border border-white/10 bg-white/5 text-[10px] font-black text-gray-400 uppercase tracking-widest active:scale-95 transition-all"
                >
                  <X size={14} className="inline mr-1" /> Cancel
                </button>
                <button
                  onClick={confirmDelete}
                  className="flex-1 h-14 rounded-2xl bg-red-500 text-[10px] font-black text-white uppercase tracking-widest active:scale-95 transition-all shadow-[0_0_20px_rgba(239,68,68,0.3)]"
                >
                  <Trash2 size={14} className="inline mr-1" /> Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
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
          <div className="text-sm font-normal text-white truncate uppercase italic tracking-tighter">{scan.image_summary}</div>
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