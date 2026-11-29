import { useState, useRef } from 'react';
import {
  Sparkles,
  AlertTriangle,
  Info,
  Lock,
  Cpu,
  Check,
  FileUp,
  FileText,
  X,
} from 'lucide-react';
import { ModeCard, UNIFIED_LEARNING_MODES } from '../../components/ui/ModeCard.tsx';
import { ExperienceViewer } from '../../components/ui/ExperienceViewer.tsx';
import { CuriosityStage } from './CuriosityStage.tsx';
import type { CuriosityRecap } from '../../lib/curiosityService.ts';
import { generateLearningExperience } from '../../lib/ai.ts';
import { createPackFromGeneration, saveLearningPack } from '../../lib/storage.ts';
import type {
  LearningModeId,
  Audience,
  Difficulty,
  AppInferenceMode,
  GenerationResult,
  MaterialAttachment,
} from '../../types/index.ts';
import './CreateExperience.css';

const MAX_TOPIC_LENGTH = 3000;

const AUDIENCE_OPTIONS: { id: Audience; label: string }[] = [
  { id: 'student', label: 'Student' },
  { id: 'educator', label: 'Educator' },
  { id: 'professional', label: 'Professional' },
];

const DIFFICULTY_OPTIONS: { id: Difficulty; label: string }[] = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
];

const LANGUAGE_OPTIONS = [
  'English',
  'Spanish',
  'French',
  'German',
  'Portuguese',
  'Italian',
  'Japanese',
  'Chinese (Simplified)',
  'Hindi',
  'Arabic',
];

interface CreateExperienceProps {
  initialTopic?: string;
  initialMode?: LearningModeId | null;
  onSendToStudio?: (prompt: string) => void;
  focusMode?: boolean;
  onToggleFocusMode?: () => void;
}

export function CreateExperience({
  initialTopic = '',
  initialMode = null,
  onSendToStudio,
  focusMode = false,
  onToggleFocusMode,
}: CreateExperienceProps) {
  const [topic, setTopic] = useState(initialTopic);
  const [selectedMode, setMode] = useState<LearningModeId | null>(initialMode);
  const [audience, setAudience] = useState<Audience>('student');
  const [difficulty, setDifficulty] = useState<Difficulty>('beginner');
  const [language, setLanguage] = useState('English');
  const [inferenceMode, setInferenceMode] =
    useState<AppInferenceMode>('prefer_on_device');
  const [cloudConsent, setCloudConsent] = useState(false);

  // Generation status state
  const [isGenerating, setIsGenerating] = useState(false);
  const [progressDetail, setProgressDetail] = useState('');
  const [downloadProgress, setDownloadProgress] = useState<number | undefined>(
    undefined
  );
  const [error, setError] = useState<string | null>(null);

  // Result state
  const [result, setResult] = useState<GenerationResult | null>(null);
  const [pendingResult, setPendingResult] = useState<GenerationResult | null>(null);
  const [curiosityRecap, setCuriosityRecap] = useState<CuriosityRecap | null>(null);
  const [curiosityMinimized, setCuriosityMinimized] = useState(false);
  const curiosityMinimizedRef = useRef(false);
  const [attachment, setAttachment] = useState<MaterialAttachment | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const topicTrimmed = topic.trim();
  const hasMode = selectedMode !== null;
  const consentOk =
    inferenceMode === 'only_on_device' || cloudConsent === true;
  const canGenerate =
    (topicTrimmed.length > 0 || attachment !== null) &&
    hasMode &&
    consentOk &&
    !isGenerating;

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    if (file.size > 4 * 1024 * 1024) {
      setError('File size must be under 4 MB.');
      return;
    }

    if (
      file.type === 'text/plain' ||
      file.type === 'text/markdown' ||
      file.name.endsWith('.txt') ||
      file.name.endsWith('.md')
    ) {
      const text = await file.text();
      setTopic((prev) =>
        (prev ? `${prev}\n\n${text}` : text).slice(0, MAX_TOPIC_LENGTH)
      );
      return;
    }

    const validTypes = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
    ] as const;
    if (!validTypes.includes(file.type as (typeof validTypes)[number])) {
      setError(
        'Supported files: PDF, PNG/JPG/WebP images, or TXT/MD notes. (For PowerPoint/Word, export to PDF first.)'
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const base64 = reader.result.split(',')[1] ?? '';
        if (base64) {
          setAttachment({
            name: file.name,
            mimeType: file.type as MaterialAttachment['mimeType'],
            base64,
          });
        }
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleGenerate() {
    if (!canGenerate || !selectedMode) return;

    setError(null);
    setPendingResult(null);
    setCuriosityRecap(null);
    setCuriosityMinimized(false);
    curiosityMinimizedRef.current = false;
    setIsGenerating(true);
    setProgressDetail('Initializing Firebase AI Logic...');
    setDownloadProgress(undefined);

    try {
      const genResult = await generateLearningExperience(
        {
          topic: topicTrimmed,
          mode: selectedMode,
          audience,
          difficulty,
          language,
          inferenceMode,
          allowCloudFallback: cloudConsent,
          attachment: attachment ?? undefined,
        },
        (_stage, detail, progress) => {
          if (detail) setProgressDetail(detail);
          if (progress !== undefined) setDownloadProgress(progress);
        }
      );

      // Auto-save to local IndexedDB library
      const pack = createPackFromGeneration(genResult, {
        topic: topicTrimmed || attachment?.name || 'Uploaded Material',
        mode: selectedMode,
        audience,
        difficulty,
        language,
        inferenceMode,
        allowCloudFallback: cloudConsent,
      });
      await saveLearningPack(pack);

      if (curiosityMinimizedRef.current) {
        setResult(genResult);
      } else {
        setPendingResult(genResult);
      }
    } catch (err: unknown) {
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message);
          if (Array.isArray(parsed)) {
            setError(parsed.map((p: { message?: string; path?: string[] }) => p.message || `${p.path?.join('.')}`).join('; '));
          } else {
            setError(err.message);
          }
        } catch {
          setError(err.message);
        }
      } else {
        setError(String(err));
      }
    } finally {
      setIsGenerating(false);
    }
  }

  function handleReset() {
    setResult(null);
    setPendingResult(null);
    setCuriosityRecap(null);
    setCuriosityMinimized(false);
    curiosityMinimizedRef.current = false;
    setError(null);
    setIsGenerating(false);
  }

  // If a result is available (after Curiosity Mode handoff), show ExperienceViewer
  if (result) {
    return (
      <div className="create" aria-label="Generated Experience View">
        <ExperienceViewer
          experience={result.experience}
          actualSource={result.actualSource}
          latencyMs={result.latencyMs}
          onReset={handleReset}
          isSaved={true}
          onOpenStudioWithPrompt={onSendToStudio}
          focusMode={focusMode}
          onToggleFocusMode={onToggleFocusMode}
          curiosityRecap={curiosityRecap}
          inferenceMode={inferenceMode}
          allowCloudFallback={cloudConsent}
        />
      </div>
    );
  }

  const showCuriosityOverlay =
    (isGenerating || pendingResult !== null) && !curiosityMinimized;

  return (
    <div className="create" aria-label="Create experience">
      {showCuriosityOverlay && (
        <CuriosityStage
          topic={topicTrimmed || attachment?.name || 'your topic'}
          language={language}
          progressDetail={progressDetail}
          downloadProgress={downloadProgress}
          isLessonReady={pendingResult !== null}
          onMinimize={() => {
            curiosityMinimizedRef.current = true;
            setCuriosityMinimized(true);
          }}
          onExploreLesson={(recap) => {
            setCuriosityRecap(recap);
            setResult(pendingResult);
            setPendingResult(null);
          }}
        />
      )}
      <div className="create-header">
        <h1 className="create-title">Create a learning experience</h1>
        <p className="create-subtitle">
          Describe what you want to learn or teach, choose a learning mode, and let
          Firebase AI Logic transform it into a structured experience.
        </p>
      </div>

      <div className="create-steps">
        {/* Step 1 — Topic */}
        <div className="create-step">
          <div className="create-step-header">
            <div className="create-step-number" aria-hidden="true">1</div>
            <div>
              <div className="create-step-title">Topic or learning material</div>
              <div className="create-step-desc">
                Enter a topic, question, concept, or paste notes to transform.
              </div>
            </div>
          </div>
          <div className="create-topic-wrap">
            <textarea
              className="create-topic-textarea"
              placeholder="e.g. How does the human immune system defend against viruses? Include T-cells, B-cells, and antibodies."
              value={topic}
              onChange={(e) => setTopic(e.target.value.slice(0, MAX_TOPIC_LENGTH))}
              aria-label="Learning topic or material"
              aria-describedby="char-count"
              rows={5}
              disabled={isGenerating}
            />
            <div className="create-attachment-bar">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,application/pdf,image/*"
                onChange={handleFileUpload}
                style={{ display: 'none' }}
                aria-label="Upload PDF, image, or text notes"
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={isGenerating}
              >
                <FileUp size={14} />
                <span>Attach PDF / Photo / Notes</span>
              </button>

              {attachment ? (
                <span className="create-attachment-chip">
                  <FileText size={13} />
                  <span>{attachment.name}</span>
                  <button
                    type="button"
                    className="create-attachment-remove"
                    onClick={() => setAttachment(null)}
                    aria-label="Remove attachment"
                  >
                    <X size={13} />
                  </button>
                </span>
              ) : (
                <span className="create-attachment-hint">
                  PDF &amp; photos extract into 10-sec visual shortcuts (for slides/PPT, export as PDF)
                </span>
              )}
            </div>

            <div className="create-topic-meta">
              <span id="char-count" className="create-char-count">
                {topic.length} / {MAX_TOPIC_LENGTH}
              </span>
              <span className="badge badge-info">
                <Info size={12} />
                Treated as untrusted material with prompt injection protection
              </span>
            </div>
          </div>
        </div>

        {/* Step 2 — Learning mode */}
        <div className="create-step">
          <div className="create-step-header">
            <div className="create-step-number" aria-hidden="true">2</div>
            <div>
              <div className="create-step-title">Learning mode</div>
              <div className="create-step-desc">
                Choose one of six distinct learning formats.
              </div>
            </div>
          </div>
          <div
            className="create-modes-grid"
            role="group"
            aria-label="Learning mode selection — choose one"
          >
            {UNIFIED_LEARNING_MODES.map((mode) => (
              <ModeCard
                key={mode.id}
                mode={mode}
                selected={selectedMode === mode.id}
                onSelect={(id) => {
                  if (!isGenerating) setMode(id);
                }}
                compact
              />
            ))}
          </div>
        </div>

        {/* Step 3 — Configuration */}
        <div className="create-step">
          <div className="create-step-header">
            <div className="create-step-number" aria-hidden="true">3</div>
            <div>
              <div className="create-step-title">Personalise</div>
              <div className="create-step-desc">
                Tune the experience for your audience, level, and language.
              </div>
            </div>
          </div>
          <div className="create-config-grid">
            {/* Audience */}
            <div className="create-selector">
              <div className="create-selector-label" id="audience-label">
                Audience
              </div>
              <div
                className="create-selector-options"
                role="group"
                aria-labelledby="audience-label"
              >
                {AUDIENCE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    disabled={isGenerating}
                    className={`create-selector-btn${
                      audience === opt.id ? ' selected' : ''
                    }`}
                    onClick={() => setAudience(opt.id)}
                    aria-pressed={audience === opt.id}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Difficulty */}
            <div className="create-selector">
              <div className="create-selector-label" id="difficulty-label">
                Difficulty
              </div>
              <div
                className="create-selector-options"
                role="group"
                aria-labelledby="difficulty-label"
              >
                {DIFFICULTY_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    disabled={isGenerating}
                    className={`create-selector-btn${
                      difficulty === opt.id ? ' selected' : ''
                    }`}
                    onClick={() => setDifficulty(opt.id)}
                    aria-pressed={difficulty === opt.id}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Language */}
            <div className="create-selector">
              <label className="create-selector-label" htmlFor="language-select">
                Language
              </label>
              <select
                id="language-select"
                className="form-select"
                value={language}
                disabled={isGenerating}
                onChange={(e) => setLanguage(e.target.value)}
                aria-label="Output language"
              >
                {LANGUAGE_OPTIONS.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Step 4 — Privacy & Inference Mode */}
        <div className="create-step">
          <div className="create-step-header">
            <div className="create-step-number" aria-hidden="true">4</div>
            <div>
              <div className="create-step-title">Inference & Privacy mode</div>
              <div className="create-step-desc">
                Choose how your learning experience is generated.
              </div>
            </div>
          </div>

          <div className="create-inference-modes">
            {/* Private Local Mode */}
            <div
              className={`inference-mode-card ${
                inferenceMode === 'only_on_device' ? 'selected' : ''
              }`}
              onClick={() => {
                if (!isGenerating) setInferenceMode('only_on_device');
              }}
              role="button"
              tabIndex={0}
            >
              <div className="inference-mode-header">
                <div className="inference-mode-title">
                  <Lock size={16} color="#10b981" />
                  Private Local Mode
                </div>
                {inferenceMode === 'only_on_device' && (
                  <Check size={16} color="var(--accent)" />
                )}
              </div>
              <p className="inference-mode-desc">
                Runs entirely on your device via Chrome Gemini Nano. Your notes never
                leave your computer. Will not fall back to cloud.
              </p>
              <span className="badge badge-success">ONLY_ON_DEVICE</span>
            </div>

            {/* Smart Hybrid Mode */}
            <div
              className={`inference-mode-card ${
                inferenceMode === 'prefer_on_device' ? 'selected' : ''
              }`}
              onClick={() => {
                if (!isGenerating) setInferenceMode('prefer_on_device');
              }}
              role="button"
              tabIndex={0}
            >
              <div className="inference-mode-header">
                <div className="inference-mode-title">
                  <Cpu size={16} color="#6366f1" />
                  Smart Hybrid Mode
                </div>
                {inferenceMode === 'prefer_on_device' && (
                  <Check size={16} color="var(--accent)" />
                )}
              </div>
              <p className="inference-mode-desc">
                Prefers on-device inference for speed and privacy; automatically falls
                back to Google Cloud AI if on-device model is unavailable.
              </p>
              <span className="badge badge-accent">PREFER_ON_DEVICE</span>
            </div>
          </div>

          {/* Explicit User Consent for Smart Hybrid */}
          {inferenceMode === 'prefer_on_device' && (
            <label className="create-consent-box">
              <input
                type="checkbox"
                checked={cloudConsent}
                disabled={isGenerating}
                onChange={(e) => setCloudConsent(e.target.checked)}
              />
              <span className="create-consent-text">
                <strong>Cloud Fallback Consent:</strong> I understand and agree that if
                on-device Gemini Nano is unavailable on my computer, my topic and notes
                will be processed securely by Google Cloud AI.
              </span>
            </label>
          )}
        </div>

        {/* Error Alert Display */}
        {error && (
          <div className="create-error-alert" role="alert">
            <AlertTriangle size={20} className="create-error-icon" />
            <div className="create-error-content">
              <div className="create-error-title">Generation failed</div>
              <p className="create-error-msg">{error}</p>
              {inferenceMode === 'only_on_device' && (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setInferenceMode('prefer_on_device');
                    setCloudConsent(true);
                    setError(null);
                  }}
                >
                  Switch to Smart Hybrid Mode & Retry
                </button>
              )}
            </div>
          </div>
        )}

        {/* Minimized Background Progress Bar */}
        {isGenerating && curiosityMinimized && (
          <div className="create-progress-panel" role="status">
            <div className="create-progress-header" style={{ justifyContent: 'space-between', width: '100%' }}>
              <div>
                <div className="create-progress-title">
                  Generating your experience in the background...
                </div>
                <div className="create-progress-detail">{progressDetail}</div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  curiosityMinimizedRef.current = false;
                  setCuriosityMinimized(false);
                }}
              >
                Reopen Curiosity Break
              </button>
            </div>
          </div>
        )}

        {/* Bottom Generation Action Panel */}
        {!isGenerating && (
          <div className="create-generate" role="region" aria-label="Generate experience">
            <div className="create-generate-info">
              <div className="create-generate-title">
                {canGenerate
                  ? 'Ready to generate'
                  : 'Complete the steps above to generate'}
              </div>
              <p className="create-generate-status-text">
                {inferenceMode === 'only_on_device'
                  ? 'Inference will run strictly on-device using Chrome Gemini Nano.'
                  : cloudConsent
                  ? 'Inference will prefer on-device and fall back to Google Cloud AI if needed.'
                  : 'Check the cloud fallback consent box above to enable generation.'}
              </p>
            </div>

            <div className="create-generate-actions">
              <button
                className="btn btn-primary btn-lg"
                onClick={handleGenerate}
                disabled={!canGenerate}
                aria-label="Generate interactive learning experience"
              >
                <Sparkles size={18} />
                Generate experience
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
