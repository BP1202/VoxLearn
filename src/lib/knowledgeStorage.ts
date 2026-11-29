import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { DocumentChunk, KnowledgeSource } from '../types/knowledgeSpec';

const DB_NAME = 'createspace_knowledge_db';
const DB_VERSION = 1;

interface KnowledgeDBSchema extends DBSchema {
  sources: {
    key: string;
    value: KnowledgeSource;
    indexes: {
      'by-added': number;
    };
  };
  chunks: {
    key: string;
    value: DocumentChunk;
    indexes: {
      'by-source': string;
    };
  };
}

let dbPromise: Promise<IDBPDatabase<KnowledgeDBSchema>> | null = null;

function getKnowledgeDB(): Promise<IDBPDatabase<KnowledgeDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<KnowledgeDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('sources')) {
          const s = db.createObjectStore('sources', { keyPath: 'id' });
          s.createIndex('by-added', 'addedAt');
        }
        if (!db.objectStoreNames.contains('chunks')) {
          const c = db.createObjectStore('chunks', { keyPath: 'chunkId' });
          c.createIndex('by-source', 'sourceId');
        }
      },
    });
  }
  return dbPromise;
}

export async function saveKnowledgeSource(
  source: KnowledgeSource,
  chunks: DocumentChunk[]
): Promise<void> {
  const db = await getKnowledgeDB();
  const tx = db.transaction(['sources', 'chunks'], 'readwrite');
  await tx.objectStore('sources').put(source);
  const chunkStore = tx.objectStore('chunks');
  for (const ch of chunks) {
    await chunkStore.put(ch);
  }
  await tx.done;
}

export async function getAllKnowledgeSources(): Promise<KnowledgeSource[]> {
  try {
    const db = await getKnowledgeDB();
    const list = await db.getAllFromIndex('sources', 'by-added');
    return list.reverse();
  } catch (err) {
    console.error('[Knowledge Storage] Failed to load sources:', err);
    return [];
  }
}

export async function getChunksForSources(
  sourceIds: string[]
): Promise<DocumentChunk[]> {
  try {
    const db = await getKnowledgeDB();
    const index = db.transaction('chunks', 'readonly').store.index('by-source');
    const results: DocumentChunk[] = [];
    for (const id of sourceIds) {
      const rows = await index.getAll(id);
      results.push(...rows);
    }
    return results;
  } catch (err) {
    console.error('[Knowledge Storage] Failed to load chunks:', err);
    return [];
  }
}

export async function deleteKnowledgeSource(sourceId: string): Promise<void> {
  const db = await getKnowledgeDB();
  const tx = db.transaction(['sources', 'chunks'], 'readwrite');
  await tx.objectStore('sources').delete(sourceId);
  const index = tx.objectStore('chunks').index('by-source');
  let cursor = await index.openCursor(sourceId);
  while (cursor) {
    await cursor.delete();
    cursor = await cursor.continue();
  }
  await tx.done;
}

