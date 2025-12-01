import { BookOpen, Settings } from 'lucide-react';
import React from 'react';

interface HeaderProps {
  onOpenSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenSettings }) => {
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
      <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="bg-primary text-white p-2 rounded-lg">
            <BookOpen size={24} />
          </div>
          <div>
            <h1 className="font-serif text-xl font-bold text-slate-800 tracking-tight">Dictation Daily</h1>
            <p className="text-xs text-slate-500 font-medium tracking-wide">AI-POWERED VOCABULARY</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
           <button 
             onClick={onOpenSettings}
             className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
             aria-label="Settings"
           >
             <Settings size={20} />
           </button>
        </div>
      </div>
    </header>
  );
};