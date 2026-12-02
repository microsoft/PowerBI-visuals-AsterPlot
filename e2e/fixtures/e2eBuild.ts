import JSZip from 'jszip';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { repoRoot } from '../config';

export interface E2EBuild {
    file: string;
    version: string;
    displayName: string;
}

const originalGuid = 'AsterPlot1443303142064';
const e2eGuid = 'AsterPlotE2E1443303142064';

function newestMtime(target: string): number {
    const stat = statSync(target);
    if (!stat.isDirectory()) {
        return stat.mtimeMs;
    }
    return Math.max(0, ...readdirSync(target).map((name) => newestMtime(path.join(target, name))));
}

// The service resolves a .pbiviz whose GUID matches a published AppSource visual to the AppSource build and
// silently ignores the imported file, so the build under test is re-GUIDed (code is untouched).
export async function prepareE2EBuild(): Promise<E2EBuild> {
    const pbiviz = JSON.parse(readFileSync(path.join(repoRoot, 'pbiviz.json'), 'utf8')).visual;
    const source = path.join(repoRoot, 'dist', `${pbiviz.guid}.${pbiviz.version}.pbiviz`);
    if (!existsSync(source)) {
        throw new Error(`Missing ${source}. Run "npm run package" first.`);
    }
    const sourceMtime = statSync(source).mtimeMs;
    const inputs = ['src', 'style', 'stringResources', 'capabilities.json', 'pbiviz.json'].map((p) => path.join(repoRoot, p));
    if (inputs.some((input) => newestMtime(input) > sourceMtime)) {
        throw new Error('dist/*.pbiviz is older than the sources. Run "npm run package" first.');
    }

    const sourceName: string = pbiviz.displayName;
    // "Aster Plot 1.8.3.0" becomes "Aster Plot E2E 1.8.3.0".
    const displayName = sourceName.includes(pbiviz.version) ? sourceName.replace(pbiviz.version, `E2E ${pbiviz.version}`) : `${sourceName} E2E`;
    const outDir = path.join(repoRoot, 'e2e', 'artifacts');
    const file = path.join(outDir, `${e2eGuid}.${pbiviz.version}.pbiviz`);

    const zip = await JSZip.loadAsync(readFileSync(source));
    const out = new JSZip();
    let guidFound = false;
    let nameFound = false;
    for (const entry of Object.values(zip.files)) {
        if (entry.dir) {
            continue;
        }
        const original = await entry.async('string');
        guidFound ||= original.includes(originalGuid);
        nameFound ||= original.includes(sourceName);
        const text = original
            .split(originalGuid).join(e2eGuid)
            .split(sourceName).join(displayName);
        out.file(entry.name.split(originalGuid).join(e2eGuid), text);
    }
    if (!guidFound || !nameFound) {
        throw new Error(`The package does not contain the GUID "${originalGuid}" and the display name "${sourceName}" from pbiviz.json; update e2eBuild.ts.`);
    }
    mkdirSync(outDir, { recursive: true });
    writeFileSync(file, await out.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
    return { file, version: pbiviz.version, displayName };
}
