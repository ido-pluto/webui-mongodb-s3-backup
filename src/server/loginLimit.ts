const MAX_FAILURES = 20;
const WINDOW_MS = 15 * 60 * 1000;

let failures: number[] = [];

/**
 * One count for all visitors: there is one password, and a visitor's address can be forged when no proxy is in front.
 * People who are already logged in are not affected.
 */
export function isLoginBlocked(now = Date.now()): boolean {
    failures = failures.filter(time => now - time < WINDOW_MS);
    return failures.length >= MAX_FAILURES;
}

export function countLoginFailure(now = Date.now()) {
    failures.push(now);
}
