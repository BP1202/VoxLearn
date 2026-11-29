import { useEffect, useRef, useState } from 'react';
import {
  BookMarked,
  Compass,
  Contrast,
  Menu,
  Moon,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useTheme } from '../../context/ThemeContext';
import { useVoicyTour } from '../../context/VoicyTourContext';
import { speakWithCallbacks, stopSpeaking } from '../../lib/voiceService';
import type { NavSection } from '../../types/index.ts';

const NAV_LINKS: { id: NavSection; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'knowledge', label: 'Knowledge' },
  { id: 'learn', label: 'Learn' },
  { id: 'studio', label: 'Practice' },
  { id: 'library', label: 'My Learning' },
];

interface TopUtilityBarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
}

export function TopUtilityBar({
  activeSection,
  onNavigate,
}: TopUtilityBarProps) {
  const { fontScale, stepFontScale, highContrast, toggleHighContrast } =
    useAccessibility();
  const { theme, toggleTheme } = useTheme();
  const { status, startTabTour, startFullTour, stopTour } = useVoicyTour();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [tourMenuOpen, setTourMenuOpen] = useState(false);
  const tourMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!tourMenuOpen) return;
    function onOutside(e: MouseEvent) {
      if (tourMenuRef.current && !tourMenuRef.current.contains(e.target as Node)) {
        setTourMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [tourMenuOpen]);

  function handleNav(section: NavSection) {
    onNavigate(section);
    setMobileMenuOpen(false);
  }

  return (
    <header className="top-utility-bar" aria-label="Global navigation">
      <div className="top-bar-left">
        <button
          type="button"
          className="top-brand-btn"
          onClick={() => handleNav('home')}
          aria-label="VoxLearn Home"
        >
          <span className="top-brand-icon" aria-hidden="true">
            <BookMarked size={16} color="#ffffff" strokeWidth={2.2} />
          </span>
          <span className="top-brand-name">VoxLearn</span>
        </button>

        <nav className="top-nav-links" aria-label="Primary destinations">
          {NAV_LINKS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`top-nav-link${
                activeSection === item.id ? ' active' : ''
              }`}
              onClick={() => handleNav(item.id)}
              aria-current={activeSection === item.id ? 'page' : undefined}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </div>

      <div className="top-bar-right">
        <div className="top-voicy-wrap" ref={tourMenuRef}>
          <button
            type="button"
            className={`top-voicy-tour-btn${status !== 'idle' ? ' active' : ''}`}
            onClick={() => {
              if (status !== 'idle') {
                stopTour();
                setTourMenuOpen(false);
              } else {
                const nextOpen = !tourMenuOpen;
                setTourMenuOpen(nextOpen);
                if (nextOpen) {
                  speakWithCallbacks(
                    "Hello! I'm Voicy, your VoxLearn guide. Choose Tour This Tab or Full App Tour!",
                    'en-US'
                  );
                } else {
                  stopSpeaking();
                }
              }
            }}
            title={status !== 'idle' ? 'Stop Voicy' : 'Start Voicy'}
            aria-label={status !== 'idle' ? 'Stop Voicy' : 'Start Voicy'}
            aria-expanded={tourMenuOpen}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 6.5 12 18.5 19 6.5" />
              <circle cx="12" cy="5.5" r="1.5" fill="currentColor" stroke="none" />
            </svg>
            <span className="top-a11y-label">{status !== 'idle' ? 'Stop Voicy' : 'Voicy'}</span>
          </button>

          {tourMenuOpen && status === 'idle' && (
            <div className="top-voicy-dropdown" role="menu" aria-label="Voicy Tour Options">
              <p className="top-voicy-dropdown-title">
                Hi! I&apos;m <strong>Voicy</strong> — want a guided tour?
              </p>
              <button
                type="button"
                className="top-voicy-dropdown-item"
                onClick={() => {
                  setTourMenuOpen(false);
                  startTabTour();
                }}
              >
                <Compass size={14} />
                <span>Tour This Tab</span>
              </button>
              <button
                type="button"
                className="top-voicy-dropdown-item"
                onClick={() => {
                  setTourMenuOpen(false);
                  startFullTour();
                }}
              >
                <Sparkles size={14} />
                <span>Full App Tour</span>
              </button>
            </div>
          )}
        </div>

        <div
          className="top-a11y-group"
          role="group"
          aria-label="Quick accessibility controls"
        >
          <button
            type="button"
            className="top-a11y-btn"
            onClick={() => stepFontScale('down')}
            disabled={fontScale === '0.9'}
            title="Decrease text size"
            aria-label="Decrease text size"
          >
            A-
          </button>
          <button
            type="button"
            className="top-a11y-btn"
            onClick={() => stepFontScale('up')}
            disabled={fontScale === '1.25'}
            title="Increase text size"
            aria-label="Increase text size"
          >
            A+
          </button>
          <button
            type="button"
            className={`top-a11y-btn ${highContrast ? 'active' : ''}`}
            onClick={toggleHighContrast}
            title="Toggle High-Contrast mode (for low vision or bright glare)"
            aria-label="Toggle High-Contrast mode"
            aria-pressed={highContrast}
          >
            <Contrast size={13} />
            <span className="top-a11y-label">Contrast</span>
          </button>
          <button
            type="button"
            className="top-theme-btn"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? (
              <>
                <Sun size={13} className="top-theme-icon sun" />
                <span className="top-theme-label">Light</span>
              </>
            ) : (
              <>
                <Moon size={13} className="top-theme-icon moon" />
                <span className="top-theme-label">Dark</span>
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          className={`top-a11y-btn ${
            activeSection === 'settings' ? 'active' : ''
          }`}
          onClick={() => handleNav('settings')}
          title="Settings & Privacy"
          aria-label="Open settings"
        >
          <SlidersHorizontal size={13} />
        </button>

        <button
          type="button"
          className="top-mobile-toggle"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {mobileMenuOpen && (
        <nav className="top-mobile-drawer" aria-label="Mobile navigation">
          {NAV_LINKS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`top-mobile-link${
                activeSection === item.id ? ' active' : ''
              }`}
              onClick={() => handleNav(item.id)}
            >
              {item.label}
            </button>
          ))}
          <div className="top-mobile-theme-row">
            <button
              type="button"
              className="top-mobile-theme-btn"
              onClick={toggleTheme}
            >
              {theme === 'dark' ? (
                <>
                  <Sun size={15} />
                  <span>Switch to Light Mode</span>
                </>
              ) : (
                <>
                  <Moon size={15} />
                  <span>Switch to Dark Mode</span>
                </>
              )}
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
