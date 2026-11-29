import { Lightbulb, Sparkles, Zap } from 'lucide-react';
import type { VisualShortcut } from '../../types/schemas';
import { ProcessVisualizer } from '../visuals/ProcessVisualizer';
import { SpeechNarrator } from './SpeechNarrator';
import './VisualShortcutCard.css';

interface VisualShortcutCardProps {
  shortcut: VisualShortcut;
}

export function VisualShortcutCard({ shortcut }: VisualShortcutCardProps) {
  const spokenSummary = `${shortcut.hook}. Real-world example: ${shortcut.realWorldExample}. Key tips: ${shortcut.tipsAndTricks.join('. ')}`;

  return (
    <section
      className="visual-shortcut-glass"
      aria-label="10-Second Pictorial Visual Shortcut"
    >
      <div className="vs-header">
        <div className="vs-title-group">
          <span className="vs-kicker">
            <Zap size={12} /> 10-Second Visual Shortcut
          </span>
          <h3 className="vs-hook">{shortcut.hook}</h3>
        </div>
        <SpeechNarrator text={spokenSummary} label="Listen Shortcut" />
      </div>

      {/* Pictorial Process Map */}
      <ProcessVisualizer
        title="Pictorial Concept Flow"
        steps={shortcut.diagramSteps}
      />

      {/* Real-World Example + Easy Tips & Tricks */}
      <div className="vs-bottom-grid">
        <div className="vs-example-box">
          <div className="vs-box-label">
            <Sparkles size={14} /> Real-World Example
          </div>
          <p className="vs-box-text">{shortcut.realWorldExample}</p>
        </div>

        <div className="vs-tips-box">
          <div className="vs-box-label">
            <Lightbulb size={14} /> Easy Tips &amp; Tricks
          </div>
          <ul className="vs-tips-list">
            {shortcut.tipsAndTricks.map((tip, i) => (
              <li key={i} className="vs-tip-item">
                <span className="vs-tip-num">{i + 1}</span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

