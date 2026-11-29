import { useState } from 'react';
import { ArrowUpDown, CheckCircle2, XCircle } from 'lucide-react';
import type { PlayForgeMode } from '../../types/playforgeSpec';
import './ChallengeMiniPreview.css';

interface ChallengeMiniPreviewProps {
  mode: PlayForgeMode;
}

export function ChallengeMiniPreview({ mode }: ChallengeMiniPreviewProps) {
  // 1. Find the Mistake (adventure)
  const [mistakePick, setMistakePick] = useState<number | null>(null);

  // 2. Put It Together (sequencer)
  const [steps, setSteps] = useState([
    { id: 3, label: '3. Apply' },
    { id: 1, label: '1. Observe' },
    { id: 2, label: '2. Explain' },
  ]);

  // 3. Beat the Challenge (sandbox)
  const [voltage, setVoltage] = useState(6);

  // 4. Face the Expert (boss_duel)
  const [expertPick, setExpertPick] = useState<'myth' | 'fact' | null>(null);

  // Word Forge preview
  const [wfPick, setWfPick] = useState<number | null>(null);
  // Recall Rush preview
  const [rrText, setRrText] = useState('');

  const stopProp = (e: React.SyntheticEvent) => e.stopPropagation();

  if (mode === 'recall_rush') {
    const matched = /wave|router|wireless|radio/i.test(rrText);
    return (
      <div className="cmp-box" onClick={stopProp}>
        <span className="cmp-kicker">
          Sample Preview · Free Recall (type 1 thing you know about Wi-Fi)
        </span>
        <input
          type="text"
          className="pf-input"
          value={rrText}
          onChange={(e) => setRrText(e.target.value)}
          placeholder="e.g. Wi-Fi uses radio waves between router and device..."
        />
        {rrText.trim().length > 3 && (
          <span className="cmp-feedback">
            {matched
              ? '✓ Core concept detected! Full mission reveals missed ideas & asks a deeper follow-up.'
              : 'Keep going—mention the mechanism (e.g. radio waves or router).'}
          </span>
        )}
      </div>
    );
  }

  if (mode === 'word_forge') {
    return (
      <div className="cmp-box" onClick={stopProp}>
        <span className="cmp-kicker">
          Sample Preview · A router forwards data packets between different ____.
        </span>
        <div className="cmp-btn-row">
          <button
            type="button"
            className={`cmp-chip ${wfPick === 0 ? 'correct' : ''}`}
            onClick={() => setWfPick(0)}
          >
            {wfPick === 0 && <CheckCircle2 size={12} />}
            <span>Networks</span>
          </button>
          <button
            type="button"
            className={`cmp-chip ${wfPick === 1 ? 'wrong' : ''}`}
            onClick={() => setWfPick(1)}
          >
            {wfPick === 1 && <XCircle size={12} />}
            <span>Batteries</span>
          </button>
        </div>
        {wfPick !== null && (
          <span className="cmp-feedback">
            {wfPick === 0
              ? '✓ Correct! Next you will unscramble core sentences.'
              : 'Not quite—routers connect networks, not batteries.'}
          </span>
        )}
      </div>
    );
  }

  if (mode === 'reality_lab') {
    return (
      <div className="cmp-box" onClick={stopProp}>
        <span className="cmp-kicker">
          Sample Preview · Your Wi-Fi slows down when 10 devices connect. What do you check first?
        </span>
        <div className="cmp-btn-row">
          <button
            type="button"
            className={`cmp-chip ${mistakePick === 0 ? 'correct' : ''}`}
            onClick={() => setMistakePick(0)}
          >
            {mistakePick === 0 && <CheckCircle2 size={12} />}
            <span>Bandwidth sharing &amp; channel congestion</span>
          </button>
          <button
            type="button"
            className={`cmp-chip ${mistakePick === 1 ? 'wrong' : ''}`}
            onClick={() => setMistakePick(1)}
          >
            {mistakePick === 1 && <XCircle size={12} />}
            <span>Repainting the router</span>
          </button>
        </div>
        {mistakePick !== null && (
          <span className="cmp-feedback">
            {mistakePick === 0
              ? '✓ Right! In the full lab you also explain your reasoning.'
              : 'That will not affect radio bandwidth.'}
          </span>
        )}
      </div>
    );
  }

  if (mode === 'teach_defeat') {
    return (
      <div className="cmp-box" onClick={stopProp}>
        <span className="cmp-kicker">
          Sample Preview · Challenger asks: &ldquo;You say Wi-Fi uses radio waves. Why can&apos;t we see them?&rdquo;
        </span>
        <div className="cmp-btn-row">
          <button
            type="button"
            className={`cmp-chip ${expertPick === 'fact' ? 'correct' : ''}`}
            onClick={() => setExpertPick('fact')}
          >
            {expertPick === 'fact' && <CheckCircle2 size={12} />}
            <span>Wavelength is outside visible light</span>
          </button>
          <button
            type="button"
            className={`cmp-chip ${expertPick === 'myth' ? 'wrong' : ''}`}
            onClick={() => setExpertPick('myth')}
          >
            {expertPick === 'myth' && <XCircle size={12} />}
            <span>Radio waves have no energy</span>
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'adventure') {
    return (
      <div className="cmp-box" onClick={stopProp}>
        <span className="cmp-kicker">Sample Preview · Tap the mistake</span>
        <div className="cmp-btn-row">
          <button
            type="button"
            className={`cmp-chip ${mistakePick === 0 ? 'wrong' : ''}`}
            onClick={() => setMistakePick(0)}
          >
            {mistakePick === 0 && <XCircle size={12} />}
            <span>Light travels faster than sound</span>
          </button>
          <button
            type="button"
            className={`cmp-chip ${mistakePick === 1 ? 'correct' : ''}`}
            onClick={() => setMistakePick(1)}
          >
            {mistakePick === 1 && <CheckCircle2 size={12} />}
            <span>Sound travels in a vacuum</span>
          </button>
        </div>
        {mistakePick !== null && (
          <span className="cmp-feedback">
            {mistakePick === 1
              ? 'Spotted! Sound needs a medium like air or water.'
              : 'That one is true—try the other clue!'}
          </span>
        )}
      </div>
    );
  }

  if (mode === 'sequencer') {
    const isOrdered = steps.map((s) => s.id).join(',') === '1,2,3';
    function rotateStep(idx: number) {
      const next = [...steps];
      const swapWith = (idx + 1) % next.length;
      [next[idx], next[swapWith]] = [next[swapWith], next[idx]];
      setSteps(next);
    }

    return (
      <div className="cmp-box" onClick={stopProp}>
        <span className="cmp-kicker">
          Sample Preview · Tap a step to reorder {isOrdered ? '✓ Ordered!' : ''}
        </span>
        <div className="cmp-btn-row">
          {steps.map((s, i) => (
            <button
              key={s.id}
              type="button"
              className={`cmp-chip ${isOrdered ? 'correct' : ''}`}
              onClick={() => rotateStep(i)}
            >
              <ArrowUpDown size={11} />
              <span>{s.label}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'sandbox') {
    const current = (voltage / 2).toFixed(1);
    return (
      <div className="cmp-box" onClick={stopProp}>
        <span className="cmp-kicker">Sample Preview · Slide Voltage (R = 2Ω)</span>
        <div className="cmp-slider-row">
          <input
            type="range"
            min={2}
            max={12}
            step={2}
            value={voltage}
            onChange={(e) => setVoltage(Number(e.target.value))}
            aria-label="Sample voltage slider"
          />
          <span className="cmp-readout">
            {voltage}V → <strong>{current}A</strong>
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="cmp-box" onClick={stopProp}>
      <span className="cmp-kicker">Sample Preview · “More data always fixes bias”</span>
      <div className="cmp-btn-row">
        <button
          type="button"
          className={`cmp-chip ${expertPick === 'myth' ? 'correct' : ''}`}
          onClick={() => setExpertPick('myth')}
        >
          {expertPick === 'myth' && <CheckCircle2 size={12} />}
          <span>Myth</span>
        </button>
        <button
          type="button"
          className={`cmp-chip ${expertPick === 'fact' ? 'wrong' : ''}`}
          onClick={() => setExpertPick('fact')}
        >
          {expertPick === 'fact' && <XCircle size={12} />}
          <span>Fact</span>
        </button>
      </div>
      {expertPick && (
        <span className="cmp-feedback">
          {expertPick === 'myth'
            ? 'Correct! Unbalanced data just scales up the bias.'
            : 'Trap! Biased training data stays biased even when scaled.'}
        </span>
      )}
    </div>
  );
}

