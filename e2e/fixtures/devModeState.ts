import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

// Marks that this run switched Developer mode on, so the teardown project only turns it off when it was off before.
const flagFile = path.resolve(__dirname, '..', 'artifacts', 'devmode-was-off.flag');

export function rememberDevModeWasOff(): void {
    mkdirSync(path.dirname(flagFile), { recursive: true });
    writeFileSync(flagFile, new Date().toISOString());
}

export function devModeWasOff(): boolean {
    return existsSync(flagFile);
}

export function forgetDevModeState(): void {
    rmSync(flagFile, { force: true });
}
