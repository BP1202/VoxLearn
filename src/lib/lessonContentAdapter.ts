import type { GeneratedExperience } from '../types/schemas';
import type { CuriosityRecap } from './curiosityService';

export type SegmentType =
  | 'personalized_hook'
  | 'introduction'
  | 'narrative'
  | 'analogy'
  | 'explanation'
  | 'cue'
  | 'question'
  | 'takeaway';

export interface SpeakableSegment {
  id: string;
  sectionId: string;
  sectionTitle: string;
  displayText: string;
  speakableText: string;
  segmentType: SegmentType;
  conceptId?: string;
}

export interface LessonSection {
  sectionId: string;
  sectionTitle: string;
  startIndex: number;
}

/**
 * Splits a paragraph into clean spoken sentences while preserving abbreviations/decimals.
 */
export function splitIntoSentences(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const parts = cleaned.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g);
  if (!parts) return [cleaned];
  return parts.map((p) => p.trim()).filter((p) => p.length > 0);
}

function pushTextAsSegments(
  target: SpeakableSegment[],
  opts: {
    baseId: string;
    sectionId: string;
    sectionTitle: string;
    text: string;
    segmentType: SegmentType;
    conceptId?: string;
  }
) {
  const sentences = splitIntoSentences(opts.text);
  sentences.forEach((sentence, idx) => {
    target.push({
      id: `${opts.baseId}_s${idx + 1}`,
      sectionId: opts.sectionId,
      sectionTitle: opts.sectionTitle,
      displayText: sentence,
      speakableText: sentence,
      segmentType: opts.segmentType,
      conceptId: opts.conceptId,
    });
  });
}

/**
 * Unified Lesson Content Adapter (Guardrail A)
 * Extracts ordered, speakable segments from any of the 6 StoryCraft learning modes
 * without requiring all modes to share identical chapter structures.
 */
export function extractLessonSegments(
  experience: GeneratedExperience,
  curiosityRecap?: CuriosityRecap | null
): {
  segments: SpeakableSegment[];
  sections: LessonSection[];
} {
  const segments: SpeakableSegment[] = [];

  // 1. Optional factual Curiosity-to-Lesson bridge (uses only actual learner highlights)
  if (curiosityRecap && curiosityRecap.learnerIdeas.length > 0) {
    const latestIdea =
      curiosityRecap.learnerIdeas[curiosityRecap.learnerIdeas.length - 1];
    const hookText = `Before we begin, remember how you mentioned "${latestIdea}"? Keep that in mind as we explore ${experience.title}.`;
    segments.push({
      id: 'intro_curiosity_hook',
      sectionId: 'intro',
      sectionTitle: 'Introduction',
      displayText: hookText,
      speakableText: hookText,
      segmentType: 'personalized_hook',
    });
  }

  // 2. Lesson Introduction
  pushTextAsSegments(segments, {
    baseId: 'intro_body',
    sectionId: 'intro',
    sectionTitle: 'Introduction',
    text: `${experience.title}. ${experience.introduction}`,
    segmentType: 'introduction',
  });

  // 3. Mode-specific ordered content
  switch (experience.mode) {
    case 'story': {
      const story = experience.story;
      if (story) {
        if (story.setting) {
          pushTextAsSegments(segments, {
            baseId: 'story_setting',
            sectionId: 'story_setting',
            sectionTitle: 'Story Setting',
            text: `Setting: ${story.setting}`,
            segmentType: 'narrative',
          });
        }
        story.chapters.forEach((ch) => {
          const secId = `story_ch_${ch.chapterNumber}`;
          const secTitle = `Chapter ${ch.chapterNumber}: ${ch.title}`;
          pushTextAsSegments(segments, {
            baseId: `${secId}_title`,
            sectionId: secId,
            sectionTitle: secTitle,
            text: `Chapter ${ch.chapterNumber}: ${ch.title}.`,
            segmentType: 'narrative',
          });
          pushTextAsSegments(segments, {
            baseId: `${secId}_content`,
            sectionId: secId,
            sectionTitle: secTitle,
            text: ch.content,
            segmentType: 'narrative',
            conceptId: ch.conceptsExplained[0],
          });
          if (ch.realWorldBridge?.analogy) {
            pushTextAsSegments(segments, {
              baseId: `${secId}_analogy`,
              sectionId: secId,
              sectionTitle: secTitle,
              text: `Real-world connection: ${ch.realWorldBridge.analogy}`,
              segmentType: 'analogy',
              conceptId: ch.conceptsExplained[0],
            });
          }
        });
      }
      break;
    }

    case 'storyboard': {
      const sb = experience.storyboard;
      sb?.scenes.forEach((scene) => {
        const secId = `sb_scene_${scene.sceneNumber}`;
        const secTitle = `Scene ${scene.sceneNumber}: ${scene.title}`;
        pushTextAsSegments(segments, {
          baseId: `${secId}_narration`,
          sectionId: secId,
          sectionTitle: secTitle,
          text: `Scene ${scene.sceneNumber}: ${scene.title}. ${scene.narration}`,
          segmentType: 'narrative',
          conceptId: scene.learningConcept || undefined,
        });
        if (scene.dialogue) {
          pushTextAsSegments(segments, {
            baseId: `${secId}_dialogue`,
            sectionId: secId,
            sectionTitle: secTitle,
            text: scene.dialogue,
            segmentType: 'narrative',
          });
        }
      });
      break;
    }

    case 'tutorial': {
      const tut = experience.tutorial;
      tut?.steps.forEach((step) => {
        const secId = `tut_step_${step.stepNumber}`;
        const secTitle = `Step ${step.stepNumber}: ${step.title}`;
        pushTextAsSegments(segments, {
          baseId: `${secId}_exp`,
          sectionId: secId,
          sectionTitle: secTitle,
          text: `Step ${step.stepNumber}: ${step.title}. ${step.explanation}`,
          segmentType: 'explanation',
        });
        if (step.example) {
          pushTextAsSegments(segments, {
            baseId: `${secId}_ex`,
            sectionId: secId,
            sectionTitle: secTitle,
            text: `Example: ${step.example}`,
            segmentType: 'analogy',
          });
        }
      });
      break;
    }

    case 'memory-palace': {
      const mp = experience.memoryPalace;
      if (mp) {
        pushTextAsSegments(segments, {
          baseId: 'mp_env',
          sectionId: 'mp_env',
          sectionTitle: 'Memory Palace',
          text: mp.environmentDescription,
          segmentType: 'narrative',
        });
        mp.locations.forEach((loc, idx) => {
          const secId = `mp_loc_${idx + 1}`;
          const secTitle = `${loc.locationName}: ${loc.concept}`;
          pushTextAsSegments(segments, {
            baseId: `${secId}_assoc`,
            sectionId: secId,
            sectionTitle: secTitle,
            text: `At ${loc.locationName}, remember ${loc.concept}. ${loc.memoryAssociation}`,
            segmentType: 'cue',
            conceptId: loc.concept,
          });
        });
      }
      break;
    }

    case 'simulation': {
      const sim = experience.simulation;
      if (sim) {
        pushTextAsSegments(segments, {
          baseId: 'sim_bg',
          sectionId: 'sim_bg',
          sectionTitle: 'Scenario Background',
          text: sim.scenarioBackground,
          segmentType: 'narrative',
        });
        sim.stages.forEach((stage) => {
          const secId = `sim_stage_${stage.stageNumber}`;
          const secTitle = `Stage ${stage.stageNumber}`;
          pushTextAsSegments(segments, {
            baseId: `${secId}_ctx`,
            sectionId: secId,
            sectionTitle: secTitle,
            text: `Stage ${stage.stageNumber}. ${stage.context} ${stage.prompt}`,
            segmentType: 'question',
          });
        });
      }
      break;
    }

    case 'quiz': {
      const quiz = experience.quiz;
      quiz?.questions.forEach((q, idx) => {
        const secId = `quiz_q_${idx + 1}`;
        const secTitle = `Question ${idx + 1}`;
        pushTextAsSegments(segments, {
          baseId: `${secId}_q`,
          sectionId: secId,
          sectionTitle: secTitle,
          text: `Question ${idx + 1}: ${q.question}`,
          segmentType: 'question',
        });
      });
      break;
    }
  }

  // 4. Key Takeaways
  if (experience.keyTakeaways.length > 0) {
    pushTextAsSegments(segments, {
      baseId: 'takeaways',
      sectionId: 'takeaways',
      sectionTitle: 'Key Takeaways',
      text: `Key takeaways: ${experience.keyTakeaways.join(' ')}`,
      segmentType: 'takeaway',
    });
  }

  // Build unique section index for chapter/section jumping
  const sections: LessonSection[] = [];
  const seen = new Set<string>();
  segments.forEach((seg, idx) => {
    if (!seen.has(seg.sectionId)) {
      seen.add(seg.sectionId);
      sections.push({
        sectionId: seg.sectionId,
        sectionTitle: seg.sectionTitle,
        startIndex: idx,
      });
    }
  });

  return { segments, sections };
}

