import {
  Home,
  FileSearch,
  Sparkles,
  Gamepad2,
  FolderKanban,
  Settings,
  BookMarked,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  X,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import type { NavSection } from '../../types/index.ts';
import './Sidebar.css';

interface SidebarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', icon: <Home size={18} /> },
  { id: 'knowledge', label: 'Knowledge Desk', icon: <FileSearch size={18} /> },
  { id: 'learn', label: 'Learn', icon: <Sparkles size={18} /> },
  { id: 'studio', label: 'PlayForge', icon: <Gamepad2 size={18} /> },
  { id: 'library', label: 'My Library', icon: <FolderKanban size={18} /> },
  { id: 'settings', label: 'Settings', icon: <Settings size={18} /> },
];

export function Sidebar({
  activeSection,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onMobileClose,
}: SidebarProps) {
  const { theme, toggleTheme } = useTheme();
  function handleNavClick(section: NavSection) {
    onNavigate(section);
    onMobileClose();
  }

  return (
    <>
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onMobileClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar${collapsed ? ' collapsed' : ''}${
          mobileOpen ? ' mobile-open' : ''
        }`}
        aria-label="Main navigation"
      >
        {/* Brand */}
        <div className="sidebar-brand">
          <div className="sidebar-brand-logo">
            <div className="sidebar-logo-icon" aria-hidden="true">
              <BookMarked size={17} color="#ffffff" strokeWidth={2} />
            </div>
            {!collapsed && (
              <div className="sidebar-brand-text">
                <span className="sidebar-brand-name">VoxLearn</span>
                <span className="sidebar-brand-tagline">
                  Knowledge → Action
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={onToggleCollapse}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen size={16} />
            ) : (
              <PanelLeftClose size={16} />
            )}
          </button>

          <button
            type="button"
            className="sidebar-close-btn"
            onClick={onMobileClose}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="sidebar-nav" aria-label="Application workspaces">
          {!collapsed && <div className="sidebar-nav-label">Workspace</div>}
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`sidebar-nav-item${
                activeSection === item.id ? ' active' : ''
              }`}
              onClick={() => handleNavClick(item.id)}
              title={collapsed ? item.label : undefined}
              aria-current={activeSection === item.id ? 'page' : undefined}
            >
              <span className="sidebar-nav-item-icon" aria-hidden="true">
                {item.icon}
              </span>
              {!collapsed && (
                <span className="sidebar-nav-item-text">{item.label}</span>
              )}
            </button>
          ))}
        </nav>

        {/* Footer */}
        <div className="sidebar-footer">
          <button
            type="button"
            className="sidebar-theme-btn"
            onClick={toggleTheme}
            title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            aria-label={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
          >
            {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
            {!collapsed && (
              <span>{theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
            )}
          </button>
          {!collapsed && (
            <div className="sidebar-milestone">
              <div className="sidebar-milestone-label">Hybrid Runtime</div>
              <div className="sidebar-milestone-text">
                Firebase AI Logic · Gemini Nano + Cloud Fallback · Offline
                IndexedDB
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
