import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { LearningPack, GenerationResult, GenerationConfig } from '../types';

const DB_NAME = 'storycraft_ai_db';
const DB_VERSION = 2;
const STORE_NAME = 'learning_packs';
const VOCAB_STORE_NAME = 'vocabulary_items';
const NOTES_STORE_NAME = 'lesson_notes';

export interface SavedVocabularyItem {
  id: string;
  lessonKey: string;
  word: string;
  simpleDefinition: string;
  lessonContext: string;
  whyItMatters: string;
  language: string;
  createdAt: number;
}

export interface LessonNote {
  id: string;
  lessonKey: string;
  sectionTitle?: string;
  text: string;
  createdAt: number;
  updatedAt: number;
}

interface StoryCraftDBSchema extends DBSchema {
  learning_packs: {
    key: string;
    value: LearningPack;
    indexes: {
      'by-mode': string;
      'by-created': number;
      'by-topic': string;
    };
  };
  vocabulary_items: {
    key: string;
    value: SavedVocabularyItem;
    indexes: {
      'by-lesson': string;
      'by-created': number;
    };
  };
  lesson_notes: {
    key: string;
    value: LessonNote;
    indexes: {
      'by-lesson': string;
      'by-updated': number;
    };
  };
}

let dbPromise: Promise<IDBPDatabase<StoryCraftDBSchema>> | null = null;

/**
 * Returns or initializes the local IndexedDB database.
 * Safely upgrades from v1 -> v2 without touching existing learning_packs.
 */
export function getDB(): Promise<IDBPDatabase<StoryCraftDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<StoryCraftDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, {
            keyPath: 'id',
          });
          store.createIndex('by-mode', 'mode');
          store.createIndex('by-created', 'createdAt');
          store.createIndex('by-topic', 'topic');
        }
        if (!db.objectStoreNames.contains(VOCAB_STORE_NAME)) {
          const vocabStore = db.createObjectStore(VOCAB_STORE_NAME, {
            keyPath: 'id',
          });
          vocabStore.createIndex('by-lesson', 'lessonKey');
          vocabStore.createIndex('by-created', 'createdAt');
        }
        if (!db.objectStoreNames.contains(NOTES_STORE_NAME)) {
          const notesStore = db.createObjectStore(NOTES_STORE_NAME, {
            keyPath: 'id',
          });
          notesStore.createIndex('by-lesson', 'lessonKey');
          notesStore.createIndex('by-updated', 'updatedAt');
        }
      },
    });
  }
  return dbPromise;
}

/**
 * Helper to generate a unique client-side UUID.
 */
export function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'pack_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
}

/**
 * Saves or updates a learning pack in local IndexedDB.
 */
export async function saveLearningPack(pack: LearningPack): Promise<string> {
  const db = await getDB();
  await db.put(STORE_NAME, pack);
  return pack.id;
}

/**
 * Retrieves all saved learning packs from local IndexedDB, ordered by newest first.
 */
export async function getAllLearningPacks(): Promise<LearningPack[]> {
  try {
    const db = await getDB();
    const packs = await db.getAllFromIndex(STORE_NAME, 'by-created');
    // Return newest first
    return packs.reverse();
  } catch (err) {
    console.error('[StoryCraft Storage] Failed to load learning packs:', err);
    return [];
  }
}

/**
 * Retrieves a single learning pack by its ID.
 */
export async function getLearningPackById(id: string): Promise<LearningPack | undefined> {
  try {
    const db = await getDB();
    return await db.get(STORE_NAME, id);
  } catch (err) {
    console.error(`[StoryCraft Storage] Failed to load learning pack ${id}:`, err);
    return undefined;
  }
}

/**
 * Deletes a learning pack by its ID.
 */
export async function deleteLearningPack(id: string): Promise<void> {
  const db = await getDB();
  await db.delete(STORE_NAME, id);
}

/**
 * Creates and formats a LearningPack record from a generation result.
 */
export function createPackFromGeneration(
  genResult: GenerationResult,
  config: GenerationConfig,
  customId?: string
): LearningPack {
  const now = Date.now();
  return {
    id: customId || generateUUID(),
    title: genResult.experience.title,
    topic: config.topic,
    mode: genResult.mode,
    audience: config.audience,
    difficulty: config.difficulty,
    language: config.language,
    createdAt: now,
    updatedAt: now,
    actualSource: genResult.actualSource,
    content: genResult.experience,
  };
}

/**
 * Vocabulary collection CRUD (local IndexedDB)
 */
export async function saveVocabularyItem(item: SavedVocabularyItem): Promise<string> {
  const db = await getDB();
  await db.put(VOCAB_STORE_NAME, item);
  return item.id;
}

export async function getVocabularyItems(lessonKey?: string): Promise<SavedVocabularyItem[]> {
  try {
    const db = await getDB();
    const items = lessonKey
      ? await db.getAllFromIndex(VOCAB_STORE_NAME, 'by-lesson', lessonKey)
      : await db.getAllFromIndex(VOCAB_STORE_NAME, 'by-created');
    return items.sort((a, b) => b.createdAt - a.createdAt);
  } catch (err) {
    console.error('[StoryCraft Storage] Failed to load vocabulary items:', err);
    return [];
  }
}

export async function deleteVocabularyItem(id: string): Promise<void> {
  const db = await getDB();
  await db.delete(VOCAB_STORE_NAME, id);
}

/**
 * Private local Lesson Notes CRUD (local IndexedDB)
 */
export async function saveLessonNote(note: LessonNote): Promise<string> {
  const db = await getDB();
  await db.put(NOTES_STORE_NAME, note);
  return note.id;
}

export async function getLessonNotes(lessonKey: string): Promise<LessonNote[]> {
  try {
    const db = await getDB();
    const notes = await db.getAllFromIndex(NOTES_STORE_NAME, 'by-lesson', lessonKey);
    return notes.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (err) {
    console.error('[StoryCraft Storage] Failed to load lesson notes:', err);
    return [];
  }
}

export async function deleteLessonNote(id: string): Promise<void> {
  const db = await getDB();
  await db.delete(NOTES_STORE_NAME, id);
}

