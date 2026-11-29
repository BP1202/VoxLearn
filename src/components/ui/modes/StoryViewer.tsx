import { useState, useEffect, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Sparkles,
  ArrowRight,
  Lightbulb,
  Globe,
  Volume2,
} from 'lucide-react';
import type {
  StoryData,
  StoryChapter,
  StoryCharacter,
} from '../../../types/schemas';
import { useAccessibility } from '../../../context/AccessibilityContext';
import { speakTextWithLanguage } from '../../../lib/voiceService';
import { SpeechNarrator } from '../SpeechNarrator';
import './StoryViewer.css';

interface StoryViewerProps {
  story: StoryData;
  topic?: string;
  language?: string;
  onOpenStudioWithPrompt?: (prompt: string) => void;
}

// ─── Keyword detection helpers ──────────────────────────────────────────────

type SceneTheme = 'space' | 'tech' | 'nature' | 'library' | 'ocean' | 'city' | 'fantasy' | 'default';

function detectTheme(text: string): SceneTheme {
  const t = text.toLowerCase();
  if (/space|star|galaxy|cosmos|planet|astronaut|universe|orbit/.test(t)) return 'space';
  if (/tech|circuit|code|computer|data|digital|software|program|algorithm|robot|ai|cyber/.test(t)) return 'tech';
  if (/nature|forest|tree|plant|biology|ecosystem|animal|wildlife|jungle|garden|leaf/.test(t)) return 'nature';
  if (/library|book|knowledge|school|education|history|ancient|scroll|read/.test(t)) return 'library';
  if (/ocean|sea|water|marine|fish|coral|underwater|wave|beach/.test(t)) return 'ocean';
  if (/city|urban|street|building|skyscraper|town|metropolis/.test(t)) return 'city';
  if (/magic|fantasy|dragon|wizard|enchanted|mystical|fairy|spell|kingdom/.test(t)) return 'fantasy';
  return 'default';
}

// ─── SVG Scene Illustrations ─────────────────────────────────────────────────

function SettingSceneSVG({ theme }: { theme: SceneTheme }) {
  switch (theme) {
    case 'space':
      return (
        <svg viewBox="0 0 800 160" xmlns="http://www.w3.org/2000/svg" className="scene-svg" aria-hidden="true">
          {/* Stars */}
          {[...Array(40)].map((_, i) => (
            <circle
              key={i}
              cx={20 + (i * 773) % 780}
              cy={10 + (i * 137) % 140}
              r={i % 5 === 0 ? 2.5 : 1.2}
              fill="white"
              opacity={0.4 + (i % 3) * 0.2}
            />
          ))}
          {/* Planet */}
          <circle cx="680" cy="100" r="52" fill="rgba(99,102,241,0.35)" />
          <circle cx="680" cy="100" r="52" fill="none" stroke="rgba(139,92,246,0.5)" strokeWidth="2" />
          <ellipse cx="680" cy="100" rx="80" ry="14" fill="none" stroke="rgba(192,132,252,0.45)" strokeWidth="3" />
          {/* Rocket silhouette */}
          <g transform="translate(100,70)" fill="rgba(255,255,255,0.3)">
            <ellipse cx="0" cy="0" rx="8" ry="20" />
            <polygon points="-8,-20 8,-20 0,-36" />
            <rect x="-14" y="8" width="6" height="12" rx="2" />
            <rect x="8" y="8" width="6" height="12" rx="2" />
          </g>
        </svg>
      );
    case 'tech':
      return (
        <svg viewBox="0 0 800 160" xmlns="http://www.w3.org/2000/svg" className="scene-svg" aria-hidden="true">
          {/* Circuit lines */}
          {[0, 1, 2, 3, 4].map((r) => (
            <g key={r} stroke="rgba(99,102,241,0.35)" strokeWidth="1.5" fill="none">
              <line x1={r * 160} y1="0" x2={r * 160} y2="160" />
              <line x1={r * 160} y1={r * 32} x2={r * 160 + 60} y2={r * 32} />
              <circle cx={r * 160 + 60} cy={r * 32} r="4" fill="rgba(139,92,246,0.5)" stroke="none" />
            </g>
          ))}
          {[0, 1, 2].map((r) => (
            <line key={r} x1="0" y1={40 + r * 50} x2="800" y2={40 + r * 50} stroke="rgba(99,102,241,0.2)" strokeWidth="1" strokeDasharray="8 6" />
          ))}
          {/* Monitor silhouette */}
          <rect x="600" y="40" width="130" height="80" rx="8" fill="rgba(99,102,241,0.3)" />
          <rect x="610" y="50" width="110" height="62" rx="4" fill="rgba(139,92,246,0.2)" />
          <rect x="650" y="122" width="30" height="8" rx="2" fill="rgba(99,102,241,0.3)" />
        </svg>
      );
    case 'nature':
      return (
        <svg viewBox="0 0 800 160" xmlns="http://www.w3.org/2000/svg" className="scene-svg" aria-hidden="true">
          {/* Sun */}
          <circle cx="680" cy="55" r="38" fill="rgba(251,191,36,0.3)" />
          <circle cx="680" cy="55" r="26" fill="rgba(251,191,36,0.4)" />
          {/* Hills */}
          <ellipse cx="200" cy="180" rx="260" ry="90" fill="rgba(34,197,94,0.25)" />
          <ellipse cx="560" cy="190" rx="300" ry="80" fill="rgba(34,197,94,0.18)" />
          {/* Trees */}
          {[80, 160, 320, 420].map((x, i) => (
            <g key={i} transform={`translate(${x}, 70)`} fill="rgba(34,197,94,0.4)">
              <polygon points="0,-50 18,0 -18,0" />
              <polygon points="0,-38 22,8 -22,8" />
              <rect x="-5" y="8" width="10" height="18" fill="rgba(120,80,40,0.3)" />
            </g>
          ))}
        </svg>
      );
    case 'library':
      return (
        <svg viewBox="0 0 800 160" xmlns="http://www.w3.org/2000/svg" className="scene-svg" aria-hidden="true">
          {/* Bookshelves */}
          {[0, 1, 2, 3, 4].map((s) => (
            <g key={s} transform={`translate(${s * 160}, 20)`}>
              <rect x="0" y="0" width="140" height="130" rx="4" fill="rgba(120,80,40,0.15)" />
              {[0, 1, 2, 3].map((row) =>
                [0, 1, 2, 3, 4, 5].map((col) => (
                  <rect
                    key={`${row}-${col}`}
                    x={8 + col * 21}
                    y={8 + row * 30}
                    width={18}
                    height={25}
                    rx="2"
                    fill={`hsla(${(s * 60 + col * 30 + row * 15) % 360},60%,60%,0.35)`}
                  />
                ))
              )}
            </g>
          ))}
        </svg>
      );
    case 'ocean':
      return (
        <svg viewBox="0 0 800 160" xmlns="http://www.w3.org/2000/svg" className="scene-svg" aria-hidden="true">
          {/* Waves */}
          {[0, 1, 2].map((w) => (
            <path
              key={w}
              d={`M0,${80 + w * 25} Q100,${65 + w * 25} 200,${80 + w * 25} Q300,${95 + w * 25} 400,${80 + w * 25} Q500,${65 + w * 25} 600,${80 + w * 25} Q700,${95 + w * 25} 800,${80 + w * 25}`}
              stroke={`rgba(56,189,248,${0.3 - w * 0.08})`}
              strokeWidth="3"
              fill="none"
            />
          ))}
          {/* Fish silhouette */}
          <g transform="translate(300,100)" fill="rgba(56,189,248,0.4)">
            <ellipse cx="0" cy="0" rx="30" ry="12" />
            <polygon points="30,-8 50,0 30,8" />
          </g>
        </svg>
      );
    case 'city':
      return (
        <svg viewBox="0 0 800 160" xmlns="http://www.w3.org/2000/svg" className="scene-svg" aria-hidden="true">
          {/* Buildings */}
          {[
            { x: 20, w: 60, h: 120 }, { x: 90, w: 80, h: 90 }, { x: 180, w: 50, h: 140 },
            { x: 240, w: 90, h: 70 }, { x: 340, w: 60, h: 110 }, { x: 410, w: 70, h: 80 },
            { x: 490, w: 100, h: 130 }, { x: 600, w: 55, h: 100 }, { x: 665, w: 80, h: 90 },
            { x: 755, w: 50, h: 120 },
          ].map((b, i) => (
            <g key={i}>
              <rect x={b.x} y={160 - b.h} width={b.w} height={b.h} fill={`rgba(99,102,241,${0.15 + (i % 3) * 0.08})`} />
              {/* Windows */}
              {[...Array(Math.floor(b.h / 25))].map((_, r) =>
                [0, 1].map((c) => (
                  <rect
                    key={`w-${r}-${c}`}
                    x={b.x + 8 + c * 25}
                    y={160 - b.h + 10 + r * 24}
                    width={14}
                    height={10}
                    rx="1"
                    fill={`rgba(251,191,36,${Math.random() > 0.4 ? 0.5 : 0.1})`}
                  />
                ))
              )}
            </g>
          ))}
        </svg>
      );
    case 'fantasy':
      return (
        <svg viewBox="0 0 800 160" xmlns="http://www.w3.org/2000/svg" className="scene-svg" aria-hidden="true">
          {/* Stars */}
          {[...Array(25)].map((_, i) => (
            <circle key={i} cx={(i * 311) % 800} cy={(i * 97) % 100} r={1.5} fill="rgba(251,191,36,0.6)" />
          ))}
          {/* Castle silhouette */}
          <g transform="translate(300,20)" fill="rgba(139,92,246,0.3)">
            <rect x="40" y="60" width="120" height="90" />
            <rect x="20" y="50" width="40" height="50" />
            <rect x="140" y="50" width="40" height="50" />
            <rect x="78" y="30" width="44" height="40" />
            {/* Battlements */}
            {[20, 30, 40, 50].map((bx) => <rect key={bx} x={bx} y="40" width="8" height="12" />)}
            {[140, 150, 160, 170].map((bx) => <rect key={bx} x={bx} y="40" width="8" height="12" />)}
            {[78, 90, 102, 114].map((bx) => <rect key={bx} x={bx} y="20" width="8" height="12" />)}
          </g>
          {/* Dragon silhouette */}
          <g transform="translate(600,50) scale(0.7)" fill="rgba(192,132,252,0.35)">
            <ellipse cx="0" cy="0" rx="40" ry="20" />
            <polygon points="40,-10 80,0 40,10" />
            <polygon points="-20,-20 10,-50 20,-20" />
            <polygon points="10,-15 40,-45 25,-10" />
          </g>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 800 160" xmlns="http://www.w3.org/2000/svg" className="scene-svg" aria-hidden="true">
          {[...Array(20)].map((_, i) => (
            <circle key={i} cx={(i * 400) % 800} cy={(i * 73) % 140} r="2" fill="rgba(255,255,255,0.3)" />
          ))}
          <circle cx="680" cy="70" r="45" fill="rgba(99,102,241,0.2)" />
          <ellipse cx="680" cy="70" rx="70" ry="12" fill="none" stroke="rgba(139,92,246,0.3)" strokeWidth="2" />
        </svg>
      );
  }
}

function ChapterSceneSVG({ theme }: { theme: SceneTheme }) {
  switch (theme) {
    case 'space':
      return (
        <svg viewBox="0 0 600 90" xmlns="http://www.w3.org/2000/svg" className="chapter-scene-svg" aria-hidden="true">
          {[...Array(20)].map((_, i) => (
            <circle key={i} cx={(i * 311) % 600} cy={(i * 73) % 90} r={1.5} fill="rgba(255,255,255,0.5)" />
          ))}
          <circle cx="520" cy="45" r="30" fill="rgba(99,102,241,0.3)" />
          <ellipse cx="520" cy="45" rx="50" ry="9" fill="none" stroke="rgba(192,132,252,0.4)" strokeWidth="2" />
        </svg>
      );
    case 'tech':
      return (
        <svg viewBox="0 0 600 90" xmlns="http://www.w3.org/2000/svg" className="chapter-scene-svg" aria-hidden="true">
          {[0, 1, 2].map((r) => (
            <line key={r} x1="0" y1={20 + r * 30} x2="600" y2={20 + r * 30} stroke="rgba(99,102,241,0.25)" strokeWidth="1" strokeDasharray="8 5" />
          ))}
          {[0, 1, 2, 3].map((c) => (
            <circle key={c} cx={80 + c * 140} cy={45} r="5" fill="rgba(139,92,246,0.5)" />
          ))}
        </svg>
      );
    case 'nature':
      return (
        <svg viewBox="0 0 600 90" xmlns="http://www.w3.org/2000/svg" className="chapter-scene-svg" aria-hidden="true">
          <circle cx="540" cy="30" r="22" fill="rgba(251,191,36,0.3)" />
          <ellipse cx="300" cy="110" rx="400" ry="60" fill="rgba(34,197,94,0.2)" />
          {[80, 200, 350, 450].map((x, i) => (
            <polygon key={i} points={`${x},-5 ${x + 14},30 ${x - 14},30`} fill="rgba(34,197,94,0.35)" />
          ))}
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 600 90" xmlns="http://www.w3.org/2000/svg" className="chapter-scene-svg" aria-hidden="true">
          {[...Array(12)].map((_, i) => (
            <circle key={i} cx={(i * 400) % 600} cy={(i * 53) % 90} r="1.8" fill="rgba(99,102,241,0.3)" />
          ))}
        </svg>
      );
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

// ─── Concept Orb ─────────────────────────────────────────────────────────────

function ConceptOrb({
  concept,
  index,
  selected,
  onSelect,
}: {
  concept: string;
  index: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const hue = (index * 67 + 240) % 360;
  return (
    <button
      type="button"
      className={`concept-orb ${selected ? 'active' : ''}`}
      style={{ '--orb-hue': hue } as React.CSSProperties}
      onClick={onSelect}
      title={concept}
      aria-pressed={selected}
    >
      <Sparkles size={12} className="orb-icon" />
      <span className="orb-label">{concept}</span>
    </button>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────

export function StoryViewer({
  story,
  language = 'English',
}: StoryViewerProps) {
  const { speechRate } = useAccessibility();
  const [activeChapterIndex, setActiveChapterIndex] = useState(0);
  const [activeConcept, setActiveConcept] = useState<string | null>(null);
  const [speakingBridge, setSpeakingBridge] = useState(false);
  const cancelBridgeSpeechRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cancelBridgeSpeechRef.current?.();
    };
  }, []);

  function selectChapter(idx: number) {
    setActiveConcept(null);
    cancelBridgeSpeechRef.current?.();
    cancelBridgeSpeechRef.current = null;
    setSpeakingBridge(false);
    setActiveChapterIndex(idx);
  }

  const chapters = story.chapters;
  const currentChapter = chapters[activeChapterIndex] || chapters[0];
  const nextChapter = chapters[activeChapterIndex + 1];
  const totalChapters = chapters.length;

  const totalWords = chapters.reduce(
    (acc: number, ch: StoryChapter) => acc + ch.content.split(/\s+/).length,
    0
  );
  const readingTimeMin = Math.max(1, Math.ceil(totalWords / 200));

  const settingTheme = detectTheme(story.setting || '');
  const chapterTheme = detectTheme(
    (currentChapter?.title || '') + ' ' + (story.setting || '')
  );

  function handlePrev() {
    if (activeChapterIndex > 0) selectChapter(activeChapterIndex - 1);
  }

  function handleNext() {
    if (activeChapterIndex < totalChapters - 1) selectChapter(activeChapterIndex + 1);
  }

  // Split first paragraph for drop-cap
  const paragraphs = currentChapter
    ? currentChapter.content.split('\n\n').filter(Boolean)
    : [];

  const activeSpotlight =
    activeConcept &&
    currentChapter?.conceptSpotlights?.find(
      (s) => s.name.toLowerCase() === activeConcept.toLowerCase()
    );

  function handleSpeakBridge() {
    if (!currentChapter?.realWorldBridge) return;
    if (speakingBridge) {
      cancelBridgeSpeechRef.current?.();
      cancelBridgeSpeechRef.current = null;
      setSpeakingBridge(false);
      return;
    }
    const { analogy, whyItMatters, quickTip } = currentChapter.realWorldBridge;
    const text = `${analogy}. ${whyItMatters}${quickTip ? `. ${quickTip}` : ''}`;
    setSpeakingBridge(true);
    cancelBridgeSpeechRef.current = speakTextWithLanguage(text, {
      language,
      rate: speechRate,
      onStart: () => setSpeakingBridge(true),
      onEnd: () => setSpeakingBridge(false),
      onError: () => setSpeakingBridge(false),
    });
  }

  return (
    <div className="story-experience" aria-label="Interactive Story Experience">

      {/* ══════ 1. IMMERSIVE SETTING STAGE ══════ */}
      {story.setting && (
        <div className={`story-setting-stage theme-${settingTheme}`}>
          <div className="setting-particles" aria-hidden="true">
            {[...Array(18)].map((_, i) => (
              <span
                key={i}
                className="particle"
                style={{
                  left: `${(i * 557) % 100}%`,
                  top: `${(i * 317) % 100}%`,
                  animationDelay: `${(i * 0.4) % 3}s`,
                  animationDuration: `${3 + (i % 4)}s`,
                }}
              />
            ))}
          </div>
          <SettingSceneSVG theme={settingTheme} />
          <div className="setting-stage-overlay" />
          <div className="setting-stage-content">
            <span className="setting-eyebrow">Story Setting &amp; World</span>
            <p className="setting-cinematic-text">{story.setting}</p>
          </div>
          <div className="reading-time-pill">
            <Clock size={13} />
            <span>~{readingTimeMin} min read</span>
          </div>
        </div>
      )}

      {/* ══════ 2. STORYBOOK — SPINE NAV + PARCHMENT PANE ══════ */}
      <div className="storybook-layout">
        {/* Spine Navigation */}
        <nav className="storybook-spine" aria-label="Chapter navigation">
          <div className="spine-label">Chapters</div>
          {chapters.map((ch: StoryChapter, idx: number) => {
            const isActive = idx === activeChapterIndex;
            return (
              <button
                key={idx}
                className={`spine-bookmark ${isActive ? 'active' : ''}`}
                onClick={() => selectChapter(idx)}
                aria-selected={isActive}
                title={ch.title}
              >
                <span className="bookmark-num">{ch.chapterNumber}</span>
                {isActive && (
                  <span className="bookmark-title">{ch.title}</span>
                )}
              </button>
            );
          })}
          {/* Progress bar along spine */}
          <div className="spine-progress-track">
            <div
              className="spine-progress-fill"
              style={{ height: `${((activeChapterIndex + 1) / totalChapters) * 100}%` }}
            />
          </div>
        </nav>

        {/* Parchment Reading Pane */}
        <div className="parchment-pane">
          {/* Chapter Illustration Header */}
          <div className={`chapter-illustration-header theme-${chapterTheme}`}>
            <ChapterSceneSVG theme={chapterTheme} />
            <div className="chapter-illustration-overlay" />
            <div className="chapter-header-content">
              <span className="chapter-eyebrow">Chapter {currentChapter.chapterNumber}</span>
              <h2 className="active-chapter-title">{currentChapter.title}</h2>
              <div className="chapter-header-row">
                <SpeechNarrator text={currentChapter.content} label="Read Aloud" />
                <span className="chapter-counter-pill">
                  {activeChapterIndex + 1} / {totalChapters}
                </span>
              </div>
              {story.characters && story.characters.length > 0 && (
                <div className="chapter-guides-strip" aria-label="Story guides">
                  {story.characters.map((char: StoryCharacter, i: number) => (
                    <div
                      key={i}
                      className="chapter-guide-chip"
                      tabIndex={0}
                      aria-label={`${char.name}, ${char.role}`}
                    >
                      <span className="chapter-guide-dot">{getInitials(char.name)}</span>
                      <span>{char.name}</span>
                      <div className="chapter-guide-popover" role="tooltip">
                        <span className="chapter-guide-role">{char.role}</span>
                        {char.description && (
                          <p className="chapter-guide-desc">{char.description}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Concept Orbs */}
          {currentChapter.conceptsExplained && currentChapter.conceptsExplained.length > 0 && (
            <div className="concept-orbs-section">
              <div className="concept-orbs-row">
                <span className="orbs-label"><Sparkles size={12} /> Concepts</span>
                <div className="orbs-container">
                  {currentChapter.conceptsExplained.map((concept: string, ci: number) => (
                    <ConceptOrb
                      key={ci}
                      concept={concept}
                      index={ci}
                      selected={activeConcept === concept}
                      onSelect={() =>
                        setActiveConcept((prev) => (prev === concept ? null : concept))
                      }
                    />
                  ))}
                </div>
              </div>
              {activeConcept && (
                <div className="concept-spotlight-box">
                  <div className="spotlight-title">
                    <Sparkles size={13} />
                    <strong>{activeConcept}</strong>
                  </div>
                  <p className="spotlight-text">
                    {activeSpotlight
                      ? activeSpotlight.explanation
                      : 'Highlight any word in the story below to get an instant plain-language definition and real-world example.'}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Prose Content */}
          <div className="chapter-prose">
            {paragraphs.map((paragraph: string, pi: number) => (
              <p key={pi} className={`prose-paragraph ${pi === 0 ? 'drop-cap' : ''}`}>
                {paragraph}
              </p>
            ))}
          </div>

          {/* Real-World Joint (Analogy + Why It Matters + Quick Tip) */}
          {currentChapter.realWorldBridge && (
            <div className="chapter-realworld-card">
              <div className="realworld-header">
                <span className="realworld-badge">
                  <Globe size={13} /> Real-World Connection
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm realworld-listen-btn"
                  onClick={handleSpeakBridge}
                >
                  <Volume2 size={13} />
                  <span>{speakingBridge ? 'Stop' : 'Listen'}</span>
                </button>
              </div>
              <p className="realworld-analogy">
                <strong>Everyday Example:</strong> {currentChapter.realWorldBridge.analogy}
              </p>
              <p className="realworld-why">
                <strong>Why It Matters:</strong> {currentChapter.realWorldBridge.whyItMatters}
              </p>
              {currentChapter.realWorldBridge.quickTip && (
                <div className="realworld-tip">
                  <Lightbulb size={13} />
                  <span>{currentChapter.realWorldBridge.quickTip}</span>
                </div>
              )}
            </div>
          )}

          {/* Ink-stroke reading progress */}
          <div className="ink-progress-bar">
            <div
              className="ink-progress-fill"
              style={{ width: `${((activeChapterIndex + 1) / totalChapters) * 100}%` }}
            />
          </div>

          {/* Up Next */}
          {nextChapter && (
            <div className="up-next-chapter-banner" onClick={handleNext}>
              <div className="up-next-text-col">
                <span className="up-next-tag">Up Next in Story:</span>
                <span className="up-next-chapter-title">
                  Chapter {nextChapter.chapterNumber}: {nextChapter.title}
                </span>
              </div>
              <button className="btn btn-primary btn-sm up-next-action-btn">
                <span>Continue to Chapter {nextChapter.chapterNumber}</span>
                <ArrowRight size={14} />
              </button>
            </div>
          )}

          {/* Nav Footer */}
          <div className="storybook-nav-footer">
            <button
              className="btn btn-secondary nav-btn"
              onClick={handlePrev}
              disabled={activeChapterIndex === 0}
            >
              <ChevronLeft size={16} />
              <span>Previous</span>
            </button>
            <div className="reading-progress-track">
              <div
                className="reading-progress-fill"
                style={{ width: `${((activeChapterIndex + 1) / totalChapters) * 100}%` }}
              />
            </div>
            <button
              className="btn btn-primary nav-btn"
              onClick={handleNext}
              disabled={activeChapterIndex === totalChapters - 1}
            >
              <span>Next</span>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
