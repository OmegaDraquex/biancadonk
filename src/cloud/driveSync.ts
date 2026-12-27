import {
  exportCloudSnapshot,
  getCloudSyncMeta,
  getLocalProgressRev,
  markCloudSynced,
} from '@/db/repositories';
import { getStoredGoogleSession, getValidAccessToken } from './googleAuth';
import { parseCloudSnapshot, type CloudSaveSnapshot } from './snapshot';

const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';
const SAVE_FILENAME = 'biancadonk-save-v1.json';
const BACKGROUND_THROTTLE_MS = 30_000;

let syncInFlight = false;
let lastBackgroundAttemptMs = 0;

async function findSaveFileId(accessToken: string): Promise<string | null> {
  const q = encodeURIComponent(`name='${SAVE_FILENAME}' and trashed=false`);
  const url = `${DRIVE_FILES_URL}?spaces=appDataFolder&q=${q}&fields=files(id,name,modifiedTime)&pageSize=5`;
  const resp = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!resp.ok) {
    throw new Error(`Drive lookup failed (${resp.status})`);
  }
  const json = (await resp.json()) as { files?: Array<{ id: string }> };
  return json.files && json.files.length > 0 ? json.files[0].id : null;
}

export async function fetchCloudSave(): Promise<{ fileId: string; snapshot: CloudSaveSnapshot } | null> {
  const accessToken = await getValidAccessToken();
  if (!accessToken) {
    throw new Error('Google session expired — tap Reconnect');
  }
  const fileId = await findSaveFileId(accessToken);
  if (!fileId) return null;

  const resp = await fetch(`${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!resp.ok) {
    throw new Error(`Drive download failed (${resp.status})`);
  }

  const raw = (await resp.json()) as unknown;
  const snapshot = parseCloudSnapshot(raw);
  if (!snapshot) {
    throw new Error('Cloud backup file is unreadable or incompatible');
  }
  return { fileId, snapshot };
}

export async function uploadCloudSave(appVersion: string): Promise<{ fileId: string; savedAt: number }> {
  const accessToken = await getValidAccessToken();
  if (!accessToken) {
    throw new Error('Google session expired — tap Reconnect');
  }

  const localRev = getLocalProgressRev();
  const snapshot = exportCloudSnapshot(appVersion);
  const bodyJson = JSON.stringify(snapshot);
  const existingId = await findSaveFileId(accessToken);

  let fileId: string;
  if (existingId) {
    const resp = await fetch(
      `${DRIVE_UPLOAD_URL}/${encodeURIComponent(existingId)}?uploadType=media`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: bodyJson,
      }
    );
    if (!resp.ok) {
      throw new Error(`Drive update failed (${resp.status})`);
    }
    const json = (await resp.json()) as { id?: string };
    fileId = json.id ?? existingId;
  } else {
    const boundary = `bdonk_${Date.now()}`;
    const metadata = JSON.stringify({
      name: SAVE_FILENAME,
      parents: ['appDataFolder'],
      mimeType: 'application/json',
    });
    const multipartBody =
      `--${boundary}\r\n` +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      `${metadata}\r\n` +
      `--${boundary}\r\n` +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      `${bodyJson}\r\n` +
      `--${boundary}--`;

    const resp = await fetch(`${DRIVE_UPLOAD_URL}?uploadType=multipart&fields=id`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    });
    if (!resp.ok) {
      throw new Error(`Drive upload failed (${resp.status})`);
    }
    const json = (await resp.json()) as { id?: string };
    if (!json.id) {
      throw new Error('Drive upload did not return a file ID');
    }
    fileId = json.id;
  }

  markCloudSynced(localRev, snapshot.savedAt);
  return { fileId, savedAt: snapshot.savedAt };
}

/**
 * Silent, throttled background auto-backup.
 * Only uploads when signed in, token is healthy, and local progress changed since last sync.
 */
export async function syncOnBackgroundIfDirty(appVersion: string): Promise<boolean> {
  if (syncInFlight) return false;
  const now = Date.now();
  if (now - lastBackgroundAttemptMs < BACKGROUND_THROTTLE_MS) return false;

  try {
    const session = await getStoredGoogleSession();
    if (!session || session.needsReconnect) return false;

    const localRev = getLocalProgressRev();
    const { lastSyncedRev } = getCloudSyncMeta();
    if (localRev <= lastSyncedRev) return false;

    syncInFlight = true;
    lastBackgroundAttemptMs = now;
    await uploadCloudSave(appVersion);
    return true;
  } catch {
    return false;
  } finally {
    syncInFlight = false;
  }
}
