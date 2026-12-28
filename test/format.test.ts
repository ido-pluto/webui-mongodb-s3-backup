import { expect, test } from 'bun:test';
import { formatSize, formatTimeAgo } from '../src/utils/format';

test('sizes', () => {
    expect([0, 999, 1337, 5_000_000, 2.5e13].map(formatSize)).toEqual(['0 B', '999 B', '1.34 kB', '5 MB', '25 TB']);
});

test('time ago', () => {
    const now = Date.parse('2026-01-10T12:00:00Z');
    expect(formatTimeAgo('2026-01-10T11:59:30Z', now)).toBe('just now');
    expect(formatTimeAgo('2026-01-10T11:00:00Z', now)).toBe('1 hour ago');
    expect(formatTimeAgo('2025-12-31T12:00:00Z', now)).toBe('1 week ago');
});
