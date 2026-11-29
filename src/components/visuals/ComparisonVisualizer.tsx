import { CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react';
import './Visualizers.css';

interface ComparisonItem {
  label: string;
  points: string[];
  type?: 'positive' | 'negative' | 'neutral';
}

interface ComparisonVisualizerProps {
  title?: string;
  left: ComparisonItem;
  right: ComparisonItem;
}

export function ComparisonVisualizer({
  title = 'Conceptual Comparison & Trade-offs',
  left,
  right,
}: ComparisonVisualizerProps) {
  return (
    <div className="comparison-visualizer" aria-label={title}>
      {title && <h4 className="visualizer-heading">{title}</h4>}
      <div className="comparison-grid">
        {/* Left Column */}
        <div className={`comparison-card ${left.type || 'neutral'}`}>
          <div className="comparison-card-header">
            {left.type === 'positive' && <CheckCircle2 size={16} className="status-icon pos" />}
            {left.type === 'negative' && <AlertTriangle size={16} className="status-icon neg" />}
            <span className="comparison-card-label">{left.label}</span>
          </div>
          <ul className="comparison-points">
            {left.points.map((pt, i) => (
              <li key={i} className="comparison-point-item">
                <ArrowRight size={13} className="point-arrow" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Right Column */}
        <div className={`comparison-card ${right.type || 'neutral'}`}>
          <div className="comparison-card-header">
            {right.type === 'positive' && <CheckCircle2 size={16} className="status-icon pos" />}
            {right.type === 'negative' && <AlertTriangle size={16} className="status-icon neg" />}
            <span className="comparison-card-label">{right.label}</span>
          </div>
          <ul className="comparison-points">
            {right.points.map((pt, i) => (
              <li key={i} className="comparison-point-item">
                <ArrowRight size={13} className="point-arrow" />
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

