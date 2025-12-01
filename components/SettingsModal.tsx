import React from 'react';
import { X, Check } from 'lucide-react';
import { UserLevel } from '@/services/types';


interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLevel: UserLevel;
  onSelectLevel: (level: UserLevel) => void;
}

const LEVELS: { id: UserLevel; label: string; description: string }[] = [
  { id: 'A1', label: 'A1 - Beginner', description: 'Basic vocabulary and simple sentences.' },
  { id: 'A2', label: 'A2 - Elementary', description: 'Frequently used expressions and routine tasks.' },
  { id: 'B1', label: 'B1 - Intermediate', description: 'Standard input on familiar matters.' },
  { id: 'B2', label: 'B2 - Upper Intermediate', description: 'Complex text and technical discussions.' },
  { id: 'C1', label: 'C1 - Advanced', description: 'Demanding, longer texts and implicit meaning.' },
  { id: 'C2', label: 'C2 - Proficiency', description: 'Virtually everything heard or read with ease.' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, currentLevel, onSelectLevel }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between p-6 border-b border-slate-100">
          <h2 className="text-xl font-serif font-bold text-slate-800">Settings</h2>
          <button 
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>
        
        <div className="p-6">
          <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">Proficiency Level</h3>
          <div className="space-y-2">
            {LEVELS.map((level) => (
              <button
                key={level.id}
                onClick={() => onSelectLevel(level.id)}
                className={`w-full flex items-center justify-between p-4 rounded-xl border transition-all ${
                  currentLevel === level.id
                    ? 'border-primary bg-blue-50 text-primary ring-1 ring-primary'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="text-left">
                  <div className="font-semibold">{level.label}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{level.description}</div>
                </div>
                {currentLevel === level.id && (
                  <div className="bg-primary text-white p-1 rounded-full">
                    <Check size={14} />
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
        
        <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-slate-900 text-white rounded-lg font-medium hover:bg-slate-800 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
