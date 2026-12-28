import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { $ } from 'bun';
import { STORAGE_PATH } from '../config';
import { deleteFile, downloadFile, listFiles, uploadFile } from './s3';
import { settings } from './settings';

const BACKUP_PREFIX = 'mongodb-backup-';
const TEMP_FOLDER = path.join(STORAGE_PATH, 'db-temp');

let runningTask = '';

export const getRunningTask = () => runningTask;

/** One backup or restore at a time, with an empty folder that is deleted at the end. */
async function runTask(name: string, task: () => Promise<string>): Promise<string> {
    if (runningTask) {
        throw new Error(`${runningTask} is already in progress`);
    }

    runningTask = name;
    try {
        await rm(TEMP_FOLDER, { recursive: true, force: true });
        await mkdir(TEMP_FOLDER, { recursive: true });
        return await task();
    } finally {
        await rm(TEMP_FOLDER, { recursive: true, force: true });
        runningTask = '';
    }
}

/** The tools write their whole report to stderr, also when they succeed. */
async function getReport(command: $.ShellPromise): Promise<string> {
    const { exitCode, stderr } = await command.quiet().nothrow();
    if (exitCode !== 0) {
        throw new Error(stderr.toString());
    }

    return stderr.toString();
}

export function backupDatabase(): Promise<string> {
    return runTask('Backup', async () => {
        const archive = path.join(TEMP_FOLDER, 'backup.archive.gz');
        const report = await getReport($`mongodump --uri=${settings.mongoAdminConnectionString} --archive=${archive} --gzip`);

        const date = new Date().toISOString().replaceAll(':', '_');
        await uploadFile(archive, `${BACKUP_PREFIX}${date}.archive.gz`);
        return report;
    });
}

/** The whole file is downloaded before the database is touched, because `--drop` deletes the current data. */
export function restoreDatabase(key: string): Promise<string> {
    return runTask('Restore', async () => {
        const uri = settings.mongoAdminConnectionString;
        const file = path.join(TEMP_FOLDER, 'download');
        await downloadFile(key, file);

        const isOldBackup = key.endsWith('.zip');
        if (!isOldBackup) {
            return getReport($`mongorestore --uri=${uri} --archive=${file} --gzip --drop`);
        }

        const folder = path.join(TEMP_FOLDER, 'dump');
        await getReport($`unzip -q ${file} -d ${folder}`);
        return getReport($`mongorestore --uri=${uri} --dir=${folder} --drop`);
    });
}

/** Only files this tool made: the bucket can hold other things. */
export async function deleteOldBackups(keep: number) {
    if (!(keep > 0)) {
        return;
    }

    const backups = (await listFiles()).filter(file => file.key.startsWith(BACKUP_PREFIX));
    for (const { key } of backups.slice(keep)) {
        await deleteFile(key);
    }
}
