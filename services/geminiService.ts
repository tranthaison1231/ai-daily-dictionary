import { GoogleGenAI, Type, Modality } from "@google/genai";
import { WordChallenge, StoryChallenge, StoryConfig, SentenceChallenge } from "./types";

const ai = new GoogleGenAI({ apiKey: process.env.NEXT_PUBLIC_API_KEY || '' });

export const generateDailyWord = async (difficulty: string = 'B1'): Promise<WordChallenge> => {
  const prompt = `Generate a single English vocabulary word suitable for a student at the ${difficulty} CEFR proficiency level.
  Include the word, a clear definition, its part of speech, and an example sentence where the word is used.
  The word should be appropriate for a spelling and dictation test at this level.`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          word: { type: Type.STRING },
          definition: { type: Type.STRING },
          partOfSpeech: { type: Type.STRING },
          exampleSentence: { type: Type.STRING },
          difficulty: { type: Type.STRING },
          phonetic: { type: Type.STRING, description: "IPA phonetic transcription if possible" }
        },
        required: ["word", "definition", "partOfSpeech", "exampleSentence", "difficulty"],
      },
    },
  });

  if (!response.text) {
    throw new Error("Failed to generate word data");
  }

  return JSON.parse(response.text) as WordChallenge;
};

/**
 * Generates a random sentence for dictation practice.
 */
export const generateSentence = async (difficulty: string = 'B1'): Promise<SentenceChallenge> => {
  const prompt = `Generate a single English sentence suitable for a student at the ${difficulty} CEFR proficiency level.
  The sentence should be challenging but appropriate for dictation practice.
  Include the sentence, its difficulty level, and an optional translation or context if applicable.`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          sentence: { type: Type.STRING },
          difficulty: { type: Type.STRING },
          translation: { type: Type.STRING, description: "Optional translation or context" }
        },
        required: ["sentence", "difficulty"],
      },
    },
  });

  if (!response.text) {
    throw new Error("Failed to generate sentence");
  }

  return JSON.parse(response.text) as SentenceChallenge;
};

/**
 * Generates a short story based on user configuration.
 */
export const generateStory = async (config: StoryConfig): Promise<StoryChallenge> => {
  const prompt = `Write a short story about "${config.topic}". 
  The difficulty level should be suitable for a student at the ${config.difficulty} CEFR proficiency level.
  The length should be approximately ${config.wordCount} words.
  The story should be suitable for a dictation test.`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          content: { type: Type.STRING, description: "The full story text" },
          topic: { type: Type.STRING },
          difficulty: { type: Type.STRING }
        },
        required: ["title", "content", "topic", "difficulty"],
      },
    },
  });

  if (!response.text) {
    throw new Error("Failed to generate story");
  }

  return JSON.parse(response.text) as StoryChallenge;
};

export const generateSpeech = async (text: string): Promise<string> => {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text: text }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Kore' }, // 'Kore' is a good, clear voice
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  
  if (!base64Audio) {
    throw new Error("Failed to generate audio");
  }

  return base64Audio;
};