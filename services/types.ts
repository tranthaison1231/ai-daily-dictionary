export type UserLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';


export interface WordChallenge {
  word: string;
  phonetic?: string;
  definition: string;
  partOfSpeech: string;
  exampleSentence: string;
  difficulty: UserLevel;
}

export interface StoryChallenge {
  title: string;
  content: string;
  topic: string;
  difficulty: string;
}

export interface SentenceChallenge {
  sentence: string;
  difficulty: string;
  translation?: string; // Optional translation or context
}

export interface StoryConfig {
  topic: string;
  wordCount: number;
  difficulty: UserLevel;
}

export enum GameStatus {
  IDLE = 'IDLE',
  LOADING = 'LOADING',
  PLAYING = 'PLAYING',
  SUCCESS = 'SUCCESS',
  FAILURE = 'FAILURE', // Used when giving up
}

export type GameMode = 'WORD' | 'SENTENCE' | 'STORY';

export interface AudioState {
  isPlaying: boolean;
  isLoading: boolean;
  hasLoaded: boolean;
}