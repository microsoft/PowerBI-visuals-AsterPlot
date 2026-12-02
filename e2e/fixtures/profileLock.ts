import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Two runs must not drive the same signed-in browser at once. The lock lives in %TEMP%, next to the browser profile.
const lockFile = path.join(os.tmpdir(), 'aster-e2e-browser.lock');

function isAlive(pid: number): boolean {
    try {
        process.kill(pid, 0);
        return true;
    } catch {
        return false;
    }
}

function readOwner(): number | undefined {
    try {
        return Number(readFileSync(lockFile, 'utf8')) || undefined;
    } catch {
        return undefined;
    }
}

export function ownsLock(): boolean {
    return readOwner() === process.pid;
}

export default async function globalSetup(): Promise<void> {
    try {
        // 'wx' fails if the file exists, so only one run can create the lock.
        writeFileSync(lockFile, String(process.pid), { flag: 'wx' });
    } catch {
        const owner = readOwner();
        if (owner && isAlive(owner)) {
            throw new Error(`Another E2E run (pid ${owner}) is using the test browser. Wait for it to finish.`);
        }
        // The owner is gone: the lock is stale.
        rmSync(lockFile, { force: true });
        writeFileSync(lockFile, String(process.pid), { flag: 'wx' });
    }
}

export function releaseLock(): void {
    if (ownsLock()) {
        rmSync(lockFile, { force: true });
    }
}
