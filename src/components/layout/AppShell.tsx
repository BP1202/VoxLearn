import { Minimize2 } from 'lucide-react';
import { TopUtilityBar } from './TopUtilityBar';
import type { NavSection } from '../../types/index.ts';
import './Layout.css';

interface AppShellProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  focusMode?: boolean;
  onExitFocusMode?: () => void;
  children: React.ReactNode;
}

export function AppShell({
  activeSection,
  onNavigate,
  focusMode = false,
  onExitFocusMode,
  children,
}: AppShellProps) {
  return (
    <div className={`app-shell${focusMode ? ' focus-mode' : ''}`}>
      <div className="app-workspace-col">
        {!focusMode ? (
          <TopUtilityBar activeSection={activeSection} onNavigate={onNavigate} />
        ) : (
          onExitFocusMode && (
            <button
              type="button"
              className="focus-exit-pill"
              onClick={onExitFocusMode}
              aria-label="Exit Focus Mode"
            >
              <Minimize2 size={14} />
              <span>Exit Focus Mode</span>
            </button>
          )
        )}
        <main className="app-main" id="main-content">
          {children}
        </main>
      </div>
    </div>
  );
}
