import { useState, useEffect } from 'react';
import {
  ArrowRight,
  BookOpen,
  Brain,
  ChevronDown,
  ChevronUp,
  Dices,
  FileText,
  FlaskConical,
  Gamepad2,
  Loader2,
  Mic,
  Play,
  Puzzle,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import {
  classifyChallengeMode,
  generatePlayForgeGame,
  type ChallengeIntensity,
} from '../../lib/playforgeService';
import {
  getAllPlayForgeGames,
  savePlayForgeGame,
} from '../../lib/playforgeStorage';
import {
  getDueReviews,
  loadMasterySummary,
  recordMasteryOutcome,
  type MasterySummary,
} from '../../lib/masteryStorage';
import { getAllLearningPacks } from '../../lib/storage';
import { getAllKnowledgeSources } from '../../lib/knowledgeStorage';
import { PlayForgePlayer } from '../../components/playforge/PlayForgePlayer';
import { PlayForgeWarmup } from './PlayForgeWarmup';
import type {
  PlayForgeMode,
  SavedPlayForgeGame,
} from '../../types/playforgeSpec';
import type { KnowledgeSource } from '../../types/knowledgeSpec';
import type { AppInferenceMode, LearningPack } from '../../types';
import './PlayForgeStudio.css';

interface PlayForgeStudioProps {
  initialTopic?: string;
  initialSourceContent?: string;
  initialMode?: PlayForgeMode;
  initialSavedGame?: SavedPlayForgeGame | null;
  onGoToLearn?: (topic: string, weakConcepts: string[]) => void;
}

const CHALLENGE_CARDS: {
  id: PlayForgeMode;
  label: string;
  desc: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'recall_rush',
    label: 'Recall Rush',
    desc: 'Remember it — Speak or type what you know without looking.',
    icon: <Brain size={20} />,
  },
  {
    id: 'word_forge',
    label: 'Word Forge',
    desc: 'Build it — Fill key gaps and unscramble core sentences.',
    icon: <Puzzle size={20} />,
  },
  {
    id: 'reality_lab',
    label: 'Reality Lab',
    desc: 'Apply it — Solve real situations and explain your reasoning.',
    icon: <FlaskConical size={20} />,
  },
  {
    id: 'teach_defeat',
    label: 'Teach & Defeat',
    desc: 'Master it — Teach in your own words and handle follow-ups.',
    icon: <Mic size={20} />,
  },
];

const INTENSITY_OPTIONS: {
  id: ChallengeIntensity;
  label: string;
  duration: string;
}[] = [
  { id: 'quick', label: 'Quick Win', duration: '60 sec' },
  { id: 'full', label: 'Full Mission', duration: '3 min' },
  { id: 'mastery', label: 'Mastery Run', duration: '5 min' },
];

export function PlayForgeStudio({
  initialTopic = '',
  initialSourceContent = '',
  initialMode = 'recall_rush',
  initialSavedGame = null,
  onGoToLearn,
}: PlayForgeStudioProps) {
  const [topic, setTopic] = useState(initialTopic);
  const [sourceContent, setSourceContent] = useState(initialSourceContent);
  const [attachedLabel, setAttachedLabel] = useState<string | null>(
    initialSourceContent ? 'Attached Lesson Material' : null
  );
  const [drawerMode, setDrawerMode] = useState<'none' | 'packs' | 'docs'>('none');

  const [gameMode, setGameMode] = useState<PlayForgeMode>(initialMode);
  const [intensity, setIntensity] = useState<ChallengeIntensity>('quick');
  const [language, setLanguage] = useState('English');
  const [inferenceMode, setInferenceMode] =
    useState<AppInferenceMode>('prefer_on_device');
  const [cloudConsent, setCloudConsent] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [packs, setPacks] = useState<LearningPack[]>([]);
  const [docs, setDocs] = useState<KnowledgeSource[]>([]);
  const [unfinishedGame, setUnfinishedGame] = useState<SavedPlayForgeGame | null>(null);
  const [mastery, setMastery] = useState<MasterySummary>(() => loadMasterySummary());
  const [activeGame, setActiveGame] = useState<SavedPlayForgeGame | null>(
    initialSavedGame
  );
  const [pendingGame, setPendingGame] = useState<SavedPlayForgeGame | null>(null);
  const [warmupContext, setWarmupContext] = useState<{
    topic: string;
    sourceContent?: string;
  } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Spin & Surprise Me state
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinReason, setSpinReason] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getAllLearningPacks(),
      getAllKnowledgeSources(),
      getAllPlayForgeGames(),
    ]).then(([loadedPacks, loadedDocs, loadedGames]) => {
      if (!cancelled) {
        setPacks(loadedPacks);
        setDocs(loadedDocs);
        setUnfinishedGame(loadedGames.find((g) => !g.completed) ?? null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function handleAttachPack(pack: LearningPack) {
    if (!topic.trim()) setTopic(pack.title);
    setLanguage(pack.language || 'English');
    setSourceContent(JSON.stringify(pack.content).slice(0, 5500));
    setAttachedLabel(`Saved lesson · ${pack.title}`);
    setDrawerMode('none');
  }

  function handleAttachDoc(src: KnowledgeSource) {
    if (!topic.trim()) setTopic(src.name.replace(/\.[^.]+$/, ''));
    const text = src.pages.map((p) => `[Page ${p.pageNumber}] ${p.text}`).join('\n');
    setSourceContent(text.slice(0, 5500));
    setAttachedLabel(`Uploaded document · ${src.name}`);
    setDrawerMode('none');
  }

  async function launchGeneration() {
    const finalTopic = topic.trim();
    if (!finalTopic) return;
    const finalSource = sourceContent || undefined;
    setError(null);
    setPendingGame(null);
    setWarmupContext({ topic: finalTopic, sourceContent: finalSource });
    setIsGenerating(true);
    try {
      const res = await generatePlayForgeGame({
        topic: finalTopic,
        sourceContent: finalSource,
        gameMode,
        language,
        inferenceMode,
        allowCloudFallback: cloudConsent,
        intensity,
      });

      const saved: SavedPlayForgeGame = {
        id: res.spec.id,
        spec: res.spec,
        actualSource: res.actualSource,
        bestScore: 0,
        completed: false,
        updatedAt: Date.now(),
      };
      await savePlayForgeGame(saved);
      setPendingGame(saved);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to start challenge.');
    } finally {
      setIsGenerating(false);
    }
  }

  function handleSpinRoulette() {
    if (isSpinning || isGenerating) return;
    setIsSpinning(true);
    setSpinReason(null);

    const modes: PlayForgeMode[] = [
      'recall_rush',
      'word_forge',
      'reality_lab',
      'teach_defeat',
    ];
    let tick = 0;
    const interval = window.setInterval(() => {
      setGameMode(modes[tick % modes.length]);
      tick += 1;
    }, 110);

    window.setTimeout(() => {
      window.clearInterval(interval);
      const result = topic.trim()
        ? classifyChallengeMode(topic, sourceContent)
        : {
            mode: modes[Math.floor(Math.random() * modes.length)],
            reason: 'Selected a fresh challenge format—enter a topic above and launch when ready.',
          };
      setGameMode(result.mode);
      setSpinReason(result.reason);
      setIsSpinning(false);
    }, 950);
  }

  async function handleGameComplete(score: number, hintsUsed = 0) {
    if (!activeGame) return;
    const updated: SavedPlayForgeGame = {
      ...activeGame,
      bestScore: Math.max(activeGame.bestScore, score),
      completed: true,
      updatedAt: Date.now(),
    };
    setActiveGame(updated);
    const updatedMastery = recordMasteryOutcome({
      topic: activeGame.spec.topic,
      scorePct: score,
      kind: 'practice',
      mode: activeGame.spec.mode,
      hintsUsed,
    });
    setMastery(updatedMastery);
    setUnfinishedGame(null);
    await savePlayForgeGame(updated).catch(() => {});
  }

  if (activeGame) {
    return (
      <div className="pf-studio" aria-label="PlayForge Game Player">
        <PlayForgePlayer
          spec={activeGame.spec}
          onComplete={handleGameComplete}
          onBack={() => setActiveGame(null)}
          onGoToLearn={onGoToLearn}
        />
      </div>
    );
  }

  if (warmupContext && (isGenerating || pendingGame !== null || error !== null)) {
    return (
      <div className="pf-studio" aria-label="PlayForge Warm-up">
        <PlayForgeWarmup
          topic={warmupContext.topic}
          sourceContent={warmupContext.sourceContent}
          language={language}
          isGameReady={pendingGame !== null}
          generationError={error}
          onStartMission={() => {
            if (!pendingGame) return;
            setActiveGame(pendingGame);
            setPendingGame(null);
            setWarmupContext(null);
          }}
          onCancel={() => {
            setWarmupContext(null);
            setPendingGame(null);
            setError(null);
          }}
        />
      </div>
    );
  }

  const topWeak = mastery.weakConcepts[0];
  const dueReviews = getDueReviews(mastery);
  const topFocus = topWeak || dueReviews[0];
  const selectedCard = CHALLENGE_CARDS.find((c) => c.id === gameMode) ?? CHALLENGE_CARDS[0];
  const consentMissing = inferenceMode === 'prefer_on_device' && !cloudConsent;

  return (
    <div className="pf-studio" aria-label="VoxLearn Practice Arena">
      {/* Header */}
      <header className="pf-arena-header">
        <span className="pf-eyebrow">
          <Gamepad2 size={13} /> VOXLEARN · PRACTICE
        </span>
        <h1 className="pf-arena-title">Make knowledge yours.</h1>
        <p className="pf-arena-sub">
          Choose what you want to strengthen today. Learn with AI. Practice by yourself. Master it for life.
        </p>
      </header>

      {/* 1. Continue Your Learning + Mastery Strip */}
      {(topFocus || unfinishedGame || mastery.completedScenarios > 0) && (
        <section className="pf-relevant-strip" aria-label="Continue your learning">
          {topFocus && (
            <div className="pf-relevant-item">
              <span>
                {topWeak ? 'Needs practice: ' : 'Due for review: '}
                <strong>{topFocus}</strong>
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setTopic(topFocus);
                  setGameMode('recall_rush');
                  setSpinReason(`Focused retrieval for "${topFocus}" based on your mastery history.`);
                }}
              >
                Practice now →
              </button>
            </div>
          )}
          {unfinishedGame && (
            <div className="pf-relevant-item">
              <span>
                Unfinished mission: <strong>{unfinishedGame.spec.title}</strong>
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setActiveGame(unfinishedGame)}
              >
                <Play size={13} /> Resume Mission
              </button>
            </div>
          )}
          <div className="pf-relevant-item">
            <span>
              Past attempts: <strong>{mastery.completedScenarios}</strong> · Concepts mastered:{' '}
              <strong>{mastery.masteredConcepts.length}</strong> · Upcoming reviews:{' '}
              <strong>{dueReviews.length}</strong>
            </span>
          </div>
        </section>
      )}

      {/* 2. LEARNING MATERIAL SELECTOR */}
      <section className="pf-section-card" aria-label="Your learning material">
        <div className="pf-section-label">YOUR LEARNING MATERIAL</div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            type="text"
            className="pf-input"
            style={{ flex: 1 }}
            placeholder="Enter a topic, paste your notes, or describe something you want to master..."
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            aria-label="What shall we master today"
          />
          {(topic.length > 0 || attachedLabel) && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setTopic('');
                setSourceContent('');
                setAttachedLabel(null);
                setDrawerMode('none');
              }}
              aria-label="Clear topic and attached material"
              title="Clear"
            >
              <X size={14} /> Clear
            </button>
          )}
        </div>

        <div className="pf-attach-row">
          <button
            type="button"
            className={`pf-attach-pill ${drawerMode === 'packs' ? 'active' : ''}`}
            onClick={() => setDrawerMode(drawerMode === 'packs' ? 'none' : 'packs')}
          >
            <BookOpen size={13} /> Saved Lessons ({packs.length})
          </button>
          <button
            type="button"
            className={`pf-attach-pill ${drawerMode === 'docs' ? 'active' : ''}`}
            onClick={() => setDrawerMode(drawerMode === 'docs' ? 'none' : 'docs')}
          >
            <FileText size={13} /> Upload / Docs ({docs.length})
          </button>

          {attachedLabel && (
            <span className="pf-attached-chip">
              <span>Attached: {attachedLabel}</span>
              <button
                type="button"
                onClick={() => {
                  setSourceContent('');
                  setAttachedLabel(null);
                }}
                aria-label="Remove attached source"
              >
                <X size={12} />
              </button>
            </span>
          )}
        </div>

        {drawerMode !== 'none' && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              {drawerMode === 'packs' ? 'Select a saved lesson' : 'Select an uploaded document'}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setDrawerMode('none')}
            >
              <X size={13} /> Cancel
            </button>
          </div>
        )}

        {drawerMode === 'packs' && (
          <div className="pf-picker-list">
            {packs.length === 0 ? (
              <p className="pf-empty-note">No saved lessons yet. Create one in Learn first.</p>
            ) : (
              packs.slice(0, 6).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="pf-picker-item"
                  onClick={() => handleAttachPack(p)}
                >
                  <strong>{p.title}</strong>
                  <span>
                    {p.mode} · {p.language}
                  </span>
                </button>
              ))
            )}
          </div>
        )}

        {drawerMode === 'docs' && (
          <div className="pf-picker-list">
            {docs.length === 0 ? (
              <p className="pf-empty-note">
                No uploaded documents yet. Upload a PDF, note, or photo in Knowledge first.
              </p>
            ) : (
              docs.slice(0, 6).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className="pf-picker-item"
                  onClick={() => handleAttachDoc(d)}
                >
                  <strong>{d.name}</strong>
                  <span>{d.pageCount} pages</span>
                </button>
              ))
            )}
          </div>
        )}
      </section>

      {/* 3. CHOOSE YOUR CHALLENGE (4 Clean Selectable Cards + Secondary Surprise Me) */}
      <section className="pf-section-plain" aria-label="Choose your challenge">
        <div className="pf-section-head">
          <div>
            <div className="pf-section-label">CHOOSE YOUR CHALLENGE</div>
            <span className="pf-section-hint">4 ways to prove it</span>
          </div>
          <button
            type="button"
            className={`btn btn-secondary btn-sm pf-spin-btn ${isSpinning ? 'spinning' : ''}`}
            onClick={handleSpinRoulette}
            disabled={isSpinning || isGenerating}
          >
            <Dices size={15} />
            <span>{isSpinning ? 'Spinning…' : 'Surprise Me'}</span>
          </button>
        </div>

        {spinReason && (
          <div className="pf-spin-reason" role="status">
            <Sparkles size={14} />
            <span>
              <strong>{selectedCard.label}:</strong> {spinReason}
            </span>
          </div>
        )}

        <div className="pf-modes-grid">
          {CHALLENGE_CARDS.map((m) => {
            const isSelected = gameMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                className={`pf-mode-card ${isSelected ? 'selected' : ''}`}
                onClick={() => {
                  setGameMode(m.id);
                  setSpinReason(null);
                }}
                aria-pressed={isSelected}
              >
                <div className="pf-mode-icon">{m.icon}</div>
                <strong className="pf-mode-title">{m.label}</strong>
                <span className="pf-mode-desc">{m.desc}</span>
                <span className={`pf-mode-cta ${isSelected ? 'active' : ''}`}>
                  {isSelected ? 'Selected' : 'Explore challenge →'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5 & 6. CHALLENGE LENGTH + ONE PROMINENT LAUNCH BUTTON */}
      <section className="pf-launch-bar" aria-label="Launch Challenge">
        <div className="pf-length-group">
          <span className="pf-section-label">CHALLENGE LENGTH</span>
          <div className="pf-intensity-group" role="group" aria-label="Challenge length">
            {INTENSITY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`pf-intensity-pill ${intensity === opt.id ? 'active' : ''}`}
                onClick={() => setIntensity(opt.id)}
              >
                <strong>{opt.label}</strong>
                <span>{opt.duration}</span>
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-lg pf-launch-cta"
          disabled={isGenerating || !topic.trim() || consentMissing}
          onClick={launchGeneration}
        >
          {isGenerating ? (
            <>
              <Loader2 size={18} className="cs-spin" />
              <span>Preparing Mission…</span>
            </>
          ) : (
            <>
              <Zap size={18} />
              <span>Start My Challenge</span>
              <ArrowRight size={17} />
            </>
          )}
        </button>
      </section>

      {/* 7. COLLAPSED ADVANCED SETTINGS */}
      <div className="pf-advanced-wrap">
        <button
          type="button"
          className="pf-advanced-toggle"
          onClick={() => setShowAdvanced((v) => !v)}
          aria-expanded={showAdvanced || consentMissing}
        >
          <span>Language and AI preferences · Advanced settings</span>
          {showAdvanced || consentMissing ? (
            <ChevronUp size={15} />
          ) : (
            <ChevronDown size={15} />
          )}
        </button>

        {(showAdvanced || consentMissing) && (
          <div className="pf-advanced-panel">
            <select
              className="pf-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              aria-label="Game language"
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Spanish">Spanish</option>
              <option value="French">French</option>
            </select>

            <select
              className="pf-select"
              value={inferenceMode}
              onChange={(e) => setInferenceMode(e.target.value as AppInferenceMode)}
              aria-label="Inference mode"
            >
              <option value="prefer_on_device">Smart Hybrid (Nano → Cloud)</option>
              <option value="only_on_device">Private Local Only (Nano)</option>
            </select>

            {inferenceMode === 'prefer_on_device' && (
              <label className="pf-consent-check">
                <input
                  type="checkbox"
                  checked={cloudConsent}
                  onChange={(e) => setCloudConsent(e.target.checked)}
                />
                <span>Allow Cloud AI fallback</span>
              </label>
            )}
          </div>
        )}
      </div>

      {error && <div className="pf-error">{error}</div>}
    </div>
  );
}
