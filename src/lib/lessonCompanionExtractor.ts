import type { GeneratedExperience } from '../types/schemas';

export interface ImportantWord {
  id: string;
  word: string;
  simpleDefinition: string;
  lessonContext: string;
  exampleSentence: string;
  whyItMatters: string;
  sectionId?: string;
}

export interface RealWorldExampleItem {
  id: string;
  domain: string;
  title: string;
  scenario: string;
  application: string;
  whyItMatters: string;
  sectionId?: string;
}

export function buildLessonKey(experience: GeneratedExperience): string {
  return `${experience.mode}:${experience.title.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 60)}`;
}

export function extractImportantWords(experience: GeneratedExperience): ImportantWord[] {
  const words: ImportantWord[] = [];
  const seen = new Set<string>();

  function addWord(item: Omit<ImportantWord, 'id'>) {
    const norm = item.word.trim().toLowerCase();
    if (!norm || seen.has(norm)) return;
    seen.add(norm);
    words.push({
      id: `word_${norm.replace(/[^a-z0-9]+/g, '_')}`,
      ...item,
    });
  }

  // 1. Story conceptSpotlights
  experience.story?.chapters.forEach((ch) => {
    const sectionId = `story_ch_${ch.chapterNumber}`;
    ch.conceptSpotlights?.forEach((sp) => {
      addWord({
        word: sp.name,
        simpleDefinition: sp.explanation,
        lessonContext: `Introduced in Chapter ${ch.chapterNumber}: ${ch.title}`,
        exampleSentence: ch.realWorldBridge?.analogy || ch.content.split('.')[0] + '.',
        whyItMatters:
          ch.realWorldBridge?.whyItMatters ||
          `Core building block for understanding ${experience.title}.`,
        sectionId,
      });
    });
  });

  // 2. Storyboard learningConcepts
  experience.storyboard?.scenes.forEach((sc) => {
    if (sc.learningConcept) {
      addWord({
        word: sc.learningConcept,
        simpleDefinition: sc.narration,
        lessonContext: `Scene ${sc.sceneNumber}: ${sc.title}`,
        exampleSentence: sc.visualDescription,
        whyItMatters: `Visualized in Scene ${sc.sceneNumber} of ${experience.title}.`,
        sectionId: `sb_scene_${sc.sceneNumber}`,
      });
    }
  });

  // 3. Memory Palace locations & concepts
  experience.memoryPalace?.locations.forEach((loc, idx) => {
    addWord({
      word: loc.concept,
      simpleDefinition: loc.memoryAssociation,
      lessonContext: `Anchored at ${loc.locationName}`,
      exampleSentence: loc.recallCue || loc.memoryAssociation,
      whyItMatters: `Key memory anchor in your palace for ${experience.title}.`,
      sectionId: `mp_loc_${idx + 1}`,
    });
  });

  // 4. VisualShortcut diagram steps
  experience.visualShortcut?.diagramSteps.forEach((step) => {
    if (step.keyConcept || step.label) {
      addWord({
        word: step.keyConcept || step.label,
        simpleDefinition:
          step.description || `Stage ${step.stepNumber} of the ${experience.title} flow.`,
        lessonContext: `Concept Flow · Stage ${step.stepNumber}`,
        exampleSentence: experience.visualShortcut?.realWorldExample || step.label,
        whyItMatters: `Connects stage ${step.stepNumber} to the overall mechanism.`,
      });
    }
  });

  // 5. Fallback to keyTakeaways / learningObjectives if fewer than 2 terms
  if (words.length < 2) {
    experience.learningObjectives.slice(0, 3).forEach((obj, idx) => {
      addWord({
        word: `Key Idea ${idx + 1}`,
        simpleDefinition: obj,
        lessonContext: `Learning Objective ${idx + 1}`,
        exampleSentence: experience.keyTakeaways[idx] || experience.introduction,
        whyItMatters: `Essential outcome for mastering ${experience.title}.`,
      });
    });
  }

  return words.slice(0, 12);
}

export function extractRealWorldExamples(
  experience: GeneratedExperience
): RealWorldExampleItem[] {
  const examples: RealWorldExampleItem[] = [];

  // 1. Story realWorldBridge per chapter
  experience.story?.chapters.forEach((ch) => {
    if (ch.realWorldBridge) {
      examples.push({
        id: `rw_story_${ch.chapterNumber}`,
        domain: 'Everyday Life',
        title: `Chapter ${ch.chapterNumber}: ${ch.title}`,
        scenario: ch.realWorldBridge.analogy,
        application:
          ch.realWorldBridge.quickTip ||
          `Connects ${ch.conceptsExplained[0] || experience.title} to familiar situations.`,
        whyItMatters: ch.realWorldBridge.whyItMatters,
        sectionId: `story_ch_${ch.chapterNumber}`,
      });
    }
  });

  // 2. Tutorial step examples
  experience.tutorial?.steps.forEach((step) => {
    if (step.example) {
      examples.push({
        id: `rw_tut_${step.stepNumber}`,
        domain: 'Hands-On Practice',
        title: `Step ${step.stepNumber}: ${step.title}`,
        scenario: step.example,
        application: step.explanation,
        whyItMatters:
          step.commonMistakes || `Applies Step ${step.stepNumber} in practical work.`,
        sectionId: `tut_step_${step.stepNumber}`,
      });
    }
  });

  // 3. Simulation stages
  experience.simulation?.stages.forEach((stage) => {
    examples.push({
      id: `rw_sim_${stage.stageNumber}`,
      domain: 'Decision Scenario',
      title: `Stage ${stage.stageNumber}`,
      scenario: stage.context,
      application: stage.prompt,
      whyItMatters: stage.learningOutcome || 'Shows real consequences of your choices.',
      sectionId: `sim_stage_${stage.stageNumber}`,
    });
  });

  // 4. VisualShortcut realWorldExample
  if (experience.visualShortcut?.realWorldExample) {
    examples.push({
      id: 'rw_visual_shortcut',
      domain: 'Technology & Society',
      title: 'Real-World Snapshot',
      scenario: experience.visualShortcut.realWorldExample,
      application: experience.visualShortcut.hook,
      whyItMatters:
        experience.visualShortcut.tipsAndTricks[0] ||
        `Shows how ${experience.title} works outside the textbook.`,
    });
  }

  // 5. Fallback if none extracted
  if (examples.length === 0 && experience.keyTakeaways.length > 0) {
    examples.push({
      id: 'rw_takeaway_1',
      domain: 'Everyday Application',
      title: experience.title,
      scenario: experience.keyTakeaways[0],
      application: experience.introduction,
      whyItMatters:
        experience.keyTakeaways[1] ||
        'Helps turn abstract concepts into practical intuition.',
    });
  }

  return examples;
}

export function extractQuickNotes(experience: GeneratedExperience): string[] {
  if (experience.quickNotes && experience.quickNotes.length > 0) {
    return experience.quickNotes.slice(0, 6);
  }

  const notes: string[] = [];
  const seen = new Set<string>();
  const add = (text?: string) => {
    const clean = text?.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    notes.push(clean);
  };

  if (experience.visualShortcut?.hook) {
    add(experience.visualShortcut.hook);
  }

  experience.story?.chapters.forEach((ch) => {
    ch.conceptSpotlights?.forEach((sp) => {
      add(`${sp.name}: ${sp.explanation}`);
    });
  });

  experience.learningObjectives.forEach((obj) => add(obj));
  experience.keyTakeaways.forEach((tk) => add(tk));

  return notes.slice(0, 5);
}

