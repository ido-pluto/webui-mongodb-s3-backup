import { afterAll, beforeEach, expect, mock, test } from 'bun:test';
import type { StoredFile } from '../src/server/s3';

process.env.WEBSITE_PASSWORD ||= 'test';

let files: StoredFile[] = [];
const deleted: string[] = [];
mock.module('../src/server/s3', () => ({
    listFiles: async () => files,
    deleteFile: async (key: string) => deleted.push(key),
}));
const { deleteOldBackups } = await import('../src/server/backup');

const toFile = (key: string) => ({ key, size: 1, lastModified: '' });

beforeEach(() => {
    files = ['mongodb-backup-3', 'photo.png', 'mongodb-backup-2', 'mongodb-backup-1'].map(toFile);
    deleted.length = 0;
});

afterAll(() => mock.restore());

test('only the oldest backups are deleted, never other files', async () => {
    await deleteOldBackups(1);
    expect(deleted).toEqual(['mongodb-backup-2', 'mongodb-backup-1']);
});

test('without a valid limit nothing is deleted', async () => {
    for (const limit of [0, -1, NaN]) {
        await deleteOldBackups(limit);
    }

    expect(deleted).toEqual([]);
});
