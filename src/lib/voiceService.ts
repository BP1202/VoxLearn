/**
 * CreateSpace AI — Voice Input & Offline Speech Output Service
 *
 * Uses native browser Web Speech APIs (SpeechRecognition + SpeechSynthesis)
 * so voice interaction works with zero external API keys and offline TTS.
 */

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal?: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous?: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function startVoiceRecognition(
  langCode: string,
  callbacks: {
    onTranscript: (text: string) => void;
    onError: (message: string) => void;
    onEnd: () => void;
  }
): () => void {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    callbacks.onError(
      'Voice recognition is not supported in this browser. Please type your command instead.'
    );
    callbacks.onEnd();
    return () => {};
  }

  const recognition = new Ctor();
  recognition.lang = langCode || 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const transcript = event.results[0]?.[0]?.transcript?.trim();
    if (transcript) {
      callbacks.onTranscript(transcript);
    } else {
      callbacks.onError('No speech detected. Please try again.');
    }
  };

  recognition.onerror = (event) => {
    if (event.error !== 'aborted') {
      callbacks.onError(`Voice input error: ${event.error}`);
    }
  };

  recognition.onend = () => {
    callbacks.onEnd();
  };

  recognition.start();

  return () => {
    try {
      recognition.abort();
    } catch {
      // Ignore abort errors on already-stopped recognition
    }
  };
}

/**
 * Starts continuous streaming SpeechRecognition for Speak & Master live reading.
 */
export function startContinuousReadingRecognition(
  langCode: string,
  callbacks: {
    onProgress: (payload: {
      transcript: string;
      confidence?: number;
    }) => void;
    onError: (message: string) => void;
    onEnd: () => void;
  }
): () => void {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    callbacks.onError(
      'Speech recognition is not supported in this browser. Try Chrome or Edge on desktop.'
    );
    callbacks.onEnd();
    return () => {};
  }

  const recognition = new Ctor();
  recognition.lang = langCode || 'en-US';
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let stoppedByUser = false;

  recognition.onresult = (event) => {
    const parts: string[] = [];
    let latestConfidence: number | undefined;

    for (let i = 0; i < event.results.length; i++) {
      const alt = event.results[i]?.[0];
      if (alt?.transcript) {
        parts.push(alt.transcript.trim());
        if (typeof alt.confidence === 'number' && alt.confidence > 0) {
          latestConfidence = alt.confidence;
        }
      }
    }

    const transcript = parts.join(' ').trim();
    if (transcript) {
      callbacks.onProgress({ transcript, confidence: latestConfidence });
    }
  };

  recognition.onerror = (event) => {
    if (stoppedByUser || event.error === 'aborted') return;
    const friendlyMap: Record<string, string> = {
      'not-allowed':
        'Microphone permission was denied. Please allow mic access in your browser settings.',
      'no-speech':
        'No speech detected. Speak clearly near your microphone or check your input device.',
      'audio-capture':
        'No microphone was found. Connect a microphone and try again.',
      network:
        'Browser speech recognition requires an active connection in this browser.',
    };
    callbacks.onError(
      friendlyMap[event.error] || `Speech recognition error: ${event.error}`
    );
  };

  recognition.onend = () => {
    callbacks.onEnd();
  };

  try {
    recognition.start();
  } catch (err) {
    callbacks.onError(
      err instanceof Error ? err.message : 'Could not start microphone.'
    );
    callbacks.onEnd();
    return () => {};
  }

  return () => {
    stoppedByUser = true;
    try {
      recognition.stop();
    } catch {
      // Ignore stop errors
    }
  };
}

const FEMALE_VOICE_HINTS = [
  'aria',
  'jenny',
  'zira',
  'ava',
  'emma',
  'michelle',
  'natasha',
  'clara',
  'samantha',
  'victoria',
  'karen',
  'moira',
  'tessa',
  'fiona',
  'susan',
  'hazel',
  'libby',
  'sonia',
  'kate',
  'serena',
  'veena',
  'lekha',
  'female',
  'woman',
  'google uk english female',
  'google हिन्दी',
  'swara',
  'heera',
  'kalpana',
  'neerja',
];

const MALE_VOICE_HINTS = [
  'male',
  'david',
  'mark',
  'george',
  'daniel',
  'guy',
  'ryan',
  'andrew',
  'brian',
  'christopher',
  'eric',
  'roger',
  'steffan',
  'ravi',
  'hemant',
  'prabhat',
  'madhur',
  'thomas',
  'oliver',
  'arthur',
  'james',
  'paul',
];

const VOICE_PREF_STORAGE_KEY = 'voxlearn_preferred_voice_v1';
const A11Y_PREF_STORAGE_KEY = 'cs_accessibility_prefs_v1';

export function getSavedSpeechRate(): number {
  if (typeof window === 'undefined') return 1.0;
  try {
    const raw = window.localStorage.getItem(A11Y_PREF_STORAGE_KEY);
    if (!raw) return 1.2;
    const parsed = JSON.parse(raw) as { speechRate?: unknown };
    if (
      parsed.speechRate === 0.85 ||
      parsed.speechRate === 1 ||
      parsed.speechRate === 1.2
    ) {
      return parsed.speechRate;
    }
  } catch {
    // Ignore storage errors
  }
  return 1.0;
}

export function getSavedVoiceName(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(VOICE_PREF_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setSavedVoiceName(voiceName: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (voiceName) {
      window.localStorage.setItem(VOICE_PREF_STORAGE_KEY, voiceName);
    } else {
      window.localStorage.removeItem(VOICE_PREF_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function formatShortVoiceName(name: string): string {
  return name
    .replace(/^Microsoft\s+/i, '')
    .replace(/^Google\s+UK\s+English\s+/i, 'UK ')
    .replace(/^Google\s+US\s+English$/i, 'US English')
    .replace(/^Google\s+/i, '')
    .replace(/\s*Online\s*\(Natural\)/i, '')
    .replace(/\s*-\s*English.*$/i, '')
    .replace(/\s*\(.*?\)\s*/g, ' ')
    .trim()
    .slice(0, 28);
}

/**
 * Returns up to `limit` (default 5) curated voices for Settings UI,
 * prioritizing female and English voices first.
 */
export function getCuratedVoices(limit = 5): SpeechSynthesisVoice[] {
  if (!isSpeechSynthesisSupported()) return [];
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return [];

  const enVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const pool = enVoices.length >= 3 ? enVoices : voices;

  const scored = pool.map((v) => {
    const lower = v.name.toLowerCase();
    let score = 0;
    if (FEMALE_VOICE_HINTS.some((h) => lower.includes(h))) score += 10;
    if (lower.includes('natural') || lower.includes('google')) score += 4;
    if (MALE_VOICE_HINTS.some((h) => lower.includes(h))) score -= 3;
    return { voice: v, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const seen = new Set<string>();
  const result: SpeechSynthesisVoice[] = [];
  for (const item of scored) {
    if (seen.has(item.voice.name)) continue;
    seen.add(item.voice.name);
    result.push(item.voice);
    if (result.length >= limit) break;
  }
  return result;
}

export function previewVoice(voiceName: string | null, rate = 1.0): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
    window.setTimeout(() => {
      const utt = new SpeechSynthesisUtterance(
        "Hello! This is how I'll sound across VoxLearn."
      );
      const voices = window.speechSynthesis.getVoices();
      const chosen = voiceName
        ? voices.find((v) => v.name === voiceName) ?? null
        : pickPreferredFemaleVoice('en-US');
      if (chosen) {
        utt.voice = chosen;
        utt.lang = chosen.lang;
      } else {
        utt.lang = 'en-US';
      }
      utt.pitch = 1.06;
      utt.rate = rate;
      window.speechSynthesis.speak(utt);
    }, 60);
  } catch {
    // Ignore playback errors
  }
}

export function pickPreferredFemaleVoice(langCode: string): SpeechSynthesisVoice | null {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  // Respect user's explicitly selected voice across the entire app
  const savedName = getSavedVoiceName();
  if (savedName) {
    const saved = voices.find((v) => v.name === savedName);
    if (saved) return saved;
  }

  const langPrefix = langCode.toLowerCase().split('-')[0];
  const matchingLang = voices.filter((v) =>
    v.lang.toLowerCase().startsWith(langPrefix)
  );
  const pool = matchingLang.length > 0 ? matchingLang : voices;

  const femaleMatch = pool.find((v) => {
    const lower = v.name.toLowerCase();
    return FEMALE_VOICE_HINTS.some((hint) => lower.includes(hint));
  });
  if (femaleMatch) return femaleMatch;

  // Avoid obvious male voice names if possible
  const nonMale = pool.find((v) => {
    const lower = v.name.toLowerCase();
    return !MALE_VOICE_HINTS.some((hint) => lower.includes(hint));
  });
  return nonMale || pool[0] || null;
}

export function speakCopilotReply(text: string, langCode = 'en-US'): void {
  if (!isSpeechSynthesisSupported() || !text.trim()) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langCode;
    const voice = pickPreferredFemaleVoice(langCode);
    if (voice) utterance.voice = voice;
    utterance.pitch = 1.06;
    utterance.rate = getSavedSpeechRate();
    window.speechSynthesis.speak(utterance);
  } catch {
    // Fail silently if browser blocks audio playback
  }
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cancel errors
  }
}

export function speakWithCallbacks(
  text: string,
  langCode = 'en-US',
  callbacks?: { onStart?: () => void; onEnd?: () => void }
): () => void {
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    callbacks?.onEnd?.();
    return () => {};
  }
  let finished = false;
  let timer: number | undefined;
  const finish = () => {
    if (finished) return;
    finished = true;
    callbacks?.onEnd?.();
  };
  try {
    const synth = window.speechSynthesis;
    const wasActive = synth.speaking || synth.pending;
    if (wasActive) synth.cancel();

    timer = window.setTimeout(() => {
      if (finished) return;
      try {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = langCode;
        const voice = pickPreferredFemaleVoice(langCode);
        if (voice) utterance.voice = voice;
        utterance.pitch = 1.06;
        utterance.rate = getSavedSpeechRate();
        utterance.onstart = () => callbacks?.onStart?.();
        utterance.onend = finish;
        utterance.onerror = finish;
        synth.speak(utterance);
      } catch {
        finish();
      }
    }, wasActive ? 70 : 0);
  } catch {
    finish();
  }
  return () => {
    finished = true;
    if (timer !== undefined) window.clearTimeout(timer);
    stopSpeaking();
  };
}

const LANGUAGE_TO_BCP47: Record<string, string> = {
  english: 'en-US',
  hindi: 'hi-IN',
  spanish: 'es-ES',
  french: 'fr-FR',
  german: 'de-DE',
  japanese: 'ja-JP',
  portuguese: 'pt-BR',
  chinese: 'zh-CN',
  arabic: 'ar-SA',
};

/**
 * Resolves a BCP-47 speech language code using script detection first
 * (so Hindi/Devanagari text always gets hi-IN even if the UI language is English),
 * falling back to the requested language name or BCP-47 code.
 */
export function resolveSpeechLang(text: string, preferredLanguage?: string): string {
  if (/[\u0900-\u097F]/.test(text)) return 'hi-IN';
  if (/[\u0600-\u06FF]/.test(text)) return 'ar-SA';
  if (/[\u3040-\u30FF]/.test(text)) return 'ja-JP';
  if (/[\u4E00-\u9FFF]/.test(text)) return 'zh-CN';

  if (preferredLanguage) {
    const trimmed = preferredLanguage.trim();
    const mapped = LANGUAGE_TO_BCP47[trimmed.toLowerCase()];
    if (mapped) return mapped;
    if (/^[a-z]{2}(-[A-Z]{2})?$/i.test(trimmed)) return trimmed;
  }
  return 'en-US';
}

export function speakTextWithLanguage(
  text: string,
  options: {
    language?: string;
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  } = {}
): () => void {
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    options.onError?.();
    return () => {};
  }

  const synth = window.speechSynthesis;
  const wasActive = synth.speaking || synth.pending;
  try {
    if (wasActive) {
      synth.cancel();
    }
  } catch {
    // Ignore cancel errors
  }

  let cancelled = false;
  const timer = window.setTimeout(() => {
    if (cancelled) return;
    try {
      const langCode = resolveSpeechLang(text, options.language);
      const matchedVoice = pickPreferredFemaleVoice(langCode);

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = matchedVoice ? matchedVoice.lang : langCode;
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }
      utterance.pitch = 1.06;
      utterance.rate = options.rate ?? getSavedSpeechRate();

      utterance.onstart = () => options.onStart?.();
      utterance.onend = () => options.onEnd?.();
      utterance.onerror = () => options.onError?.();

      synth.speak(utterance);
    } catch {
      options.onError?.();
    }
  }, wasActive ? 80 : 0);

  return () => {
    cancelled = true;
    window.clearTimeout(timer);
    stopCopilotSpeech();
  };
}

export function stopCopilotSpeech(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}

