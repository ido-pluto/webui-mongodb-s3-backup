import { mkdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { DEFAULT_CONNECTION_STRING, STORAGE_PATH } from '../config';

const DEFAULT_SETTINGS = {
    mongoAdminConnectionString: DEFAULT_CONNECTION_STRING,
    backupIntervalHours: '',
    latestIntervalError: '',
    backupON: false,
    maxBackupFiles: 10,
    s3Backup: {
        accessKeyId: '',
        secretAccessKey: '',
        bucket: '',
        region: '',
        endpoint: '',
    },
};

const filePath = path.join(STORAGE_PATH, 'db.json');
const file = Bun.file(filePath);
const saved = (await file.exists()) ? await file.json() : {};

export const settings: typeof DEFAULT_SETTINGS = { ...DEFAULT_SETTINGS, ...saved };
settings.mongoAdminConnectionString ||= DEFAULT_CONNECTION_STRING;

export async function saveSettings(changes: Partial<typeof DEFAULT_SETTINGS>) {
    Object.assign(settings, changes);

    // Written aside and renamed, so a crash in the middle cannot leave half a file.
    const temporary = `${filePath}.tmp`;
    await mkdir(STORAGE_PATH, { recursive: true });
    await writeFile(temporary, JSON.stringify(settings, null, 2), { mode: 0o600 });
    await rename(temporary, filePath);
}
