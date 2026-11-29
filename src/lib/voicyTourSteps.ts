/**
 * VoxLearn — Voicy Tour Steps
 *
 * Curated, zero-hallucination guided tour script covering every tab
 * and interactive section in VoxLearn.
 */

import type { NavSection } from '../types/index';

export interface TourStep {
  id: string;
  section?: NavSection;
  selector?: string;
  title: string;
  narration: string;
}

const SECTION_STEPS: Record<NavSection, TourStep[]> = {
  home: [
    {
      id: 'home-search',
      section: 'home',
      selector: '.home-search-bar',
      title: 'Quick Topic Start',
      narration:
        'Here you can type any topic or paste notes to jump straight into a custom learning experience.',
    },
    {
      id: 'home-smart-start',
      section: 'home',
      selector: '.home-smart-start',
      title: 'Smart Start Shortcuts',
      narration:
        'Or pick a quick-start intent like asking a question, uploading a PDF, or practicing.',
    },
    {
      id: 'home-next-step',
      section: 'home',
      selector: '.home-daily-challenge',
      title: 'Personalized Next Step',
      narration:
        'Your recommended next step appears right here so you always know what to review next.',
    },
  ],
  learn: [
    {
      id: 'learn-topic',
      section: 'learn',
      selector: '.create-topic-wrap',
      title: 'Step 1 — Topic or Material',
      narration:
        'Here you can type the topic you want to learn, or attach a PDF, image, or notes file.',
    },
    {
      id: 'learn-modes',
      section: 'learn',
      selector: '.create-modes-grid',
      title: 'Step 2 — Learning Mode',
      narration:
        'Next, choose one of three learning formats: Visual Story and Cinema, Guided Lab and Memory, or Simulation and Quiz.',
    },
    {
      id: 'learn-personalize',
      section: 'learn',
      selector: '.create-steps > .create-step:nth-child(3)',
      title: 'Step 3 — Personalise',
      narration:
        'Customize the audience, difficulty level, and output language to match your needs.',
    },
    {
      id: 'learn-privacy',
      section: 'learn',
      selector: '.create-steps > .create-step:nth-child(4)',
      title: 'Step 4 — Hybrid AI Privacy',
      narration:
        'Choose Private Local Mode for on-device AI, or Smart Hybrid Mode with explicit cloud consent.',
    },
  ],
  knowledge: [
    {
      id: 'kd-sources',
      section: 'knowledge',
      selector: '.kd-sources-col',
      title: 'Document Library',
      narration:
        'In Knowledge Desk, upload PDFs, images, or text notes here to build your personal study library.',
    },
    {
      id: 'kd-ask',
      section: 'knowledge',
      selector: '.kd-ask-row',
      title: 'Ask Your Sources',
      narration:
        'Type or speak any question here to get answers grounded directly in your uploaded documents.',
    },
    {
      id: 'kd-reader',
      section: 'knowledge',
      selector: '.kd-reader-card',
      title: 'Side-by-Side Reader',
      narration:
        'Inspect your source pages side-by-side with verified citations and audio narration.',
    },
  ],
  studio: [
    {
      id: 'pf-material',
      section: 'studio',
      selector: '.pf-section-card',
      title: 'Practice Material',
      narration:
        'In Practice Arena, enter a topic or attach a saved lesson or uploaded document to test yourself.',
    },
    {
      id: 'pf-challenges',
      section: 'studio',
      selector: '.pf-section-plain',
      title: 'Four Challenge Modes',
      narration:
        'Pick from Recall Rush, Word Forge, Reality Lab, or Teach and Defeat to master concepts actively.',
    },
    {
      id: 'pf-launch',
      section: 'studio',
      selector: '.pf-launch-bar',
      title: 'Challenge Length & Launch',
      narration:
        'Choose a 1-minute, 3-minute, or 5-minute run, then click Start My Challenge.',
    },
  ],
  library: [
    {
      id: 'lib-tabs',
      section: 'library',
      selector: '.ul-tabs',
      title: 'Offline Learning Library',
      narration:
        'In My Learning, switch between Practice Games, Saved Lessons, History, and your Vocabulary Dictionary — all available offline.',
    },
  ],
  settings: [
    {
      id: 'settings-clear-data',
      section: 'settings',
      selector: 'section[aria-labelledby="clear-data-heading"]',
      title: 'Local Data Management',
      narration:
        'Here in Local Data Management, you can permanently clear all locally saved lessons, PDFs, and practice data.',
    },
    {
      id: 'settings-a11y',
      section: 'settings',
      selector: 'section[aria-labelledby="a11y-heading"]',
      title: 'Accessibility & Voice Preferences',
      narration:
        'Here you can resize text, turn on High-Contrast mode — built for learners with low vision or bright-screen glare — adjust spoken speed, and pick your VoxLearn voice.',
    },
  ],
};

const FULL_TOUR_ORDER: NavSection[] = [
  'home',
  'learn',
  'knowledge',
  'studio',
  'library',
  'settings',
];

const SECTION_INTROS: Record<NavSection, TourStep> = {
  home: {
    id: 'enter-home',
    section: 'home',
    selector: '.home-welcome',
    title: 'Home Tab',
    narration: "First, let's start on the Home tab — your learning launchpad.",
  },
  learn: {
    id: 'enter-learn',
    section: 'learn',
    selector: '.create-header',
    title: 'Learn Tab',
    narration: "Now let's go to the Learn tab, where you build interactive lessons.",
  },
  knowledge: {
    id: 'enter-knowledge',
    section: 'knowledge',
    selector: '.kd-grid',
    title: 'Knowledge Tab',
    narration: "Now let's move to the Knowledge tab, your AI document desk.",
  },
  studio: {
    id: 'enter-studio',
    section: 'studio',
    selector: '.pf-arena-header',
    title: 'Practice Tab',
    narration: "Next, let's head to the Practice tab to test what you've learned.",
  },
  library: {
    id: 'enter-library',
    section: 'library',
    selector: '.ul-tabs',
    title: 'My Learning Tab',
    narration: "Now let's visit My Learning, where your saved lessons and games live offline.",
  },
  settings: {
    id: 'enter-settings',
    section: 'settings',
    selector: '.privacy-header',
    title: 'Settings & Privacy',
    narration: "Finally, let's open Settings to customize accessibility and privacy.",
  },
};

export function buildTourSteps(
  mode: 'current-tab' | 'full-app',
  currentSection: NavSection
): TourStep[] {
  if (mode === 'current-tab') {
    const intro: TourStep = {
      id: `intro-${currentSection}`,
      section: currentSection,
      title: "Hi! I'm Voicy",
      narration:
        "Hi! I'm Voicy, your VoxLearn guide. Let me walk you through this page.",
    };
    return [intro, ...(SECTION_STEPS[currentSection] ?? [])];
  }

  const intro: TourStep = {
    id: 'intro-full',
    section: 'home',
    title: "Hi! I'm Voicy",
    narration:
      "Hi! I'm Voicy, your VoxLearn guide. Let me show you around the whole app!",
  };

  const allSteps = FULL_TOUR_ORDER.flatMap((sec) => {
    const tabSteps = SECTION_STEPS[sec] ?? [];
    // Avoid duplicating the exact same selector when a tab only has 1 step (library)
    const introStep = SECTION_INTROS[sec];
    const filtered = tabSteps.filter((s) => s.selector !== introStep.selector);
    return [introStep, ...filtered];
  });

  const outro: TourStep = {
    id: 'outro-full',
    title: 'Tour Complete!',
    narration:
      "That's the full tour of VoxLearn! Pick any topic whenever you're ready to start learning.",
  };

  return [intro, ...allSteps, outro];
}

