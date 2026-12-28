const SIZE_UNITS = ['B', 'kB', 'MB', 'GB', 'TB'];
const TIME_UNITS = [['year', 31_536_000], ['month', 2_592_000], ['week', 604_800], ['day', 86_400], ['hour', 3600], ['minute', 60]] as const;
const relativeTime = new Intl.RelativeTimeFormat('en');

export function formatSize(bytes: number): string {
    let unit = 0;
    while (bytes >= 1000 && unit < SIZE_UNITS.length - 1) {
        bytes /= 1000;
        unit++;
    }

    return `${Number(bytes.toPrecision(3))} ${SIZE_UNITS[unit]}`;
}

export function formatTimeAgo(date: string, now = Date.now()): string {
    const seconds = (now - Date.parse(date)) / 1000;
    for (const [unit, length] of TIME_UNITS) {
        if (seconds >= length) {
            return relativeTime.format(-Math.floor(seconds / length), unit);
        }
    }

    return 'just now';
}
