import { expect, test } from 'bun:test';

process.env.WEBSITE_PASSWORD ||= 'test';
const { parseBackupHours } = await import('../src/server/schedule');

test('backup hours become cron expressions', () => {
    expect(parseBackupHours('24:00, 5:30')).toEqual(['0 0 * * *', '30 5 * * *']);
    expect(parseBackupHours('')).toEqual([]);
});

test('a time that does not exist is refused', () => {
    for (const time of ['25:00', '5:60', '5', 'noon']) {
        expect(() => parseBackupHours(time)).toThrow('is not an hour');
    }
});
