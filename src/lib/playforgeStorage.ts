import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { SavedPlayForgeGame } from '../types/playforgeSpec';

const DB_NAME = 'createspace_playforge_db';
const DB_VERSION = 1;

interface PlayForgeDBSchema extends DBSchema {
  games: {
    key: string;
    value: SavedPlayForgeGame;
    indexes: {
      'by-updated': number;
    };
  };
}

let dbPromise: Promise<IDBPDatabase<PlayForgeDBSchema>> | null = null;

function getPlayForgeDB(): Promise<IDBPDatabase<PlayForgeDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<PlayForgeDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('games')) {
          const store = db.createObjectStore('games', { keyPath: 'id' });
          store.createIndex('by-updated', 'updatedAt');
        }
      },
    });
  }
  return dbPromise;
}

export async function savePlayForgeGame(game: SavedPlayForgeGame): Promise<void> {
  const db = await getPlayForgeDB();
  await db.put('games', game);
}

export async function getAllPlayForgeGames(): Promise<SavedPlayForgeGame[]> {
  try {
    const db = await getPlayForgeDB();
    const list = await db.getAllFromIndex('games', 'by-updated');
    return list.reverse();
  } catch (err) {
    console.error('[PlayForge Storage] Failed to load games:', err);
    return [];
  }
}

export async function deletePlayForgeGame(id: string): Promise<void> {
  const db = await getPlayForgeDB();
  await db.delete('games', id);
}

