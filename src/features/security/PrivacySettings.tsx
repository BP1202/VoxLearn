import { useState, useEffect } from 'react';
import {
  Lock,
  Cpu,
  Cloud,
  CheckCircle2,
  Info,
  ShieldCheck,
  Eye,
  Database,
  HardDrive,
  Check,
  X,
  Sparkles,
  Contrast,
  Volume2,
  Trash2,
} from 'lucide-react';
import {
  useAccessibility,
  type FontScaleOption,
  type SpeechRateOption,
} from '../../context/AccessibilityContext';
import {
  formatShortVoiceName,
  getCuratedVoices,
  getSavedVoiceName,
  previewVoice,
  setSavedVoiceName,
} from '../../lib/voiceService';
import './PrivacySettings.css';

export function PrivacySettings() {
  const {
    fontScale,
    setFontScale,
    highContrast,
    toggleHighContrast,
    speechRate,
    setSpeechRate,
  } = useAccessibility();

  const [isClearing, setIsClearing] = useState(false);
  const [clearedMessage, setClearedMessage] = useState<string | null>(null);
  const [selectedVoice, setSelectedVoice] = useState<string | null>(() =>
    getSavedVoiceName()
  );
  const [curatedVoices, setCuratedVoices] = useState<SpeechSynthesisVoice[]>(() =>
    getCuratedVoices(5)
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const refreshVoices = () => setCuratedVoices(getCuratedVoices(5));
    window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', refreshVoices);
    };
  }, []);

  function handleSelectVoice(voiceName: string | null) {
    setSavedVoiceName(voiceName);
    setSelectedVoice(voiceName);
    previewVoice(voiceName, speechRate);
  }

  async function handleClearAllData() {
    if (
      !window.confirm(
        'Are you sure you want to permanently delete all saved Learning Packs, PlayForge Games, Knowledge Desk PDFs, Legacy Apps, and reflection notes from this browser?'
      )
    ) {
      return;
    }

    setIsClearing(true);
    setClearedMessage(null);
    const dbNames = [
      'storycraft_ai_db',
      'createspace_ai_db',
      'createspace_knowledge_db',
      'createspace_playforge_db',
    ];

    try {
      await Promise.all(
        dbNames.map(
          (name) =>
            new Promise<void>((resolve) => {
              const req = window.indexedDB.deleteDatabase(name);
              req.onsuccess = () => resolve();
              req.onerror = () => resolve();
              req.onblocked = () => resolve();
            })
        )
      );
      window.localStorage.clear();
      setClearedMessage(
        'All local IndexedDB databases and saved notes have been cleared. Reloading...'
      );
      window.setTimeout(() => {
        window.location.reload();
      }, 700);
    } finally {
      setIsClearing(false);
    }
  }

  return (
    <div className="privacy" aria-label="Settings, Accessibility and Privacy">
      <div className="privacy-header">
        <h1 className="privacy-title">Settings, Accessibility &amp; Privacy</h1>
        <p className="privacy-subtitle">
          Customize text size, high-contrast readability, spoken playback speed,
          and how Firebase AI Logic processes your content.
        </p>
      </div>

      {/* Local Data Reset */}
      <section className="privacy-section" aria-labelledby="clear-data-heading">
        <h2 className="privacy-section-title" id="clear-data-heading">
          <Trash2 size={18} />
          Local Data Management
        </h2>
        <div className="privacy-mode-card">
          <div className="privacy-mode-name">Clear All Stored Website Data</div>
          <p className="privacy-mode-desc">
            Permanently deletes all locally saved Learning Packs, Knowledge Desk
            PDFs/notes, PlayForge Games, Legacy Apps, and reflection answers from
            this browser.
          </p>
          <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-sm"
              style={{
                background: 'var(--danger)',
                color: '#ffffff',
                borderColor: 'var(--danger)',
              }}
              disabled={isClearing}
              onClick={handleClearAllData}
            >
              <Trash2 size={14} />
              <span>{isClearing ? 'Clearing...' : 'Clear All Local Data'}</span>
            </button>
            {clearedMessage && (
              <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--success)' }}>
                {clearedMessage}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Accessibility & Voice Preferences */}
      <section className="privacy-section" aria-labelledby="a11y-heading">
        <h2 className="privacy-section-title" id="a11y-heading">
          <Contrast size={18} />
          Accessibility &amp; Voice Preferences
        </h2>

        <div className="privacy-a11y-grid">
          <div className="privacy-mode-card">
            <div className="privacy-mode-name">Text Size &amp; Contrast</div>
            <p className="privacy-mode-desc">
              Adjust base font scale and enable High-Contrast Mode for crisp
              readability across all glass surfaces.
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
              {(['0.9', '1', '1.12', '1.25'] as FontScaleOption[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`btn btn-sm ${
                    fontScale === s ? 'btn-primary' : 'btn-secondary'
                  }`}
                  onClick={() => setFontScale(s)}
                >
                  {Math.round(Number(s) * 100)}%
                </button>
              ))}
              <button
                type="button"
                className={`btn btn-sm ${
                  highContrast ? 'btn-primary' : 'btn-secondary'
                }`}
                onClick={toggleHighContrast}
              >
                <Contrast size={14} />
                {highContrast ? 'High Contrast: ON' : 'High Contrast: OFF'}
              </button>
            </div>
          </div>

          <div className="privacy-mode-card">
            <div className="privacy-mode-name">
              <Volume2 size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Spoken Playback Speed
            </div>
            <p className="privacy-mode-desc">
              Controls offline Web Speech narration speed in Knowledge Desk,
              Contextual Word Explain, and App Copilot.
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
              {([0.85, 1, 1.2] as SpeechRateOption[]).map((rate) => (
                <button
                  key={rate}
                  type="button"
                  className={`btn btn-sm ${
                    speechRate === rate ? 'btn-primary' : 'btn-secondary'
                  }`}
                  onClick={() => setSpeechRate(rate)}
                >
                  {rate}x
                </button>
              ))}
            </div>
          </div>

          <div className="privacy-mode-card">
            <div className="privacy-mode-name">
              <Volume2 size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              VoxLearn Voice
            </div>
            <p className="privacy-mode-desc">
              Choose the voice used across Voicy, lesson narration, and Knowledge Desk.
              Click any option to preview.
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
              <button
                type="button"
                className={`btn btn-sm ${
                  selectedVoice === null ? 'btn-primary' : 'btn-secondary'
                }`}
                onClick={() => handleSelectVoice(null)}
              >
                Auto (Female)
              </button>
              {curatedVoices.map((v) => (
                <button
                  key={v.name}
                  type="button"
                  className={`btn btn-sm ${
                    selectedVoice === v.name ? 'btn-primary' : 'btn-secondary'
                  }`}
                  onClick={() => handleSelectVoice(v.name)}
                  title={v.name}
                >
                  {formatShortVoiceName(v.name)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Active AI Logic Status Banner */}
      <div
        className="privacy-status-banner"
        role="status"
        aria-label="Firebase AI Logic Active"
        style={{
          background: 'var(--success-soft)',
          borderColor: 'rgba(5, 150, 105, 0.3)',
        }}
      >
        <div className="privacy-status-icon" aria-hidden="true">
          <CheckCircle2 size={20} color="#059669" />
        </div>
        <div className="privacy-status-text">
          <div
            className="privacy-status-title"
            style={{ color: '#065f46' }}
          >
            Firebase AI Logic Active & Ready
          </div>
          <div
            className="privacy-status-desc"
            style={{ color: '#047857' }}
          >
            Firebase AI Logic is connected with real runtime inference. You can choose
            between <strong>Private Local Mode</strong> (100% on-device via Chrome Gemini
            Nano) or <strong>Smart Hybrid Mode</strong> (prefer on-device with explicit
            consent for cloud fallback).
          </div>
        </div>
      </div>

      {/* Inference modes */}
      <section className="privacy-section" aria-labelledby="modes-heading">
        <h2 className="privacy-section-title" id="modes-heading">
          <Lock size={18} />
          Inference modes
        </h2>

        <div className="privacy-modes-grid">
          {/* Private Local Mode */}
          <div className="privacy-mode-card local-mode">
            <div className="privacy-mode-not-ready">
              <span className="badge badge-success">
                <Sparkles size={11} /> Ready
              </span>
            </div>

            <div className="privacy-mode-icon" aria-hidden="true">
              <Lock size={22} color="#10b981" />
            </div>

            <div className="privacy-mode-name">Private Local Mode</div>
            <div className="privacy-mode-sdk-ref">ONLY_ON_DEVICE</div>

            <p className="privacy-mode-desc">
              All AI inference runs entirely on your device. Your content never
              leaves your machine. If the local model is unavailable, generation
              will not fall back to cloud — it will pause and explain why.
            </p>

            <div
              className="privacy-mode-points"
              aria-label="Private Local Mode details"
            >
              <div className="privacy-mode-point">
                <span className="privacy-mode-point-icon" aria-hidden="true">
                  <Check size={14} color="#10b981" />
                </span>
                Content stays on your device at all times
              </div>
              <div className="privacy-mode-point">
                <span className="privacy-mode-point-icon" aria-hidden="true">
                  <Check size={14} color="#10b981" />
                </span>
                No cloud fallback — generation pauses if local model is unavailable
              </div>
              <div className="privacy-mode-point">
                <span className="privacy-mode-point-icon" aria-hidden="true">
                  <Check size={14} color="#10b981" />
                </span>
                Works offline once the model has been downloaded
              </div>
              <div className="privacy-mode-point">
                <span className="privacy-mode-point-icon" aria-hidden="true">
                  <X size={14} color="#ef4444" />
                </span>
                Local model capabilities depend on Chrome Gemini Nano support
              </div>
            </div>
          </div>

          {/* Smart Hybrid Mode */}
          <div className="privacy-mode-card hybrid-mode">
            <div className="privacy-mode-not-ready">
              <span className="badge badge-accent">
                <Sparkles size={11} /> Ready
              </span>
            </div>

            <div className="privacy-mode-icon" aria-hidden="true">
              <Cpu size={22} color="#6366f1" />
            </div>

            <div className="privacy-mode-name">Smart Hybrid Mode</div>
            <div className="privacy-mode-sdk-ref">PREFER_ON_DEVICE</div>

            <p className="privacy-mode-desc">
              Prefers on-device inference for privacy. If the local model is not
              available, it falls back to cloud inference — which sends your
              content to Google Cloud AI. You are always informed and asked for
              explicit consent before this occurs.
            </p>

            <div
              className="privacy-mode-points"
              aria-label="Smart Hybrid Mode details"
            >
              <div className="privacy-mode-point">
                <span className="privacy-mode-point-icon" aria-hidden="true">
                  <Check size={14} color="#10b981" />
                </span>
                Prefers local inference for best privacy
              </div>
              <div className="privacy-mode-point">
                <span className="privacy-mode-point-icon" aria-hidden="true">
                  <Check size={14} color="#10b981" />
                </span>
                Full cloud model capabilities (Gemini 2.5 Flash) when falling back
              </div>
              <div className="privacy-mode-point">
                <span className="privacy-mode-point-icon" aria-hidden="true">
                  <Check size={14} color="#10b981" />
                </span>
                Actual inference source is always clearly displayed (ON_DEVICE or IN_CLOUD)
              </div>
              <div className="privacy-mode-point">
                <span className="privacy-mode-point-icon" aria-hidden="true">
                  <X size={14} color="#ef4444" />
                </span>
                Content may be processed in the cloud when local model is unavailable
              </div>
            </div>

            {/* Prominent cloud transmission disclosure */}
            <div className="privacy-cloud-warning" role="note">
              <span aria-hidden="true">
                <Info size={14} color="#d97706" />
              </span>
              <p className="privacy-cloud-warning-text">
                <strong>Explicit Disclosure:</strong> In Smart Hybrid Mode, if your
                device does not support local inference or the model is not ready,
                your topic and notes will be processed by Google Cloud AI. You must
                check the consent box before generation will run.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Platform limitations */}
      <section className="privacy-section" aria-labelledby="limitations-heading">
        <h2 className="privacy-section-title" id="limitations-heading">
          <Cloud size={18} />
          Local inference — platform requirements
        </h2>
        <div className="privacy-limitations">
          <div className="privacy-limitations-title">
            On-device inference depends on all of the following:
          </div>
          <ul
            className="privacy-limitations-list"
            aria-label="Platform requirements for local inference"
          >
            <li className="privacy-limitation-item">
              <span className="privacy-limitation-icon" aria-hidden="true">
                <Info size={15} color="var(--info)" />
              </span>
              <span>
                <strong>Supported browser:</strong> Chrome Desktop (v128+) with the
                built-in Gemini Nano / Prompt API enabled in{' '}
                <code>chrome://flags</code>.
              </span>
            </li>
            <li className="privacy-limitation-item">
              <span className="privacy-limitation-icon" aria-hidden="true">
                <Info size={15} color="var(--info)" />
              </span>
              <span>
                <strong>Hardware requirements:</strong> At least 4GB of VRAM/RAM and
                sufficient available storage (~2-3 GB for model weights).
              </span>
            </li>
            <li className="privacy-limitation-item">
              <span className="privacy-limitation-icon" aria-hidden="true">
                <Info size={15} color="var(--info)" />
              </span>
              <span>
                <strong>Model download:</strong> The local AI model must be
                downloaded by Chrome before first use. VoxLearn uses the official{' '}
                <code>initializeDeviceModel()</code> API to track download progress.
              </span>
            </li>
            <li className="privacy-limitation-item">
              <span className="privacy-limitation-icon" aria-hidden="true">
                <Info size={15} color="var(--info)" />
              </span>
              <span>
                <strong>Capability differences:</strong> On-device Gemini Nano is
                optimized for summarization, writing, and structured output. If your
                hardware does not support it, Smart Hybrid Mode allows you to use
                Google Cloud AI seamlessly.
              </span>
            </li>
          </ul>
        </div>
      </section>

      {/* Data principles */}
      <section className="privacy-section" aria-labelledby="principles-heading">
        <h2 className="privacy-section-title" id="principles-heading">
          <ShieldCheck size={18} />
          Data principles
        </h2>
        <div className="privacy-principles-grid">
          {[
            {
              icon: <Database size={18} />,
              title: 'Local storage by default',
              text: 'Learning packs are stored locally on your device via IndexedDB. No accounts or databases track your notes.',
            },
            {
              icon: <Eye size={18} />,
              title: 'Transparent inference source',
              text: 'VoxLearn inspects result.response.inferenceSource to show whether inference ran ON_DEVICE or IN_CLOUD. No misleading claims.',
            },
            {
              icon: <HardDrive size={18} />,
              title: 'Zero prompt logging',
              text: 'We never log, track, or sell your private learning materials or generated experiences.',
            },
            {
              icon: <Lock size={18} />,
              title: 'Explicit consent before cloud',
              text: 'Whenever content could be processed in the cloud, you are shown clear disclosure and must provide explicit consent.',
            },
          ].map((principle) => (
            <div key={principle.title} className="privacy-principle">
              <div className="privacy-principle-icon" aria-hidden="true">
                {principle.icon}
              </div>
              <div>
                <div className="privacy-principle-title">{principle.title}</div>
                <p className="privacy-principle-text">{principle.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
