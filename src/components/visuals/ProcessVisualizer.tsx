import { useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import './Visualizers.css';

export interface ProcessStep {
  stepNumber: number;
  label: string;
  description?: string;
  keyConcept?: string;
}

interface ProcessVisualizerProps {
  title?: string;
  steps: ProcessStep[];
}

export function ProcessVisualizer({
  title = 'Interactive Concept Flow & Mechanism',
  steps,
}: ProcessVisualizerProps) {
  const [selectedStep, setSelectedStep] = useState<number>(0);

  const active = steps[selectedStep] || steps[0];

  return (
    <div className="process-visualizer" aria-label={title}>
      {title && <h4 className="visualizer-heading">{title}</h4>}

      {/* Interactive Horizontal Flow Ribbon */}
      <div className="process-ribbon">
        {steps.map((st, idx) => {
          const isSelected = idx === selectedStep;
          return (
            <div key={idx} className="process-node-wrapper">
              <button
                className={`process-node-btn ${isSelected ? 'selected' : ''}`}
                onClick={() => setSelectedStep(idx)}
                aria-selected={isSelected}
              >
                <span className="node-index">{st.stepNumber}</span>
                <span className="node-label">{st.label}</span>
              </button>
              {idx < steps.length - 1 && (
                <div className="process-connector">
                  <ArrowRight size={14} className="connector-arrow" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Active Node Detail Card */}
      {active && (
        <div className="process-detail-card" key={active.stepNumber}>
          <div className="detail-header">
            <span className="detail-step-badge">Stage {active.stepNumber}</span>
            <h5 className="detail-title">{active.label}</h5>
          </div>
          {active.description && (
            <p className="detail-description">{active.description}</p>
          )}
          {active.keyConcept && (
            <div className="detail-concept-pill">
              <CheckCircle2 size={13} />
              <span>Core Principle: {active.keyConcept}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

