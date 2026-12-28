import { backupDatabase, deleteOldBackups } from './backup';
import { settings, saveSettings } from './settings';

let jobs: Bun.CronJob[] = [];

/** "24:00, 5:30" to cron expressions; 24:00 is midnight. */
export function parseBackupHours(text: string): string[] {
    return text.split(',').filter(time => time.trim()).map(time => {
        const [, hour, minute] = time.trim().match(/^(\d{1,2}):(\d{2})$/) ?? [];
        if (!hour || Number(hour) > 24 || Number(minute) > 59) {
            throw new Error(`"${time.trim()}" is not an hour like 5:00`);
        }

        return `${Number(minute)} ${Number(hour) % 24} * * *`;
    });
}

async function runScheduledBackup() {
    try {
        console.log(`${new Date().toLocaleString()} Backup started`);
        await backupDatabase();
        await deleteOldBackups(Number(settings.maxBackupFiles));
        console.log(`${new Date().toLocaleString()} Backup completed`);
    } catch (error) {
        console.error('Error in the scheduled backup', error);
        await saveSettings({ latestIntervalError: error instanceof Error ? error.message : String(error) });
    }
}

/** Call it after the settings change. */
export function updateSchedule() {
    jobs.forEach(job => job.stop());
    jobs = [];

    if (!settings.backupON) {
        console.log('Scheduled backup is off');
        return;
    }

    try {
        jobs = parseBackupHours(settings.backupIntervalHours).map(cron => Bun.cron(cron, runScheduledBackup));
        console.log(`Scheduled backup every day at ${settings.backupIntervalHours}`);
    } catch (error) {
        console.error('The backup hours are not valid', error);
    }
}
