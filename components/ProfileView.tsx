import React, { useState, useRef, useEffect } from 'react';
import {
  Settings, User, Crown, Shield, FileText, Trash2, ExternalLink,
  ChevronRight, ScanLine, Download, Upload, CheckCircle2, AlertCircle, X, Check, Star, Share2
} from 'lucide-react';
import { UserState, ScanResult } from '../types';
import UpgradeModal from './UpgradeModal';
import { useModalState } from '../hooks/useModal';

interface ProfileViewProps {
  userData: UserState;
  onUpdateUser?: React.Dispatch<React.SetStateAction<UserState>>;
}

const ProfileView: React.FC<ProfileViewProps> = ({ userData, onUpdateUser }) => {
  const [feedback, setFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showGenderModal, setShowGenderModal] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [exportFilename, setExportFilename] = useState(`sannr_history_${new Date().toISOString().split('T')[0]}`);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Register modals with context
  useModalState(showExportModal);
  useModalState(showGenderModal);
  useModalState(showUpgradeModal);

  // Fade in/out state for modals
  const [exportModalVisible, setExportModalVisible] = useState(false);
  const [exportModalRender, setExportModalRender] = useState(false);
  const [genderModalVisible, setGenderModalVisible] = useState(false);
  const [genderModalRender, setGenderModalRender] = useState(false);

  useEffect(() => {
    if (showExportModal) {
      setExportModalRender(true);
      requestAnimationFrame(() => setExportModalVisible(true));
    } else {
      setExportModalVisible(false);
      const timer = setTimeout(() => setExportModalRender(false), 300);
      return () => clearTimeout(timer);
    }
  }, [showExportModal]);

  useEffect(() => {
    if (showGenderModal) {
      setGenderModalRender(true);
      requestAnimationFrame(() => setGenderModalVisible(true));
    } else {
      setGenderModalVisible(false);
      const timer = setTimeout(() => setGenderModalRender(false), 300);
      return () => clearTimeout(timer);
    }
  }, [showGenderModal]);

  const handleGenderSelect = (gender: 'Male' | 'Female') => {
    if (typeof window.Android !== 'undefined' && window.Android) {
      window.Android.postMessage(JSON.stringify({ action: 'updateGender', gender }));
    }
    setShowGenderModal(false);
  };

  const showFeedback = (message: string, type: 'success' | 'error' = 'success') => {
    setFeedback({ message, type });
    setTimeout(() => setFeedback(null), 3000);
  };

  const performExport = () => {
    if (userData.history.length === 0) {
      showFeedback("No history to export", "error");
      return;
    }

    try {
      // Define headers explicitly to ensure consistency
      const headers = [
        'id', 'date', 'image_date', 'img', 'label', 'score', 
        'overall_rating', 'physique_rating', 'facial_structure_rating', 
        'facial_shape', 'presence_vibe_rating', 'positive_feedback', 
        'negative_feedback', 'suggestions', 'resources', 
        'evaluator_summary', 'image_summary', 
        'comparative_insights', 'attributes'
      ];
      
      const csvRows = [headers.join(',')];

      for (const row of userData.history) {
        const values = headers.map(header => {
          let val = (row as any)[header];
          
          // Requirement: Keep the field but remove the base64 values
          if (header === 'img') {
            val = ""; 
          }

          // Handle complex types by stringifying them and escaping quotes
          let cellValue = "";
          if (val === null || val === undefined) {
            cellValue = "";
          } else if (typeof val === 'object') {
            cellValue = JSON.stringify(val);
          } else {
            cellValue = String(val);
          }
          
          // Escape quotes and wrap in quotes for CSV
          const escaped = cellValue.replace(/"/g, '""');
          return `"${escaped}"`;
        });
        csvRows.push(values.join(','));
      }

      const csvContent = csvRows.join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `${exportFilename.replace('.csv', '')}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      setShowExportModal(false);
      showFeedback("EXPORT SUCCESSFUL");
    } catch (e) {
      console.error("Export Error:", e);
      showFeedback("Export failed", "error");
    }
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const lines = text.split('\n').filter(line => line.trim());
        if (lines.length < 2) throw new Error("File empty or invalid format");

        const headers = lines[0].split(',').map(h => h.replace(/"/g, ''));
        const importedData: ScanResult[] = lines.slice(1).map(line => {
          const values: string[] = [];
          let current = '';
          let inQuotes = false;
          for (let i = 0; i < line.length; i++) {
            const char = line[i];
            if (char === '"') {
              if (inQuotes && line[i + 1] === '"') {
                current += '"';
                i++;
              } else {
                inQuotes = !inQuotes;
              }
            } else if (char === ',' && !inQuotes) {
              values.push(current);
              current = '';
            } else {
              current += char;
            }
          }
          values.push(current);

          const obj: any = {};
          headers.forEach((h, i) => {
            let val = values[i];
            if (val && (val.startsWith('{') || val.startsWith('['))) {
              try {
                val = JSON.parse(val);
              } catch (e) {}
            }
            if (val && !isNaN(Number(val)) && typeof val === 'string' && val.trim() !== '') {
              val = Number(val) as any;
            }
            obj[h] = val;
          });
          return obj as ScanResult;
        });

        if (onUpdateUser) {
          onUpdateUser(prev => {
            const existingIds = new Set(prev.history.map(h => h.id));
            const newHistory = [...prev.history];
            
            importedData.forEach(item => {
              if (!existingIds.has(item.id)) {
                newHistory.push(item);
              }
            });

            const newAvg = newHistory.length > 0 
              ? parseFloat((newHistory.reduce((acc, curr) => acc + (curr.overall_rating || 0), 0) / newHistory.length).toFixed(1))
              : prev.avgScore;

            return {
              ...prev,
              history: newHistory,
              avgScore: newAvg
            };
          });
          showFeedback("IMPORT SUCCESSFUL");
        }
      } catch (err) {
        console.error("Import Error:", err);
        showFeedback("Invalid CSV format", "error");
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  return (
    <div className="flex flex-col animate-in fade-in duration-500 bg-black min-h-screen">
      <div className="px-6 pt-12 pb-6 flex justify-between items-center bg-black">
        <h1 className="text-3xl font-black italic tracking-tighter text-white uppercase">Settings</h1>
        
        {feedback && (
          <div className={`flex items-center gap-2 px-4 py-2 rounded-full border shadow-lg animate-in slide-in-from-right-4 duration-300 ${feedback.type === 'success' ? 'bg-[#00E5FF]/10 border-[#00E5FF] text-[#00E5FF]' : 'bg-red-500/10 border-red-500 text-red-500'}`}>
            {feedback.type === 'success' ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
            <span className="text-[10px] font-black tracking-widest uppercase">{feedback.message}</span>
          </div>
        )}
      </div>

      <div className="px-6 pb-32 space-y-8">
        <div className="space-y-4">
          <h3 className="text-[10px] font-bold text-gray-500 tracking-[0.2em] px-1 uppercase">Attributes</h3>
          <div className="space-y-2">
            <ProfileRow
              icon={<User size={16} />}
              label="Gender"
              value={userData.gender || 'Male'}
              onClick={() => setShowGenderModal(true)}
              action={<ChevronRight size={14} className="text-gray-600" />}
            />
            <ProfileRow
              icon={<Crown size={16} className="text-yellow-500" />}
              label="Current Plan"
              value={<span className="text-yellow-500 font-bold uppercase">{
                userData.plan === 'plus_monthly' ? 'Plus' :
                userData.plan === 'promo_plus_monthly' ? 'Plus (promo)' :
                userData.plan === 'pro_monthly' ? 'Pro' :
                userData.plan === 'promo_pro_monthly' ? 'Pro (promo)' :
                'Free'
              }</span>}
              onClick={() => setShowUpgradeModal(true)}
              action={<span className="text-[10px] font-bold text-gray-500 uppercase">Manage</span>}
            />
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="text-[10px] font-bold text-gray-500 tracking-[0.2em] px-1 uppercase">Data Management</h3>
          <div className="space-y-2">
            <ProfileRow 
              icon={<Download size={16} className="text-[#00E5FF]" />} 
              label="Export History" 
              onClick={() => setShowExportModal(true)}
              action={<span className="text-[10px] font-bold text-[#00E5FF] uppercase">CSV</span>}
            />
            <ProfileRow 
              icon={<Upload size={16} className="text-[#00FF94]" />} 
              label="Import History" 
              onClick={handleImportClick}
              action={<span className="text-[10px] font-bold text-[#00FF94] uppercase">Select</span>}
            />
            <input 
              ref={fileInputRef}
              type="file" 
              accept=".csv" 
              className="hidden" 
              onChange={handleFileImport}
            />
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="text-[10px] font-bold text-gray-500 tracking-[0.2em] px-1 uppercase">Feedback</h3>
          <div className="space-y-2">
            <ProfileRow
              icon={<Star size={16} className="text-yellow-500" />}
              label="Rate Us on Google Play"
              onClick={() => {
                if (typeof window.Android !== 'undefined' && window.Android) {
                  window.Android.postMessage(JSON.stringify({ action: 'rateClicked' }));
                }
              }}
            />
            <ProfileRow
              icon={<Share2 size={16} className="text-[#00E5FF]" />}
              label="Share Application"
              onClick={() => {
                if (typeof window.Android !== 'undefined' && window.Android) {
                  window.Android.postMessage(JSON.stringify({ action: 'shareClicked' }));
                }
              }}
            />
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="text-[10px] font-bold text-gray-500 tracking-[0.2em] px-1 uppercase">Legal & Privacy</h3>
          <div className="space-y-2">
            <ProfileRow
              icon={<Shield size={16} />}
              label="Privacy Policy"
              onClick={() => window.open('https://saintsware.com/privacy-policy.html', '_blank')}
              action={<ExternalLink size={14} className="text-gray-600" />}
            />
            <ProfileRow
              icon={<FileText size={16} />}
              label="Terms of Use"
              onClick={() => window.open('https://saintsware.com/terms-of-use.html', '_blank')}
              action={<ExternalLink size={14} className="text-gray-600" />}
            />
          </div>
        </div>

        <div className="pt-4">
          <button
            onClick={() => {
              if (window.confirm("ARE YOU SURE? THIS WILL PERMANENTLY ERASE ALL SCANS.")) {
                if (onUpdateUser) onUpdateUser(prev => ({ ...prev, history: [], avgScore: 0 }));
                showFeedback("DATA WIPED", "error");
              }
            }}
            className="w-full py-5 border border-red-500/30 bg-red-500/5 rounded-2xl flex items-center justify-center gap-3 group transition-all active:scale-[0.98]"
          >
            <Trash2 size={18} className="text-red-500" />
            <span className="text-xs font-black text-red-500 tracking-widest uppercase">Wipe All Data</span>
          </button>
          <p className="text-[9px] text-gray-600 text-center mt-4 uppercase leading-relaxed px-8 font-medium">
            This action is irreversible. All local scans and neural evaluations will be destroyed.
          </p>
        </div>
      </div>

      {/* CUSTOM EXPORT MODAL */}
      {exportModalRender && (
        <div className={`fixed inset-0 z-[100] bg-black/80 backdrop-blur-xl flex items-center justify-center p-6 transition-opacity duration-300 ${exportModalVisible ? 'opacity-100' : 'opacity-0'}`}>
           <div className="w-full max-w-sm bg-black/40 border border-white/10 rounded-[32px] overflow-hidden shadow-2xl">
              <div className="px-6 pt-8 pb-4 text-center">
                 <div className="w-14 h-14 rounded-full bg-[#00E5FF]/10 flex items-center justify-center mx-auto mb-4 border border-[#00E5FF]/20">
                    <Download size={24} className="text-[#00E5FF]" />
                 </div>
                 <h3 className="text-xl font-black italic uppercase tracking-tighter text-white leading-none">Export Vector Data</h3>
                 <p className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] mt-3 leading-relaxed">Name your evaluation log archive</p>
                 <p className="text-[9px] font-bold text-red-500 italic uppercase tracking-tight mt-2">
                   * Images will not be part of this back
                 </p>
              </div>

              <div className="p-8 space-y-6">
                 <div className="relative group">
                    <input 
                      autoFocus
                      type="text" 
                      value={exportFilename}
                      onChange={(e) => setExportFilename(e.target.value)}
                      placeholder="filename"
                      className="w-full h-16 bg-white/5 border border-white/10 rounded-2xl px-5 text-white font-mono text-sm focus:outline-none focus:border-[#00E5FF] transition-all placeholder:text-gray-700"
                    />
                    <div className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-600 group-focus-within:text-[#00E5FF]">
                       <span className="text-[10px] font-bold">.CSV</span>
                    </div>
                 </div>

                 <div className="flex gap-3 pt-2">
                    <button 
                      onClick={() => setShowExportModal(false)}
                      className="flex-1 h-14 rounded-2xl border border-white/10 bg-white/5 text-[10px] font-black text-gray-400 uppercase tracking-widest active:scale-95 transition-all"
                    >
                      <X size={14} className="inline mr-1" /> Abort
                    </button>
                    <button 
                      onClick={performExport}
                      className="flex-1 h-14 rounded-2xl bg-[#00E5FF] text-[10px] font-black text-black uppercase tracking-widest active:scale-95 transition-all shadow-[0_0_20px_rgba(0,229,255,0.3)]"
                    >
                      <Check size={14} className="inline mr-1" /> Export
                    </button>
                 </div>
              </div>
           </div>
        </div>
      )}

      {/* Gender Selection Modal */}
      {genderModalRender && (
        <div className={`fixed inset-0 z-[100] bg-black/80 backdrop-blur-xl flex items-center justify-center p-6 transition-opacity duration-300 ${genderModalVisible ? 'opacity-100' : 'opacity-0'}`}>
          <div className="w-full max-w-sm bg-black/40 border border-white/10 rounded-[32px] overflow-hidden shadow-2xl">
            <div className="px-6 pt-8 pb-4 text-center">
              <div className="w-14 h-14 rounded-full bg-[#00E5FF]/10 flex items-center justify-center mx-auto mb-4 border border-[#00E5FF]/20">
                <User size={24} className="text-[#00E5FF]" />
              </div>
              <h3 className="text-xl font-black italic uppercase tracking-tighter text-white leading-none">Select Gender</h3>
              <p className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em] mt-3 leading-relaxed">Choose your gender identity</p>
            </div>

            <div className="p-6 pt-2 space-y-4">
              <div className="flex gap-3">
                <button
                  onClick={() => handleGenderSelect('Male')}
                  className="flex-1 h-14 rounded-2xl border border-[#00E5FF]/30 bg-[#00E5FF]/10 text-[10px] font-black text-[#00E5FF] uppercase tracking-widest active:scale-95 transition-all hover:bg-[#00E5FF]/20"
                >
                  Male
                </button>
                <button
                  onClick={() => handleGenderSelect('Female')}
                  className="flex-1 h-14 rounded-2xl border border-[#FF6B9D]/30 bg-[#FF6B9D]/10 text-[10px] font-black text-[#FF6B9D] uppercase tracking-widest active:scale-95 transition-all hover:bg-[#FF6B9D]/20"
                >
                  Female
                </button>
              </div>
              <button
                onClick={() => setShowGenderModal(false)}
                className="w-full h-14 rounded-2xl border border-white/10 bg-white/5 text-[10px] font-black text-gray-400 uppercase tracking-widest active:scale-95 transition-all"
              >
                <X size={14} className="inline mr-1" /> Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <UpgradeModal isOpen={showUpgradeModal} onClose={() => setShowUpgradeModal(false)} />
    </div>
  );
};

const ProfileRow: React.FC<{ 
  icon: React.ReactNode; 
  label: string; 
  value?: React.ReactNode; 
  action?: React.ReactNode;
  onClick?: () => void;
}> = ({ 
  icon, label, value, action, onClick 
}) => (
  <div 
    onClick={onClick}
    className={`bg-white/5 border border-white/5 rounded-2xl p-5 flex items-center justify-between transition-all group uppercase ${onClick ? 'cursor-pointer hover:bg-white/10 active:scale-[0.99] active:bg-white/15' : ''}`}
  >
    <div className="flex items-center gap-4">
      <div className="text-gray-400 group-hover:text-white transition-colors">
        {icon}
      </div>
      <span className="text-sm font-bold text-gray-200 group-hover:text-white tracking-tight">{label}</span>
    </div>
    <div className="flex items-center gap-3">
      {value && <span className="text-sm text-gray-400 font-medium">{value}</span>}
      {action && <div>{action}</div>}
    </div>
  </div>
);

export default ProfileView;