import { expect, test } from 'bun:test';
import { countLoginFailure, isLoginBlocked } from '../src/server/loginLimit';

test('blocked after 20 failures, and open again 15 minutes later', () => {
    const now = Date.now();
    for (let i = 0; i < 20; i++) {
        expect(isLoginBlocked(now)).toBe(false);
        countLoginFailure(now);
    }

    expect(isLoginBlocked(now)).toBe(true);
    expect(isLoginBlocked(now + 15 * 60 * 1000)).toBe(false);
});
