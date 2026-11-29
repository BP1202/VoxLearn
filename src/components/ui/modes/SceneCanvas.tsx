import { useState, useEffect } from 'react';
import {
  Sparkles,
  Info,
  Layers,
  Activity,
  Compass,
  Cpu,
  Globe,
  Radio,
} from 'lucide-react';
import type { StoryboardScene } from '../../../types/schemas';
import './SceneCanvas.css';

interface SceneCanvasProps {
  scene: StoryboardScene;
  topic?: string;
  isPlaying: boolean;
  showSubtitles?: boolean;
}

type VisualArchetype = 'space' | 'tech' | 'biology' | 'physics' | 'process';

export function SceneCanvas({
  scene,
  topic = '',
  isPlaying,
  showSubtitles = true,
}: SceneCanvasProps) {
  const [archetype, setArchetype] = useState<VisualArchetype>('process');
  const [selectedEntity, setSelectedEntity] = useState<string | null>(null);

  // Detect visual domain archetype from topic, title, description, and concept
  useEffect(() => {
    const combined = `${topic} ${scene.title} ${scene.visualDescription} ${scene.learningConcept}`.toLowerCase();

    if (
      combined.includes('solar') ||
      combined.includes('space') ||
      combined.includes('planet') ||
      combined.includes('orbit') ||
      combined.includes('sun') ||
      combined.includes('earth') ||
      combined.includes('star') ||
      combined.includes('galaxy') ||
      combined.includes('moon') ||
      combined.includes('astronomy') ||
      combined.includes('gravity')
    ) {
      setArchetype('space');
    } else if (
      combined.includes('ai') ||
      combined.includes('intelligence') ||
      combined.includes('algorithm') ||
      combined.includes('neural') ||
      combined.includes('network') ||
      combined.includes('data') ||
      combined.includes('computer') ||
      combined.includes('software') ||
      combined.includes('code') ||
      combined.includes('binary') ||
      combined.includes('machine learning') ||
      combined.includes('model')
    ) {
      setArchetype('tech');
    } else if (
      combined.includes('cell') ||
      combined.includes('dna') ||
      combined.includes('gene') ||
      combined.includes('organ') ||
      combined.includes('body') ||
      combined.includes('blood') ||
      combined.includes('photosynthesis') ||
      combined.includes('ecosystem') ||
      combined.includes('brain') ||
      combined.includes('neuron') ||
      combined.includes('plant')
    ) {
      setArchetype('biology');
    } else if (
      combined.includes('atom') ||
      combined.includes('particle') ||
      combined.includes('energy') ||
      combined.includes('force') ||
      combined.includes('wave') ||
      combined.includes('reaction') ||
      combined.includes('electron') ||
      combined.includes('quantum') ||
      combined.includes('light') ||
      combined.includes('speed')
    ) {
      setArchetype('physics');
    } else {
      setArchetype('process');
    }

    // Reset selection when scene changes
    setSelectedEntity(null);
  }, [scene, topic]);

  return (
    <div
      className={`scene-canvas-container archetype-${archetype} ${
        isPlaying ? 'is-playing' : 'is-paused'
      }`}
      role="img"
      aria-label={`Visual stage for ${scene.title}`}
    >
      {/* 16:9 Visual Viewport Stage */}
      <div className="canvas-viewport">
        {/* Background Grid / Ambient Shimmer */}
        <div className="canvas-ambient-backdrop" />

        {/* Cinematic Framing Overlay Guidelines */}
        <div className="cinema-guide corner-tl" />
        <div className="cinema-guide corner-tr" />
        <div className="cinema-guide corner-bl" />
        <div className="cinema-guide corner-br" />

        {/* Live Stage Status Badge */}
        <div className="canvas-stage-badge">
          <span className="live-dot" />
          <span className="badge-text">
            {archetype === 'space' && 'Cosmic Orbit Stage'}
            {archetype === 'tech' && 'Neural Data Stage'}
            {archetype === 'biology' && 'Biological System Stage'}
            {archetype === 'physics' && 'Quantum Field Stage'}
            {archetype === 'process' && 'Interactive Flow Stage'}
          </span>
        </div>

        {/* Interactive Entity Spotlight Notification */}
        {selectedEntity && (
          <div className="entity-spotlight-pill" role="status">
            <Info size={14} />
            <span>{selectedEntity}</span>
            <button
              className="spotlight-close-btn"
              onClick={() => setSelectedEntity(null)}
              aria-label="Dismiss inspector"
            >
              ×
            </button>
          </div>
        )}

        {/* ARCHETYPE 1: Space & Celestial Orbit Visual Engine */}
        {archetype === 'space' && (
          <div className="visual-stage space-stage">
            {/* Stars background */}
            <div className="space-star-field" />

            {/* Central Star / Sun */}
            <div
              className="sun-core"
              onClick={() =>
                setSelectedEntity(
                  'Central Star: Gravitational anchor driving orbital motion & illumination'
                )
              }
              title="Click to inspect Sun"
            >
              <div className="sun-corona" />
              <div className="sun-sphere" />
              <span className="sun-label">Sun / Host Star</span>
            </div>

            {/* Orbital Rings with Traveling Planets */}
            <div className="orbit-ring orbit-1">
              <div
                className="orbiting-planet planet-mercury"
                onClick={() =>
                  setSelectedEntity(
                    'Inner Rocky World: High orbital velocity, extreme day-night swings'
                  )
                }
                title="Click to inspect Inner Planet"
              >
                <div className="planet-body" />
                <span className="planet-tag">Inner</span>
              </div>
            </div>

            <div className="orbit-ring orbit-2">
              <div
                className="orbiting-planet planet-earth"
                onClick={() =>
                  setSelectedEntity(
                    'Habitable Zone Planet: Axial tilt generates seasonal variations, rotation produces day & night'
                  )
                }
                title="Click to inspect Earth-like World"
              >
                <div className="planet-body earth-glow">
                  <div className="planet-moon" />
                </div>
                <span className="planet-tag">Habitable Zone</span>
              </div>
            </div>

            <div className="orbit-ring orbit-3">
              <div
                className="orbiting-planet planet-jupiter"
                onClick={() =>
                  setSelectedEntity(
                    'Outer Gas Giant: Massive gravitational shield with atmospheric storm bands'
                  )
                }
                title="Click to inspect Outer Giant"
              >
                <div className="planet-body giant-rings" />
                <span className="planet-tag">Gas Giant</span>
              </div>
            </div>
          </div>
        )}

        {/* ARCHETYPE 2: Technology, Neural & Data Flow Visual Engine */}
        {archetype === 'tech' && (
          <div className="visual-stage tech-stage">
            <div className="tech-matrix-grid" />

            <div className="neural-pipeline-flow">
              {/* Input Layer */}
              <div
                className="tech-column"
                onClick={() =>
                  setSelectedEntity('Input Vector: Raw sensory or tokenized training data')
                }
              >
                <span className="column-title">
                  <Radio size={12} /> Inputs
                </span>
                <div className="node-cluster">
                  <div className="neural-node pulse-slow" />
                  <div className="neural-node pulse-mid" />
                  <div className="neural-node pulse-fast" />
                </div>
              </div>

              {/* Data Synapse Connectors */}
              <div className="synapse-stream">
                <div className="data-packet p1" />
                <div className="data-packet p2" />
                <div className="data-packet p3" />
                <div className="synapse-line" />
                <div className="synapse-line" />
                <div className="synapse-line" />
              </div>

              {/* Hidden Processing Engine */}
              <div
                className="tech-column central-processor"
                onClick={() =>
                  setSelectedEntity(
                    'Deep Weights & Attention: Non-linear transformations extract high-level representations'
                  )
                }
              >
                <span className="column-title">
                  <Cpu size={12} /> Transform Core
                </span>
                <div className="processor-core">
                  <div className="core-ring core-outer" />
                  <div className="core-ring core-inner" />
                  <div className="core-center-gem">
                    <Activity size={18} className="gem-icon" />
                  </div>
                </div>
                <span className="node-caption">{scene.learningConcept || 'Latent Embeddings'}</span>
              </div>

              {/* Data Synapse Connectors 2 */}
              <div className="synapse-stream">
                <div className="data-packet p4" />
                <div className="data-packet p5" />
                <div className="synapse-line" />
                <div className="synapse-line" />
              </div>

              {/* Output Inference Layer */}
              <div
                className="tech-column"
                onClick={() =>
                  setSelectedEntity(
                    'Target Prediction: Probability distribution & synthesis outcome'
                  )
                }
              >
                <span className="column-title">
                  <Globe size={12} /> Prediction
                </span>
                <div className="node-cluster">
                  <div className="neural-node output-node" />
                  <div className="neural-node output-node active" />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ARCHETYPE 3: Biology & Cellular System Visual Engine */}
        {archetype === 'biology' && (
          <div className="visual-stage bio-stage">
            <div className="bio-membrane-canvas">
              {/* Outer Cell Membrane */}
              <div
                className="cell-membrane"
                onClick={() =>
                  setSelectedEntity(
                    'Phospholipid Bilayer: Selective barrier regulating nutrient & signal transport'
                  )
                }
              >
                <div className="membrane-boundary" />

                {/* Nucleus & DNA Core */}
                <div
                  className="cell-nucleus"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedEntity(
                      'Cell Nucleus: Genetic blueprint (DNA) orchestrating cellular machinery'
                    );
                  }}
                >
                  <div className="dna-spiral">
                    <div className="dna-base base-1" />
                    <div className="dna-base base-2" />
                    <div className="dna-base base-3" />
                  </div>
                  <span className="nucleus-tag">Nucleus</span>
                </div>

                {/* Organelles & Mitochondria */}
                <div
                  className="organelle mito-1"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedEntity('Mitochondria: ATP energy production powerhouse');
                  }}
                  title="Mitochondria"
                >
                  <div className="mito-cristae" />
                </div>

                <div
                  className="organelle mito-2"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedEntity('Ribosome / ER: Protein translation & folding');
                  }}
                  title="Ribosome System"
                />

                {/* Floating Vesicles */}
                <div className="floating-vesicle v1" />
                <div className="floating-vesicle v2" />
                <div className="floating-vesicle v3" />
              </div>
            </div>
          </div>
        )}

        {/* ARCHETYPE 4: Physics & Quantum Waves Engine */}
        {archetype === 'physics' && (
          <div className="visual-stage physics-stage">
            <div className="quantum-field">
              {/* Atomic Shells */}
              <div className="atomic-nucleus" onClick={() => setSelectedEntity('Atomic Nucleus: Bound protons & neutrons exerting strong nuclear force')}>
                <div className="nucleon n-p" />
                <div className="nucleon n-n" />
              </div>

              <div className="electron-shell shell-1">
                <div className="electron e-1" />
              </div>

              <div className="electron-shell shell-2">
                <div className="electron e-2" />
                <div className="electron e-3" />
              </div>

              {/* Energy Wave Oscillation */}
              <div className="quantum-wave-packet">
                <svg className="wave-svg" viewBox="0 0 400 60" preserveAspectRatio="none">
                  <path
                    d="M0,30 Q50,0 100,30 T200,30 T300,30 T400,30"
                    className="wave-path"
                  />
                  <path
                    d="M0,30 Q50,60 100,30 T200,30 T300,30 T400,30"
                    className="wave-path harmonic"
                  />
                </svg>
              </div>
            </div>
          </div>
        )}

        {/* ARCHETYPE 5: General Concept & Multi-Stage Process Engine */}
        {archetype === 'process' && (
          <div className="visual-stage process-stage">
            <div className="process-pipeline">
              {/* Step 1 */}
              <div
                className="pipeline-card card-1"
                onClick={() =>
                  setSelectedEntity(
                    'Foundation Stage: Core principles and underlying context'
                  )
                }
              >
                <div className="card-badge">01</div>
                <h4 className="card-heading">Principle</h4>
                <p className="card-sub">Foundation</p>
                <div className="card-pulse-ring" />
              </div>

              <div className="pipeline-flow-arrow">
                <div className="arrow-pulse" />
              </div>

              {/* Step 2 (Focal Concept) */}
              <div
                className="pipeline-card card-2 active-focus"
                onClick={() =>
                  setSelectedEntity(
                    `Core Mechanism: ${
                      scene.learningConcept || 'Dynamic Transformation'
                    }`
                  )
                }
              >
                <div className="card-badge active">
                  <Sparkles size={12} />
                </div>
                <h4 className="card-heading">
                  {scene.learningConcept || 'Core Concept'}
                </h4>
                <p className="card-sub">Active Stage</p>
                <div className="card-sparkle-halo" />
              </div>

              <div className="pipeline-flow-arrow">
                <div className="arrow-pulse delay" />
              </div>

              {/* Step 3 */}
              <div
                className="pipeline-card card-3"
                onClick={() =>
                  setSelectedEntity('Outcome & Application: Real-world impact and results')
                }
              >
                <div className="card-badge">03</div>
                <h4 className="card-heading">Impact</h4>
                <p className="card-sub">Synthesis</p>
              </div>
            </div>
          </div>
        )}

        {/* In-Scene Interactive Prompt Hint */}
        <div className="canvas-interactive-hint">
          <Compass size={12} />
          <span>Click elements on stage to inspect</span>
        </div>

        {/* Cinematic Subtitles Overlay (Synchronized with Narration) */}
        {showSubtitles && scene.narration && (
          <div className="cinematic-subtitles-container" role="region" aria-label="Subtitles">
            <div className="cinematic-subtitle-pill">
              <span className="subtitle-speaker-badge">
                <Layers size={12} /> Narration
              </span>
              <p className="subtitle-text">{scene.narration}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

