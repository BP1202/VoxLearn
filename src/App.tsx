import { Suspense, lazy, useState } from 'react';
import { AccessibilityProvider } from './context/AccessibilityContext';
import { ThemeProvider } from './context/ThemeContext';
import { VoicyTourProvider } from './context/VoicyTourContext';
import { AppShell } from './components/layout/AppShell';
import { VoicySpotlight } from './components/layout/VoicySpotlight';
import { VoicyExplainerOrb } from './components/layout/VoicyExplainerOrb';
import { Dashboard } from './features/dashboard/Dashboard';
import type { SavedAppRecord } from './types/appSpec';
import type { NavSection, LearningModeId } from './types/index';
import './App.css';

const KnowledgeDesk = lazy(() =>
  import('./features/knowledge/KnowledgeDesk').then((m) => ({
    default: m.KnowledgeDesk,
  }))
);
const CreateExperience = lazy(() =>
  import('./features/generator/CreateExperience').then((m) => ({
    default: m.CreateExperience,
  }))
);
const PlayForgeStudio = lazy(() =>
  import('./features/playforge/PlayForgeStudio').then((m) => ({
    default: m.PlayForgeStudio,
  }))
);
const UnifiedLibrary = lazy(() =>
  import('./features/library/UnifiedLibrary').then((m) => ({
    default: m.UnifiedLibrary,
  }))
);
const PrivacySettings = lazy(() =>
  import('./features/security/PrivacySettings').then((m) => ({
    default: m.PrivacySettings,
  }))
);

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [pendingTopic, setPendingTopic] = useState('');
  const [pendingMode, setPendingMode] = useState<LearningModeId | null>(null);
  const [studioPrompt, setStudioPrompt] = useState('');
  const [openAppId, setOpenAppId] = useState<string | null>(null);
  const [libraryTab, setLibraryTab] = useState<'games' | 'packs' | 'history'>('games');
  const [focusMode, setFocusMode] = useState(false);

  function handleNavigate(section: NavSection) {
    if (section !== 'library') setOpenAppId(null);
    setFocusMode(false);
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function handleTopicSelect(topic: string) {
    setPendingTopic(topic);
    setActiveSection('learn');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function handleModeSelect(mode: LearningModeId) {
    setPendingMode(mode);
    setActiveSection('learn');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function handleOpenLibraryPacks() {
    setLibraryTab('packs');
    setActiveSection('library');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function handleSendToStudio(prompt: string) {
    setStudioPrompt(prompt);
    setActiveSection('studio');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function handleOpenInStudio(saved: SavedAppRecord) {
    setStudioPrompt(saved.spec.meta.name);
    setActiveSection('studio');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function renderPage() {
    switch (activeSection) {
      case 'home':
        return (
          <Dashboard
            onNavigate={handleNavigate}
            onTopicSelect={handleTopicSelect}
            onModeSelect={handleModeSelect}
            onOpenPacks={handleOpenLibraryPacks}
            onLaunchPlayForge={handleSendToStudio}
          />
        );
      case 'knowledge':
        return <KnowledgeDesk />;
      case 'learn':
        return (
          <CreateExperience
            key={`${pendingTopic}-${pendingMode || 'none'}`}
            initialTopic={pendingTopic}
            initialMode={pendingMode}
            onSendToStudio={handleSendToStudio}
            focusMode={focusMode}
            onToggleFocusMode={() => setFocusMode((v) => !v)}
          />
        );
      case 'studio':
        return (
          <PlayForgeStudio
            key={studioPrompt || 'playforge'}
            initialTopic={studioPrompt}
            onGoToLearn={(topic, weakConcepts) => {
              const focus =
                weakConcepts.length > 0
                  ? `${topic} — focus on: ${weakConcepts.slice(0, 2).join(', ')}`
                  : topic;
              handleTopicSelect(focus);
            }}
          />
        );
      case 'library':
        return (
          <UnifiedLibrary
            key={libraryTab}
            onNavigate={handleNavigate}
            onOpenInStudio={handleOpenInStudio}
            onSendToStudio={handleSendToStudio}
            initialOpenAppId={openAppId}
            initialTab={libraryTab}
          />
        );
      case 'settings':
        return <PrivacySettings />;
      default:
        return (
          <Dashboard
            onNavigate={handleNavigate}
            onTopicSelect={handleTopicSelect}
            onModeSelect={handleModeSelect}
            onOpenPacks={handleOpenLibraryPacks}
            onLaunchPlayForge={handleSendToStudio}
          />
        );
    }
  }

  return (
    <ThemeProvider>
      <AccessibilityProvider>
        <VoicyTourProvider activeSection={activeSection} onNavigate={handleNavigate}>
          <AppShell
            activeSection={activeSection}
            onNavigate={handleNavigate}
            focusMode={focusMode}
            onExitFocusMode={() => setFocusMode(false)}
          >
            <Suspense
              fallback={
                <div style={{ padding: 'var(--space-8)', textAlign: 'center', color: 'var(--text-muted)' }}>
                  Loading workspace...
                </div>
              }
            >
              {renderPage()}
            </Suspense>
            <VoicySpotlight />
            <VoicyExplainerOrb />
          </AppShell>
        </VoicyTourProvider>
      </AccessibilityProvider>
    </ThemeProvider>
  );
}
