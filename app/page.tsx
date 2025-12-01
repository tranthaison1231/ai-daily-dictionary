'use client';

import React, { useState, useEffect } from 'react';
import { Header } from '../components/Header';
import { DictationGame } from '../components/DictationGame';
import { SettingsModal } from '../components/SettingsModal';
import { UserLevel } from '@/services/types';

export default function Home() {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [userLevel, setUserLevel] = useState<UserLevel>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('dictation-daily-level');
      return (saved as UserLevel) || 'B1';
    }
    return 'B1';
  });

  useEffect(() => {
    localStorage.setItem('dictation-daily-level', userLevel);
  }, [userLevel]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-blue-100">
      <Header onOpenSettings={() => setIsSettingsOpen(true)} />
      <main className="container mx-auto">
        <DictationGame userLevel={userLevel} />
      </main>

      <SettingsModal 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)}
        currentLevel={userLevel}
        onSelectLevel={setUserLevel}
      />
    </div>
  );
}
