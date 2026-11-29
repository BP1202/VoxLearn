import { createContext, useContext, useState, useEffect } from 'react';

export type FontScaleOption = '0.9' | '1' | '1.12' | '1.25';
export type SpeechRateOption = 0.85 | 1 | 1.2;

interface AccessibilityPrefs {
  fontScale: FontScaleOption;
  highContrast: boolean;
  speechRate: SpeechRateOption;
}

interface AccessibilityContextValue extends AccessibilityPrefs {
  setFontScale: (scale: FontScaleOption) => void;
  stepFontScale: (dir: 'down' | 'up') => void;
  toggleHighContrast: () => void;
  setSpeechRate: (rate: SpeechRateOption) => void;
}

const STORAGE_KEY = 'cs_accessibility_prefs_v1';
const SCALE_ORDER: FontScaleOption[] = ['0.9', '1', '1.12', '1.25'];

const DEFAULT_PREFS: AccessibilityPrefs = {
  fontScale: '1',
  highContrast: false,
  speechRate: 1.2,
};

function loadInitialPrefs(): AccessibilityPrefs {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<AccessibilityPrefs>;
    return {
      fontScale: SCALE_ORDER.includes(parsed.fontScale as FontScaleOption)
        ? (parsed.fontScale as FontScaleOption)
        : '1',
      highContrast: Boolean(parsed.highContrast),
      speechRate:
        parsed.speechRate === 0.85 ||
        parsed.speechRate === 1 ||
        parsed.speechRate === 1.2
          ? parsed.speechRate
          : 1,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

const AccessibilityContext = createContext<AccessibilityContextValue | null>(
  null
);

export function AccessibilityProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [prefs, setPrefs] = useState<AccessibilityPrefs>(loadInitialPrefs);

  useEffect(() => {
    const root = document.documentElement;
    root.style.fontSize = `${Number(prefs.fontScale) * 16}px`;
    if (prefs.highContrast) {
      root.setAttribute('data-high-contrast', 'true');
    } else {
      root.removeAttribute('data-high-contrast');
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors for preference persistence
    }
  }, [prefs]);

  function setFontScale(fontScale: FontScaleOption) {
    setPrefs((prev) => ({ ...prev, fontScale }));
  }

  function stepFontScale(dir: 'down' | 'up') {
    setPrefs((prev) => {
      const idx = SCALE_ORDER.indexOf(prev.fontScale);
      const nextIdx =
        dir === 'up'
          ? Math.min(SCALE_ORDER.length - 1, idx + 1)
          : Math.max(0, idx - 1);
      return { ...prev, fontScale: SCALE_ORDER[nextIdx] };
    });
  }

  function toggleHighContrast() {
    setPrefs((prev) => ({ ...prev, highContrast: !prev.highContrast }));
  }

  function setSpeechRate(speechRate: SpeechRateOption) {
    setPrefs((prev) => ({ ...prev, speechRate }));
  }

  return (
    <AccessibilityContext.Provider
      value={{
        ...prefs,
        setFontScale,
        stepFontScale,
        toggleHighContrast,
        setSpeechRate,
      }}
    >
      {children}
    </AccessibilityContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAccessibility(): AccessibilityContextValue {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) {
    throw new Error(
      'useAccessibility must be used within an AccessibilityProvider'
    );
  }
  return ctx;
}

