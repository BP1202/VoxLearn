import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  CreateSpaceAppSpecSchema,
  type AppRecord,
  type CreateSpaceAppSpec,
  type SavedAppRecord,
  type TestRunReport,
} from '../types/appSpec';

const DB_NAME = 'createspace_ai_db';
const DB_VERSION = 1;

interface CreateSpaceDBSchema extends DBSchema {
  apps: {
    key: string;
    value: SavedAppRecord;
    indexes: {
      'by-updated': number;
      'by-category': string;
    };
  };
  app_records: {
    key: string;
    value: AppRecord;
    indexes: {
      'by-app': string;
      'by-app-entity': [string, string];
    };
  };
  test_runs: {
    key: string;
    value: TestRunReport;
  };
}

let dbPromise: Promise<IDBPDatabase<CreateSpaceDBSchema>> | null = null;

export function getCreateSpaceDB(): Promise<IDBPDatabase<CreateSpaceDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<CreateSpaceDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('apps')) {
          const appsStore = db.createObjectStore('apps', { keyPath: 'id' });
          appsStore.createIndex('by-updated', 'updatedAt');
          appsStore.createIndex('by-category', 'spec.meta.category');
        }
        if (!db.objectStoreNames.contains('app_records')) {
          const recordsStore = db.createObjectStore('app_records', {
            keyPath: 'id',
          });
          recordsStore.createIndex('by-app', 'appId');
          recordsStore.createIndex('by-app-entity', ['appId', 'entityId']);
        }
        if (!db.objectStoreNames.contains('test_runs')) {
          db.createObjectStore('test_runs', { keyPath: 'appId' });
        }
      },
    });
  }
  return dbPromise;
}

export function generateAppUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'cs_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
}

export async function saveApp(
  spec: CreateSpaceAppSpec,
  actualSource: SavedAppRecord['actualSource'],
  prompt?: string
): Promise<SavedAppRecord> {
  const db = await getCreateSpaceDB();
  const existing = await db.get('apps', spec.id);
  const now = Date.now();

  const record: SavedAppRecord = {
    id: spec.id,
    spec: {
      ...spec,
      meta: {
        ...spec.meta,
        createdAt: existing?.createdAt ?? spec.meta.createdAt ?? now,
        updatedAt: now,
      },
    },
    actualSource,
    prompt: prompt ?? existing?.prompt,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  await db.put('apps', record);
  return record;
}

export async function getAllApps(): Promise<SavedAppRecord[]> {
  try {
    const db = await getCreateSpaceDB();
    const list = await db.getAllFromIndex('apps', 'by-updated');
    return list.reverse();
  } catch (err) {
    console.error('[CreateSpace Storage] Failed to load apps:', err);
    return [];
  }
}

export async function getAppById(
  id: string
): Promise<SavedAppRecord | undefined> {
  try {
    const db = await getCreateSpaceDB();
    return await db.get('apps', id);
  } catch (err) {
    console.error(`[CreateSpace Storage] Failed to load app ${id}:`, err);
    return undefined;
  }
}

export async function deleteApp(id: string): Promise<void> {
  const db = await getCreateSpaceDB();
  const tx = db.transaction(['apps', 'app_records', 'test_runs'], 'readwrite');
  await tx.objectStore('apps').delete(id);
  await tx.objectStore('test_runs').delete(id);

  const recordsIndex = tx.objectStore('app_records').index('by-app');
  let cursor = await recordsIndex.openCursor(id);
  while (cursor) {
    await cursor.delete();
    cursor = await cursor.continue();
  }
  await tx.done;
}

export async function getAppRecords(appId: string): Promise<AppRecord[]> {
  try {
    const db = await getCreateSpaceDB();
    const records = await db
      .transaction('app_records', 'readonly')
      .store.index('by-app')
      .getAll(appId);
    return records.sort((a, b) => b.createdAt - a.createdAt);
  } catch (err) {
    console.error(`[CreateSpace Storage] Failed to load records for ${appId}:`, err);
    return [];
  }
}

export async function saveAppRecord(
  appId: string,
  entityId: string,
  data: Record<string, string | number | boolean>,
  recordId?: string
): Promise<AppRecord> {
  const db = await getCreateSpaceDB();
  const now = Date.now();
  const id = recordId ?? generateAppUUID();
  const existing = recordId ? await db.get('app_records', recordId) : undefined;

  const rec: AppRecord = {
    id,
    appId,
    entityId,
    data,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  await db.put('app_records', rec);
  return rec;
}

export async function deleteAppRecord(recordId: string): Promise<void> {
  const db = await getCreateSpaceDB();
  await db.delete('app_records', recordId);
}

export async function saveTestRun(report: TestRunReport): Promise<void> {
  const db = await getCreateSpaceDB();
  await db.put('test_runs', report);
}

export async function getTestRun(
  appId: string
): Promise<TestRunReport | undefined> {
  try {
    const db = await getCreateSpaceDB();
    return await db.get('test_runs', appId);
  } catch {
    return undefined;
  }
}

/**
 * Renames a saved app while preserving its ID and all stored user records.
 */
export async function renameApp(
  appId: string,
  newName: string
): Promise<SavedAppRecord> {
  const cleanName = newName.trim();
  if (cleanName.length < 2) {
    throw new Error('App name must be at least 2 characters.');
  }

  const existing = await getAppById(appId);
  if (!existing) {
    throw new Error('App not found in local storage.');
  }

  const updatedSpec: CreateSpaceAppSpec = {
    ...existing.spec,
    meta: {
      ...existing.spec.meta,
      name: cleanName,
      updatedAt: Date.now(),
    },
  };

  return saveApp(updatedSpec, existing.actualSource, existing.prompt);
}

/**
 * Duplicates a saved app with a new ID, optionally copying all stored records.
 */
export async function duplicateApp(
  appId: string,
  includeRecords = true
): Promise<SavedAppRecord> {
  const existing = await getAppById(appId);
  if (!existing) {
    throw new Error('Original app not found in local storage.');
  }

  const newId = generateAppUUID();
  const now = Date.now();
  const clonedSpec: CreateSpaceAppSpec = {
    ...existing.spec,
    id: newId,
    meta: {
      ...existing.spec.meta,
      name: `${existing.spec.meta.name} (Copy)`,
      createdAt: now,
      updatedAt: now,
    },
  };

  const savedClone = await saveApp(
    clonedSpec,
    existing.actualSource,
    existing.prompt
  );

  if (includeRecords) {
    const origRecords = await getAppRecords(appId);
    const db = await getCreateSpaceDB();
    const tx = db.transaction('app_records', 'readwrite');
    for (const rec of origRecords) {
      await tx.store.put({
        ...rec,
        id: generateAppUUID(),
        appId: newId,
      });
    }
    await tx.done;
  }

  return savedClone;
}

export function exportAppPackageJson(spec: CreateSpaceAppSpec): string {
  return JSON.stringify(
    {
      format: 'createspace-app-package',
      specVersion: '1.0',
      exportedAt: Date.now(),
      spec,
    },
    null,
    2
  );
}

export function parseImportedAppPackage(rawJson: string): CreateSpaceAppSpec {
  const parsed: unknown = JSON.parse(rawJson);
  const candidate =
    parsed &&
    typeof parsed === 'object' &&
    'spec' in parsed &&
    (parsed as { spec: unknown }).spec
      ? (parsed as { spec: unknown }).spec
      : parsed;

  const validated = CreateSpaceAppSpecSchema.parse(candidate);
  return {
    ...validated,
    id: generateAppUUID(),
    meta: {
      ...validated.meta,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
  };
}

