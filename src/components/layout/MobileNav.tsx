import { Menu, X, BookMarked, Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import './MobileNav.css';

interface MobileNavProps {
  mobileOpen: boolean;
  onToggle: () => void;
}

export function MobileNav({ mobileOpen, onToggle }: MobileNavProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="mobile-nav" aria-label="Mobile navigation">
      <div className="mobile-nav-brand">
        <div className="mobile-nav-logo" aria-hidden="true">
          <BookMarked size={15} color="#ffffff" strokeWidth={2} />
        </div>
        <span className="mobile-nav-title">VoxLearn</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button
          type="button"
          className="mobile-nav-toggle"
          onClick={toggleTheme}
          aria-label={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
          title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
        >
          {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
        </button>
        <button
          className="mobile-nav-toggle"
          onClick={onToggle}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
    </header>
  );
}
