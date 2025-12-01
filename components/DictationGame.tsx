import { AlertCircle, ChevronRight, HelpCircle, Play, RefreshCw } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { decodeAudioData, decodeBase64 } from '../services/audioUtils';
import { generateDailyWord, generateSentence, generateSpeech, generateStory } from '../services/geminiService';
import { GameMode, GameStatus, SentenceChallenge, StoryChallenge, StoryConfig, WordChallenge } from '../services/types';
import { UserLevel } from '../services/types';

interface DictationGameProps {
  userLevel: UserLevel;
}

export const DictationGame: React.FC<DictationGameProps> = ({ userLevel }) => {
  const [mode, setMode] = useState<GameMode>('WORD');
  const [status, setStatus] = useState<GameStatus>(GameStatus.IDLE);
  
  // Data State
  const [wordData, setWordData] = useState<WordChallenge | null>(null);
  const [storyData, setStoryData] = useState<StoryChallenge | null>(null);
  const [sentenceData, setSentenceData] = useState<SentenceChallenge | null>(null);
  
  // Input State
  const [userInput, setUserInput] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [storyConfig, setStoryConfig] = useState<StoryConfig>({
    topic: 'Travel',
    wordCount: 30,
    difficulty: userLevel
  });

  // Audio State
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Fallback State
  const [currentText, setCurrentText] = useState<string>("");
  const [useWebSpeech, setUseWebSpeech] = useState(false);

  // Audio Context Ref
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);

  const initAudioContext = () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }
  };

  const resetGame = () => {
    setStatus(GameStatus.IDLE);
    setWordData(null);
    setStoryData(null);
    setSentenceData(null);
    setUserInput('');
    setFeedback(null);
    setAudioBuffer(null);
    setError(null);
    setIsPlaying(false);
    setUseWebSpeech(false);
    setCurrentText("");
  };

  // Switch modes resets everything
  const switchMode = (newMode: GameMode) => {
    setMode(newMode);
    resetGame();
  };

  const loadContent = useCallback(async () => {
    try {
      setStatus(GameStatus.LOADING);
      setError(null);
      setFeedback(null);
      setUserInput('');
      setAudioBuffer(null);
      setUseWebSpeech(false);
      
      let textToSpeak = "";

      if (mode === 'WORD') {
        const data = await generateDailyWord(userLevel);
        setWordData(data);
        textToSpeak = data.word;
      } else if (mode === 'SENTENCE') {
        const data = await generateSentence(userLevel);
        setSentenceData(data);
        textToSpeak = data.sentence;
      } else {
        const data = await generateStory({ ...storyConfig, difficulty: userLevel });
        setStoryData(data);
        textToSpeak = data.content;
      }
      
      setCurrentText(textToSpeak);

      // Generate Audio
      try {
        const base64Audio = await generateSpeech(textToSpeak);
        
        // Decode Audio
        initAudioContext();
        if (audioContextRef.current) {
          const bytes = decodeBase64(base64Audio);
          const buffer = await decodeAudioData(bytes, audioContextRef.current, 24000);
          setAudioBuffer(buffer);
        }
      } catch (audioErr) {
        console.warn("Gemini TTS failed, falling back to Web Speech API", audioErr);
        setUseWebSpeech(true);
      }

      setStatus(GameStatus.PLAYING);
    } catch (err) {
      console.error(err);
      setError("Failed to load content. Please check your connection or try again.");
      setStatus(GameStatus.IDLE);
    }
  }, [mode, storyConfig, userLevel]);

  // Initial load for WORD and SENTENCE modes
  useEffect(() => {
    if (mode === 'WORD' || mode === 'SENTENCE') {
      loadContent();
    }
    return () => {
        if(audioContextRef.current) {
            audioContextRef.current.close();
        }
        window.speechSynthesis.cancel();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userLevel, mode]); // Reload when userLevel or mode changes

  const playAudio = useCallback(async () => {
    if (useWebSpeech) {
        if (!currentText) return;
        
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(currentText);
        utterance.lang = 'en-US';
        utterance.rate = 0.9; // Slightly slower for better dictation
        
        utterance.onstart = () => setIsPlaying(true);
        utterance.onend = () => setIsPlaying(false);
        utterance.onerror = () => setIsPlaying(false);
        
        window.speechSynthesis.speak(utterance);
        return;
    }

    if (!audioBuffer || !audioContextRef.current) return;
    
    if (audioContextRef.current.state === 'suspended') {
      await audioContextRef.current.resume();
    }

    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
      } catch (e) { /* ignore */ }
    }

    const source = audioContextRef.current.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContextRef.current.destination);
    
    source.onended = () => setIsPlaying(false);
    
    setIsPlaying(true);
    sourceNodeRef.current = source;
    source.start();
  }, [audioBuffer, useWebSpeech, currentText]);

  // Feedback State
  const [diffResult, setDiffResult] = useState<{ word: string; isCorrect: boolean }[] | null>(null);

  const checkAnswer = (target: string, input: string) => {
    // Normalize text: remove punctuation for comparison, keep for display? 
    // Actually, for the "masking" display, we want to show the TARGET words.
    // So we split the TARGET.
    
    const clean = (s: string) => s.replace(/[.,/#!$%^&*;:{}=\-_`~()]/g,"").toLowerCase();
    const targetWords = target.split(/\s+/);
    const inputWords = input.trim().split(/\s+/);
    
    // Simple index-based matching for now
    return targetWords.map((word, index) => {
      const inputWord = inputWords[index];
      const isCorrect = inputWord && clean(word) === clean(inputWord);
      return { word, isCorrect };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDiffResult(null);
    setFeedback(null);
    
    if (mode === 'WORD' && wordData) {
      const target = wordData.word.trim().toLowerCase();
      const input = userInput.trim().toLowerCase();

      if (input === target) {
        setStatus(GameStatus.SUCCESS);
        playAudio();
      } else {
        // For single word, we can just show the mask if length matches? 
        // Or just keep simple feedback for single word?
        // User request seems targeted at Sentence/Story.
        // But let's apply consistent logic.
        // For word, maybe just show "Incorrect" and mask it?
        setFeedback("Incorrect"); 
        // We can also use diffResult for word mode if we want to show partials?
        // Let's stick to simple feedback for WORD for now, or maybe the user wants it everywhere.
        // "For failing word let mark it" implies Sentence mode mainly.
        
        // Generate hint revealing correct characters
        let hint = '';
        const targetChars = wordData.word.split('');
        const inputChars = userInput.trim().toLowerCase().split('');
        
        targetChars.forEach((char, index) => {
            if (inputChars[index] && inputChars[index].toLowerCase() === char.toLowerCase()) {
                hint += char;
            } else {
                hint += '*';
            }
        });
        setFeedback(`Incorrect. Hint: ${hint}`);
      }
    } else if (mode === 'SENTENCE' && sentenceData) {
      const target = sentenceData.sentence.trim();
      const input = userInput.trim();
      
      // Strict check for success
      const cleanTarget = target.replace(/[.,/#!$%^&*;:{}=\-_`~()]/g,"").toLowerCase();
      const cleanInput = input.replace(/[.,/#!$%^&*;:{}=\-_`~()]/g,"").toLowerCase();

      if (cleanInput === cleanTarget) {
        setStatus(GameStatus.SUCCESS);
        playAudio();
      } else {
        // Generate Diff
        const diff = checkAnswer(target, input);
        setDiffResult(diff);
        setFeedback("Incorrect");
      }
    } else if (mode === 'STORY' && storyData) {
        // For story, we usually just finish. But maybe we want intermediate checks?
        // Current logic finishes immediately.
        setStatus(GameStatus.SUCCESS);
    }
  };

  const handleGiveUp = () => {
    setStatus(GameStatus.FAILURE);
  };

  // Story Mode: Calculate Accuracy
  const calculateAccuracy = () => {
    if (!storyData) return 0;
    const targetWords = storyData.content.toLowerCase().replace(/[.,/#!$%^&*;:{}=\-_`~()]/g,"").split(/\s+/);
    const userWords = userInput.toLowerCase().replace(/[.,/#!$%^&*;:{}=\-_`~()]/g,"").split(/\s+/);
    
    // Simple intersection calculation
    const targetSet = new Set(targetWords);
    let matchCount = 0;
    userWords.forEach(w => {
      if (targetSet.has(w)) matchCount++;
    });
    
    // Cap at 100
    const percentage = Math.min(100, Math.round((matchCount / targetWords.length) * 100));
    return percentage;
  };

  // --- RENDER HELPERS ---

  if (status === GameStatus.LOADING) {
    return (
      <div className="flex h-[calc(100vh-65px)] flex-col items-center justify-center min-h-[50vh] animate-pulse">
        <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-slate-500 font-medium">
            {mode === 'WORD' ? 'Curating your daily word...' : mode === 'SENTENCE' ? 'Generating sentence...' : 'Writing your story...'}
        </p>
      </div>
    );
  }

  if (error) {
     return (
        <div className="max-w-md mx-auto mt-12 p-6 bg-red-50 rounded-xl border border-red-100 text-center">
            <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
            <p className="text-red-800 mb-4">{error}</p>
            <button 
                onClick={loadContent}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium"
            >
                Try Again
            </button>
        </div>
     )
  }

  const isRevealed = status === GameStatus.SUCCESS || status === GameStatus.FAILURE;

  // --- STORY CONFIG FORM ---
  if (mode === 'STORY' && status === GameStatus.IDLE) {
    return (
      <div className="max-w-xl mx-auto mt-8 bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
         <div className="flex justify-center mb-6">
            <div className="flex bg-slate-100 p-1 rounded-xl">
                <button onClick={() => switchMode('WORD')} className="px-4 py-2 text-sm font-medium text-slate-500 hover:text-slate-900 rounded-lg">Word</button>
                <button onClick={() => switchMode('SENTENCE')} className="px-4 py-2 text-sm font-medium text-slate-500 hover:text-slate-900 rounded-lg">Sentence</button>
                <button className="px-4 py-2 text-sm font-medium bg-white text-primary shadow-sm rounded-lg">Story</button>
            </div>
         </div>
         
         <h2 className="text-2xl font-serif font-bold text-slate-800 mb-6 text-center">Customize Your Story</h2>
         
         <div className="space-y-6">
            <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Topic</label>
                <input 
                    type="text" 
                    value={storyConfig.topic}
                    onChange={(e) => setStoryConfig({...storyConfig, topic: e.target.value})}
                    placeholder="e.g. Space Travel, Ancient Rome, Cooking"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-primary focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                />
            </div>
            
            <div className="grid grid-cols-1 gap-4">
                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Word Count (~{storyConfig.wordCount})</label>
                    <input 
                        type="range" 
                        min="20" 
                        max="100" 
                        step="10"
                        value={storyConfig.wordCount}
                        onChange={(e) => setStoryConfig({...storyConfig, wordCount: parseInt(e.target.value)})}
                        className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer mt-4 accent-primary"
                    />
                </div>
            </div>

            <button 
                onClick={loadContent}
                className="w-full py-4 bg-primary text-white rounded-xl font-semibold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200 flex items-center justify-center gap-2"
            >
                <Play size={20} />
                Generate & Listen
            </button>
         </div>
      </div>
    );
  }

  // --- MAIN GAME UI (All Modes) ---
  return (
    <div className="max-w-2xl mx-auto mt-8 px-4 pb-20">
      
      {/* Mode Switcher (only show when playing story or idle word/sentence) */}
      {!isRevealed && (
          <div className="flex justify-center mb-8">
            <div className="flex bg-slate-100 p-1 rounded-xl shadow-inner">
                <button 
                    onClick={() => switchMode('WORD')} 
                    className={`px-6 py-2 text-sm font-medium rounded-lg transition-all ${mode === 'WORD' ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                >
                    Daily Word
                </button>
                <button 
                    onClick={() => switchMode('SENTENCE')} 
                    className={`px-6 py-2 text-sm font-medium rounded-lg transition-all ${mode === 'SENTENCE' ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                >
                    Sentence
                </button>
                <button 
                    onClick={() => switchMode('STORY')} 
                    className={`px-6 py-2 text-sm font-medium rounded-lg transition-all ${mode === 'STORY' ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                >
                    Story Mode
                </button>
            </div>
          </div>
      )}

      {/* Audio Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 sm:p-12 text-center mb-6 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500"></div>
        
        <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-widest mb-6">
            {mode === 'WORD' ? 'Listen & Type the Word' : mode === 'SENTENCE' ? 'Listen & Type the Sentence' : `Listen to the Story: ${storyData?.title || ''}`}
        </h2>
        
        <button 
          onClick={playAudio}
          disabled={!audioBuffer && !useWebSpeech}
          className={`
            group relative w-24 h-24 sm:w-32 sm:h-32 rounded-full flex items-center justify-center mx-auto mb-8 transition-all duration-300
            ${isPlaying 
                ? 'bg-indigo-50 scale-110 shadow-inner' 
                : 'bg-primary hover:bg-blue-700 shadow-xl shadow-blue-200 hover:scale-105 active:scale-95'
            }
          `}
        >
            {isPlaying ? (
                <div className="flex items-center gap-1">
                    <div className="w-1.5 h-6 bg-indigo-500 rounded-full audio-wave-bar"></div>
                    <div className="w-1.5 h-10 bg-indigo-500 rounded-full audio-wave-bar"></div>
                    <div className="w-1.5 h-8 bg-indigo-500 rounded-full audio-wave-bar"></div>
                    <div className="w-1.5 h-12 bg-indigo-500 rounded-full audio-wave-bar"></div>
                    <div className="w-1.5 h-5 bg-indigo-500 rounded-full audio-wave-bar"></div>
                </div>
            ) : (
                <Play className="w-10 h-10 sm:w-12 sm:h-12 text-white ml-2 group-hover:scale-110 transition-transform" fill="currentColor" />
            )}
        </button>

        <p className="text-slate-500 text-sm mb-2">
            {isPlaying ? 'Listening...' : 'Click to hear the audio'}
        </p>
        
        {!isRevealed && mode === 'WORD' && (
             <div className="flex justify-center gap-2 text-xs text-slate-400">
                <span className="bg-slate-100 px-2 py-1 rounded">{wordData?.partOfSpeech}</span>
                <span className="bg-slate-100 px-2 py-1 rounded">{wordData?.word.length} letters</span>
             </div>
        )}

        {/* Diff Result Display for Sentence Mode */}
        {!isRevealed && mode === 'SENTENCE' && diffResult && (
            <div className="mt-6 p-4 bg-amber-50 rounded-xl border border-amber-100 text-left">
                <div className="flex items-center gap-2 mb-2 text-amber-700 font-bold text-sm">
                    <AlertCircle size={16} />
                    <span>Incorrect</span>
                </div>
                <p className="text-lg font-serif leading-relaxed">
                    {diffResult.map((item, idx) => (
                        <span key={idx} className={item.isCorrect ? "text-green-600 font-medium" : "text-slate-300"}>
                            {item.isCorrect ? item.word : item.word.replace(/./g, '*')}
                            {" "}
                        </span>
                    ))}
                </p>
            </div>
        )}
      </div>

      {/* Input Section */}
      <div className="relative mb-8">
        {!isRevealed ? (
            <form onSubmit={handleSubmit} className="relative max-w-lg mx-auto">
                {mode === 'WORD' ? (
                    <input
                        type="text"
                        value={userInput}
                        onChange={(e) => setUserInput(e.target.value)}
                        placeholder="Type the word here..."
                        className={`
                            w-full text-center text-2xl sm:text-3xl font-serif font-bold py-4 bg-transparent border-b-2 outline-none transition-colors
                            ${feedback ? 'border-red-400 text-red-500' : 'border-slate-300 focus:border-primary text-slate-800'}
                        `}
                        autoFocus
                        autoComplete="off"
                        autoCorrect="off"
                        spellCheck="false"
                    />
                ) : mode === 'SENTENCE' ? (
                    <textarea
                        value={userInput}
                        onChange={(e) => setUserInput(e.target.value)}
                        placeholder="Type the sentence here..."
                        className={`
                            w-full text-center text-xl font-serif font-medium py-4 bg-transparent border-b-2 outline-none transition-colors resize-none h-24
                            ${feedback ? 'border-red-400 text-red-500' : 'border-slate-300 focus:border-primary text-slate-800'}
                        `}
                        autoFocus
                        autoComplete="off"
                        autoCorrect="off"
                        spellCheck="false"
                    />
                ) : (
                    <textarea
                        value={userInput}
                        onChange={(e) => setUserInput(e.target.value)}
                        placeholder="Type the story exactly as you hear it..."
                        className="w-full h-40 p-4 rounded-xl border border-slate-300 focus:border-primary focus:ring-2 focus:ring-blue-100 outline-none resize-none font-medium text-slate-800 leading-relaxed"
                        spellCheck="false"
                    />
                )}
                
                <div className="flex justify-center mt-8 gap-4">
                     <button
                        type="button"
                        onClick={handleGiveUp}
                        className="px-6 py-3 rounded-xl text-slate-500 hover:bg-slate-100 font-medium transition-colors flex items-center gap-2 text-sm"
                    >
                        <HelpCircle size={18} />
                        I give up
                    </button>
                    <button
                        type="submit"
                        disabled={!userInput}
                        className="px-8 py-3 bg-slate-900 text-white rounded-xl hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-slate-200 flex items-center gap-2 font-medium"
                    >
                        {mode === 'WORD' ? 'Check Spelling' : mode === 'SENTENCE' ? 'Check Sentence' : 'Check Story'}
                        <ChevronRight size={18} />
                    </button>
                </div>
                {/* Only show feedback text if it's NOT just "Incorrect" (which is handled by diff view) or if it's WORD mode */}
                {feedback && mode !== 'SENTENCE' && (
                    <p className="absolute -bottom-8 left-0 right-0 text-center text-red-500 text-sm font-medium animate-bounce">
                        {feedback}
                    </p>
                )}
            </form>
        ) : (
            <div className={`text-center p-6 rounded-2xl ${status === GameStatus.SUCCESS ? 'bg-green-50 border border-green-100' : 'bg-amber-50 border border-amber-100'}`}>
                 
                 {/* RESULT: WORD MODE */}
                 {mode === 'WORD' && (
                    <>
                        <h3 className="text-sm font-bold uppercase tracking-wider mb-2 text-slate-400">
                            {status === GameStatus.SUCCESS ? 'Correct!' : 'The word was'}
                        </h3>
                        <p className="text-4xl sm:text-5xl font-serif font-bold text-slate-900 mb-4">{wordData?.word}</p>
                        <div className="flex justify-center gap-4 mb-6">
                            {wordData?.phonetic && <span className="font-mono text-slate-500">/{wordData.phonetic}/</span>}
                            <span className="italic text-slate-600">{wordData?.partOfSpeech}</span>
                        </div>
                        
                        <div className="text-left bg-white/60 p-6 rounded-xl mb-6">
                            <p className="text-lg text-slate-800 mb-4 leading-relaxed">
                                <span className="font-bold text-slate-400 mr-2">Definition:</span>
                                {wordData?.definition}
                            </p>
                            <div className="bg-slate-100 p-4 rounded-lg border-l-4 border-slate-300">
                                <p className="text-slate-600 italic">"{wordData?.exampleSentence}"</p>
                            </div>
                        </div>
                    </>
                 )}

                 {/* RESULT: SENTENCE MODE */}
                 {mode === 'SENTENCE' && (
                    <>
                        <h3 className="text-sm font-bold uppercase tracking-wider mb-2 text-slate-400">
                            {status === GameStatus.SUCCESS ? 'Correct!' : 'The sentence was'}
                        </h3>
                        <p className="text-2xl sm:text-3xl font-serif font-bold text-slate-900 mb-6 leading-relaxed">"{sentenceData?.sentence}"</p>
                        
                        {sentenceData?.translation && (
                            <div className="text-left bg-white/60 p-6 rounded-xl mb-6">
                                <p className="text-lg text-slate-800 mb-2">
                                    <span className="font-bold text-slate-400 mr-2">Translation/Context:</span>
                                    {sentenceData.translation}
                                </p>
                            </div>
                        )}
                    </>
                 )}

                 {/* RESULT: STORY MODE */}
                 {mode === 'STORY' && storyData && (
                    <div className="text-left">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-serif text-xl font-bold text-slate-800">{storyData.title}</h3>
                            <span className={`px-3 py-1 rounded-full text-xs font-bold ${calculateAccuracy() > 80 ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                                {calculateAccuracy()}% Accuracy
                            </span>
                        </div>

                        <div className="mb-6 space-y-4">
                            <div className="bg-white p-4 rounded-xl border border-slate-200">
                                <p className="text-xs font-bold text-slate-400 uppercase mb-2">Original Story</p>
                                <p className="text-slate-800 leading-relaxed">{storyData.content}</p>
                            </div>
                            <div className="bg-white p-4 rounded-xl border border-slate-200">
                                <p className="text-xs font-bold text-slate-400 uppercase mb-2">Your Input</p>
                                <p className="text-slate-600 leading-relaxed font-mono text-sm whitespace-pre-wrap">{userInput}</p>
                            </div>
                        </div>
                    </div>
                 )}

                 <button
                    onClick={() => mode === 'STORY' ? resetGame() : loadContent()}
                    className="w-full sm:w-auto px-8 py-3 bg-primary text-white rounded-xl hover:bg-blue-700 transition-colors shadow-lg shadow-blue-200 flex items-center justify-center gap-2 font-medium mx-auto"
                >
                    <RefreshCw size={20} />
                    {mode === 'STORY' ? 'New Story' : mode === 'SENTENCE' ? 'Next Sentence' : 'Next Word'}
                </button>
            </div>
        )}
      </div>

    </div>
  );
};