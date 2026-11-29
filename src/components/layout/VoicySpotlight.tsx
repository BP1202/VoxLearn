/**
 * VoxLearn — VoicySpotlight
 *
 * Renders an animated glowing spotlight ring around the UI section
 * that Voicy is currently explaining.
 */

import { useVoicyTour } from '../../context/VoicyTourContext';
import './VoicySpotlight.css';

export function VoicySpotlight() {
  const { status, targetRect } = useVoicyTour();

  if (status === 'idle' || !targetRect) return null;

  return (
    <div
      className="voicy-spotlight-ring"
      aria-hidden="true"
      style={{
        top: `${targetRect.top}px`,
        left: `${targetRect.left}px`,
        width: `${targetRect.width}px`,
        height: `${targetRect.height}px`,
      }}
    />
  );
}

