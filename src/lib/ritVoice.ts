import type {
  RitCompanionSettings,
  RitLanguagePreference,
  RitSpeechSpeed,
  RitVoiceGender,
} from '../types';

export type DetectedTextLanguage = 'en' | 'hi' | 'hinglish';

export interface SpeechSegment {
  text: string;
  lang: 'en-IN' | 'hi-IN';
  detected: DetectedTextLanguage;
}

export interface VoiceSelectionResult {
  voice: SpeechSynthesisVoice | null;
  pitch: number;
  rate: number;
  exactLanguageMatch: boolean;
  exactGenderMatch: boolean;
  fallbackNotice: string | null;
}

export interface SpeechCapabilitySummary {
  ttsSupported: boolean;
  sttSupported: boolean;
  totalVoices: number;
  hasHindiVoice: boolean;
  hasFemaleVoice: boolean;
  hasMaleVoice: boolean;
}

export const RIT_DEFAULT_SETTINGS: RitCompanionSettings = {
  voiceGender: 'female',
  voiceOnboardingCompleted: false,
  language: 'auto',
  autoSpeak: true,
  autoSendVoice: false,
  speechSpeed: 'normal',
};

const RIT_STORAGE_KEY = 'lifeos_rit_voice_settings';

const FEMALE_VOICE_PATTERNS = [
  /\bfemale\b/i,
  /\bwoman\b/i,
  /\bgirl\b/i,
  /\bswara\b/i,
  /\bneerja\b/i,
  /\bheera\b/i,
  /\bkalpana\b/i,
  /\bveena\b/i,
  /\blekha\b/i,
  /\baditi\b/i,
  /\braveena\b/i,
  /\bkajal\b/i,
  /\bshruti\b/i,
  /\bananya\b/i,
  /\baria\b/i,
  /\bjenny\b/i,
  /\bzira\b/i,
  /\bsamantha\b/i,
  /\bvictoria\b/i,
  /\bkaren\b/i,
  /\bmoira\b/i,
  /\btessa\b/i,
  /\bnatasha\b/i,
  /\blibby\b/i,
  /\bsonia\b/i,
  /\bserena\b/i,
  /\bava\b/i,
  /\bsusan\b/i,
  /\bhazel\b/i,
];

const MALE_VOICE_PATTERNS = [
  /\bmale\b/i,
  /\bman\b/i,
  /\bboy\b/i,
  /\bmadhur\b/i,
  /\bprabhat\b/i,
  /\bhemant\b/i,
  /\brishi\b/i,
  /\barjun\b/i,
  /\brohan\b/i,
  /\bdavid\b/i,
  /\bmark\b/i,
  /\bguy\b/i,
  /\bryan\b/i,
  /\bchris\b/i,
  /\bandrew\b/i,
  /\bbrian\b/i,
  /\beric\b/i,
  /\bdaniel\b/i,
  /\balex\b/i,
  /\bgeorge\b/i,
  /\bthomas\b/i,
  /\boliver\b/i,
  /\bliam\b/i,
  /\bravi\b/i,
];

const ROMAN_HINDI_WORDS = new Set([
  'aaj',
  'kal',
  'abhi',
  'tum',
  'tumhe',
  'tumhara',
  'tumhari',
  'tumhare',
  'aap',
  'main',
  'mera',
  'meri',
  'mere',
  'hum',
  'humara',
  'kya',
  'kyu',
  'kyun',
  'kaise',
  'kaun',
  'kaunse',
  'kahan',
  'kab',
  'karna',
  'karo',
  'karenge',
  'kar',
  'raha',
  'rahi',
  'rahe',
  'hain',
  'hai',
  'ho',
  'tha',
  'thi',
  'the',
  'chalo',
  'chaliye',
  'theek',
  'thik',
  'nahi',
  'nhi',
  'haan',
  'zaroor',
  'zarurat',
  'madad',
  'samjho',
  'batao',
  'bolo',
  'suno',
  'paas',
  'saath',
  'sab',
  'kuch',
  'thoda',
  'bahut',
  'zyada',
  'padhai',
  'kaam',
  'din',
  'raat',
  'subah',
  'shaam',
  'yaar',
  'dost',
  'chinta',
  'tension',
  'mat',
  'milkar',
  'ek',
  'pehle',
  'baad',
  'agar',
  'lekin',
  'aur',
  'bhi',
  'mein',
  'ko',
  'se',
  'ke',
  'ki',
  'ka',
  'par',
  'yahan',
]);

export function loadStoredRitSettings(): RitCompanionSettings {
  if (typeof window === 'undefined') return RIT_DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(RIT_STORAGE_KEY);
    if (!raw) return RIT_DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<RitCompanionSettings>;
    return {
      voiceGender: parsed.voiceGender === 'male' ? 'male' : 'female',
      voiceOnboardingCompleted: Boolean(parsed.voiceOnboardingCompleted),
      language:
        parsed.language === 'hi' || parsed.language === 'en' || parsed.language === 'hinglish'
          ? parsed.language
          : 'auto',
      autoSpeak: parsed.autoSpeak !== undefined ? Boolean(parsed.autoSpeak) : true,
      autoSendVoice: parsed.autoSendVoice !== undefined ? Boolean(parsed.autoSendVoice) : false,
      speechSpeed:
        parsed.speechSpeed === 'slow' || parsed.speechSpeed === 'fast'
          ? parsed.speechSpeed
          : 'normal',
    };
  } catch {
    return RIT_DEFAULT_SETTINGS;
  }
}

export function saveStoredRitSettings(next: RitCompanionSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(RIT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

interface SpeechRecognitionCtor {
  new (): SpeechRecognitionInstance;
}

export interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives?: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string; message?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export interface SpeechRecognitionEventLike {
  results: ArrayLike<{
    isFinal: boolean;
    [index: number]: { transcript: string };
  }>;
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function inferVoiceGender(voice: Pick<SpeechSynthesisVoice, 'name' | 'voiceURI'>): 'female' | 'male' | 'unknown' {
  const label = `${voice.name} ${voice.voiceURI}`;
  if (FEMALE_VOICE_PATTERNS.some((pattern) => pattern.test(label))) {
    return 'female';
  }
  if (MALE_VOICE_PATTERNS.some((pattern) => pattern.test(label))) {
    return 'male';
  }
  return 'unknown';
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSynthesisSupported()) return [];
  try {
    return window.speechSynthesis.getVoices() || [];
  } catch {
    return [];
  }
}

export function summarizeSpeechCapabilities(): SpeechCapabilitySummary {
  const ttsSupported = isSpeechSynthesisSupported();
  const sttSupported = isSpeechRecognitionSupported();
  const voices = ttsSupported ? getAvailableVoices() : [];

  return {
    ttsSupported,
    sttSupported,
    totalVoices: voices.length,
    hasHindiVoice: voices.some((v) => v.lang.toLowerCase().startsWith('hi')),
    hasFemaleVoice: voices.some((v) => inferVoiceGender(v) === 'female'),
    hasMaleVoice: voices.some((v) => inferVoiceGender(v) === 'male'),
  };
}

/**
 * Removes code blocks, markdown syntax, links, and emoji pictographs so
 * spoken replies sound natural rather than reading punctuation aloud.
 */
export function sanitizeTextForSpeech(input: string): string {
  if (!input) return '';
  let text = input
    // Strip fenced code blocks
    .replace(/```[\s\S]*?```/g, ' ')
    // Strip inline code ticks while keeping inner words
    .replace(/`([^`]*)`/g, '$1')
    // Replace markdown links [label](url) with label
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/gi, '$1')
    // Remove raw URLs
    .replace(/https?:\/\/\S+/gi, ' ')
    // Remove markdown headings, blockquotes, horizontal rules, list markers
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^[-*+]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    // Remove emphasis/strikethrough delimiters
    .replace(/[*_~]+/g, '');

  // Strip emojis and pictographic symbols while preserving Latin, Devanagari, digits, whitespace & basic punctuation
  try {
    text = text.replace(/\p{Extended_Pictographic}/gu, ' ');
  } catch {
    text = text.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, ' ');
  }

  return text
    .replace(/[•✨🎯📚🧠💪💬⚡🔥⚠️✅⭕🌙📋🔍💡]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectConversationLanguage(
  text: string,
  preference: RitLanguagePreference = 'auto'
): DetectedTextLanguage {
  if (preference === 'hi') {
    return /[\u0900-\u097F]/.test(text) ? 'hi' : 'hinglish';
  }
  if (preference === 'hinglish') {
    return 'hinglish';
  }
  if (preference === 'en') {
    return 'en';
  }

  const trimmed = text.trim();
  if (!trimmed) return 'en';

  const hasDevanagari = /[\u0900-\u097F]/.test(trimmed);
  const latinWords = (trimmed.toLowerCase().match(/[a-z']+/g) || []);
  const hindiHits = latinWords.filter((word) => ROMAN_HINDI_WORDS.has(word)).length;

  if (hasDevanagari && latinWords.length <= 2) {
    return 'hi';
  }
  if (hasDevanagari && latinWords.length > 2) {
    return 'hinglish';
  }
  if (hindiHits >= 2 || (latinWords.length > 0 && hindiHits / latinWords.length >= 0.22)) {
    return 'hinglish';
  }
  return 'en';
}

export function buildSpeechSegments(
  rawText: string,
  preference: RitLanguagePreference = 'auto'
): SpeechSegment[] {
  const cleaned = sanitizeTextForSpeech(rawText);
  if (!cleaned) return [];

  if (preference === 'hi') {
    return [{ text: cleaned, lang: 'hi-IN', detected: detectConversationLanguage(cleaned, 'hi') }];
  }
  if (preference === 'en') {
    return [{ text: cleaned, lang: 'en-IN', detected: 'en' }];
  }

  const rawClauses = cleaned
    .split(/(?<=[.!?।])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (rawClauses.length === 0) {
    return [{ text: cleaned, lang: 'en-IN', detected: detectConversationLanguage(cleaned, 'auto') }];
  }

  const segments: SpeechSegment[] = [];
  for (const clause of rawClauses) {
    const detected = detectConversationLanguage(clause, 'auto');
    const lang: 'hi-IN' | 'en-IN' =
      detected === 'hi' || (/[\u0900-\u097F]/.test(clause)) || detected === 'hinglish'
        ? 'hi-IN'
        : 'en-IN';

    const prev = segments[segments.length - 1];
    if (prev && prev.lang === lang) {
      prev.text = `${prev.text} ${clause}`;
    } else {
      segments.push({ text: clause, lang, detected });
    }
  }

  return segments;
}

function getSpeechRate(speed: RitSpeechSpeed): number {
  if (speed === 'slow') return 0.88;
  if (speed === 'fast') return 1.15;
  return 1.0;
}

/**
 * Selects the closest available browser voice matching requested language & gender.
 * Never assumes a specific voice exists; falls back smoothly if missing.
 */
export function selectBestSpeechVoice({
  voices,
  voiceGender,
  targetLang,
  speechSpeed = 'normal',
}: {
  voices: SpeechSynthesisVoice[];
  voiceGender: RitVoiceGender;
  targetLang: 'en-IN' | 'hi-IN';
  speechSpeed?: RitSpeechSpeed;
}): VoiceSelectionResult {
  const rate = getSpeechRate(speechSpeed);

  if (!voices || voices.length === 0) {
    return {
      voice: null,
      pitch: voiceGender === 'female' ? 1.05 : 0.94,
      rate,
      exactLanguageMatch: false,
      exactGenderMatch: false,
      fallbackNotice: 'Browser speech voices are unavailable on this device.',
    };
  }

  const targetPrefix = targetLang.toLowerCase().split('-')[0];
  const sameLangVoices = voices.filter((v) => v.lang.toLowerCase().startsWith(targetPrefix));
  const enInVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en-in'));
  const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));

  const candidatePool =
    sameLangVoices.length > 0
      ? sameLangVoices
      : targetPrefix === 'hi' && enInVoices.length > 0
      ? enInVoices
      : englishVoices.length > 0
      ? englishVoices
      : voices;

  const exactLanguageMatch = sameLangVoices.length > 0;
  const preferredGenderVoices = candidatePool.filter(
    (v) => inferVoiceGender(v) === voiceGender
  );
  const neutralVoices = candidatePool.filter((v) => inferVoiceGender(v) === 'unknown');

  const chosenVoice =
    preferredGenderVoices[0] ||
    candidatePool.find((v) => v.default && inferVoiceGender(v) !== (voiceGender === 'female' ? 'male' : 'female')) ||
    neutralVoices[0] ||
    candidatePool[0] ||
    null;

  const chosenGender = chosenVoice ? inferVoiceGender(chosenVoice) : 'unknown';
  const exactGenderMatch = chosenGender === voiceGender;

  let pitch = 1.0;
  if (!exactGenderMatch) {
    pitch = voiceGender === 'female' ? 1.08 : 0.9;
  } else {
    pitch = voiceGender === 'female' ? 1.02 : 0.97;
  }

  let fallbackNotice: string | null = null;
  if (targetPrefix === 'hi' && !exactLanguageMatch) {
    fallbackNotice = 'Hindi system voice unavailable — using closest English voice fallback.';
  } else if (!exactGenderMatch) {
    fallbackNotice = `Dedicated ${voiceGender === 'female' ? 'girl' : 'boy'} voice unavailable here — using closest system voice.`;
  }

  return {
    voice: chosenVoice,
    pitch,
    rate,
    exactLanguageMatch,
    exactGenderMatch,
    fallbackNotice,
  };
}

export function stopRitSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore speech cancel errors
  }
}

export function speakRitText({
  text,
  voiceGender,
  language,
  speechSpeed,
  onStart,
  onEnd,
  onError,
}: {
  text: string;
  voiceGender: RitVoiceGender;
  language: RitLanguagePreference;
  speechSpeed: RitSpeechSpeed;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (notice: string) => void;
}): { started: boolean; fallbackNotice: string | null } {
  if (!isSpeechSynthesisSupported()) {
    onError?.('Text-to-speech is not supported in this browser.');
    return {
      started: false,
      fallbackNotice: 'Text-to-speech is not supported in this browser.',
    };
  }

  const segments = buildSpeechSegments(text, language);
  if (segments.length === 0) {
    onEnd?.();
    return { started: false, fallbackNotice: null };
  }

  stopRitSpeaking();

  const voices = getAvailableVoices();
  let combinedNotice: string | null = null;
  let index = 0;
  let cancelled = false;

  const speakNext = () => {
    if (cancelled || index >= segments.length) {
      onEnd?.();
      return;
    }

    const segment = segments[index++];
    const selection = selectBestSpeechVoice({
      voices,
      voiceGender,
      targetLang: segment.lang,
      speechSpeed,
    });

    if (!combinedNotice && selection.fallbackNotice) {
      combinedNotice = selection.fallbackNotice;
    }

    const utterance = new SpeechSynthesisUtterance(segment.text);
    if (selection.voice) {
      utterance.voice = selection.voice;
      utterance.lang = selection.voice.lang;
    } else {
      utterance.lang = segment.lang;
    }
    utterance.rate = selection.rate;
    utterance.pitch = selection.pitch;

    if (index === 1) {
      onStart?.();
    }

    utterance.onend = () => {
      if (!cancelled) {
        speakNext();
      }
    };

    utterance.onerror = (evt) => {
      if (evt?.error === 'canceled' || evt?.error === 'interrupted') {
        cancelled = true;
        onEnd?.();
        return;
      }
      cancelled = true;
      onEnd?.();
      onError?.('Unable to play speech audio in this browser session.');
    };

    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      cancelled = true;
      onEnd?.();
      onError?.('Speech synthesis could not start.');
    }
  };

  speakNext();
  return { started: true, fallbackNotice: combinedNotice };
}

export function previewRitVoice({
  voiceGender,
  language,
  speechSpeed = 'normal',
  onStart,
  onEnd,
  onError,
}: {
  voiceGender: RitVoiceGender;
  language: RitLanguagePreference;
  speechSpeed?: RitSpeechSpeed;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (notice: string) => void;
}): { started: boolean; fallbackNotice: string | null } {
  const sampleText =
    voiceGender === 'female'
      ? language === 'en'
        ? "Hey, I'm Rit. Whenever things feel noisy, we'll sort out your day calmly step by step."
        : "Hey, I'm Rit. Main yahan hoon tumhari madad karne ke liye — let's plan today calmly."
      : language === 'en'
      ? "Hey, I'm Rit. Take it easy, we can organize your day and focus one step at a time."
      : "Hey, I'm Rit. Take a breath, hum saath milkar sab step by step plan kar lenge.";

  return speakRitText({
    text: sampleText,
    voiceGender,
    language,
    speechSpeed,
    onStart,
    onEnd,
    onError,
  });
}

export function canRecordMicrophoneAudio(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  );
}

export async function transcribeAudioWithGemini({
  blob,
  apiKey,
  language,
}: {
  blob: Blob;
  apiKey: string;
  language: RitLanguagePreference;
}): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64Audio = btoa(binary);
  const mimeType = blob.type || 'audio/webm';

  const langHint =
    language === 'hi'
      ? 'Hindi (Devanagari)'
      : language === 'hinglish'
      ? 'Hinglish (Romanized Hindi mixed with English)'
      : language === 'en'
      ? 'English'
      : 'English, Hindi, or Hinglish matching what was spoken';

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey.trim()
  )}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Transcribe this short voice message accurately in ${langHint}. Return ONLY the spoken words, nothing else.`,
            },
            {
              inlineData: {
                mimeType,
                data: base64Audio,
              },
            },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini audio transcription failed (HTTP ${res.status}).`);
  }

  const json = await res.json();
  const text = json?.candidates?.[0]?.content?.parts
    ?.map((p: { text?: string }) => p.text || '')
    .join('')
    .trim();

  if (!text) {
    throw new Error('Could not detect speech in recording.');
  }
  return text;
}

export function createSpeechRecognizer({
  language,
  onStart,
  onTranscript,
  onError,
  onEnd,
}: {
  language: RitLanguagePreference;
  onStart?: () => void;
  onTranscript: (transcript: string, isFinal: boolean) => void;
  onError?: (message: string, errorCode?: string) => void;
  onEnd?: () => void;
}): SpeechRecognitionInstance | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return null;

  const recognition = new Ctor();
  recognition.lang =
    language === 'hi' ? 'hi-IN' : language === 'hinglish' ? 'en-IN' : 'en-US';
  recognition.interimResults = true;
  recognition.continuous = false;

  recognition.onstart = () => {
    onStart?.();
  };

  recognition.onresult = (event) => {
    let transcript = '';
    let hasFinal = false;
    for (let i = 0; i < event.results.length; i += 1) {
      const item = event.results[i];
      if (item && item[0]?.transcript) {
        transcript += item[0].transcript;
        if (item.isFinal) hasFinal = true;
      }
    }
    onTranscript(transcript.trim(), hasFinal);
  };

  recognition.onerror = (event) => {
    const code = event?.error || 'unknown';
    if (code === 'aborted') {
      onEnd?.();
      return;
    }
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      onError?.(
        'Microphone permission denied. Allow mic access in browser site settings to dictate.',
        code
      );
    } else if (code === 'no-speech') {
      onError?.('No speech heard — tap the mic and speak whenever ready.', code);
    } else if (code === 'audio-capture') {
      onError?.('No active microphone detected on this device.', code);
    } else if (code === 'network') {
      onError?.(
        'Live browser speech service is unavailable in this window (works in Chrome/Edge or with a Gemini key in Settings). Typing works anytime!',
        code
      );
    } else if (code === 'language-not-supported') {
      onError?.('Selected voice recognition language is unavailable here — try English or Auto.', code);
    } else {
      onError?.(`Voice input unavailable (${code}). You can type to Rit anytime.`, code);
    }
  };

  recognition.onend = () => {
    onEnd?.();
  };

  return recognition;
}
