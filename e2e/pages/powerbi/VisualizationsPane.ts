import { Locator, Page } from '@playwright/test';
import path from 'node:path';

const MAX_IMPORT_ATTEMPTS = 3;
const IMPORT_TIMEOUT_MS = 20_000;

export type ImportOutcome = 'imported' | 'error-dialog' | 'timeout';

export interface ImportAttempt {
    attempt: number;
    outcome: ImportOutcome;
    elapsedMs: number;
    dialogText: string;
    failedRequests: FailedRequest[];
}

// A failed (HTTP >= 400) response seen during an import attempt. URLs are stripped of query strings and identifiers.
export interface FailedRequest {
    url: string;
    status: number;
    statusText: string;
    resourceType: string;
    initiatorType: string;
    initiatorUrl: string;
    contentType: string;
    server: string;
}

function safeUrl(raw: string | undefined): string {
    if (!raw) {
        return '';
    }
    try {
        const url = new URL(raw);
        return `${url.origin}${url.pathname.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<guid>')}`;
    } catch {
        return sanitize(raw);
    }
}

function describeFailure(f: FailedRequest): string {
    return `${f.status} ${path.posix.basename(new URL(f.url).pathname)}`;
}

// Diagnostics are attached to reports, so strip anything identifying: URLs, e-mail addresses, GUIDs, file paths, long tokens.
export function sanitize(text: string): string {
    return text
        .replace(/https?:\/\/\S+/gi, '<url>')
        .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '<email>')
        .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '<guid>')
        .replace(/[a-z]:\\[^\s|]+/gi, '<path>')
        .replace(/\b[A-Za-z0-9_-]{32,}\b/g, '<token>')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 500);
}

export class VisualImportError extends Error {
    constructor(visualName: string, fileName: string, readonly attempts: ImportAttempt[]) {
        super(
            `Visual "${visualName}" (${fileName}) was not imported after ${attempts.length} attempts: ` +
            attempts.map(a => `#${a.attempt} ${a.outcome} after ${a.elapsedMs} ms${a.failedRequests.length ? ` [${[...new Set(a.failedRequests.map(describeFailure))].join(', ')}]` : ''}`).join('; '));
        this.name = 'VisualImportError';
    }
}

export interface VisualAbout {
    name: string;
    id: string;
    version: string;
    source: string;
}

export class VisualizationsPane {
    private readonly moreMenuButton: Locator;

    constructor(private readonly page: Page) {
        this.moreMenuButton = page.locator('button[aria-label="Get more visuals"]').first();
    }

    icon(visualName: string): Locator {
        return this.page.locator(`button[aria-label="${visualName}"]`);
    }

    // The service intermittently rejects an import. Up to `attempts` tries are made (hard maximum of three), each attempt's
    // outcome is recorded, and VisualImportError carries all of them if none succeeds.
    async importVisualFromFile(file: string, visualName: string, attempts = MAX_IMPORT_ATTEMPTS): Promise<ImportAttempt[]> {
        const log: ImportAttempt[] = [];
        const maxAttempts = Math.min(attempts, MAX_IMPORT_ATTEMPTS);
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            const startedAt = Date.now();
            // Failed HTTP responses (status >= 400) are recorded with their initiator, read from a CDP network session
            // because Playwright's own API does not expose request initiators.
            const failedRequests: FailedRequest[] = [];
            const cdp = await this.page.context().newCDPSession(this.page);
            const initiators = new Map<string, { type: string; url: string }>();
            cdp.on('Network.requestWillBeSent', event => {
                const initiator = event.initiator;
                const url = initiator.url ?? initiator.stack?.callFrames?.[0]?.url ?? '';
                initiators.set(event.requestId, { type: initiator.type, url: safeUrl(url) });
            });
            cdp.on('Network.responseReceived', event => {
                const { response } = event;
                if (response.status >= 400) {
                    const initiator = initiators.get(event.requestId);
                    failedRequests.push({
                        url: safeUrl(response.url),
                        status: response.status,
                        statusText: sanitize(response.statusText ?? ''),
                        resourceType: event.type ?? '',
                        initiatorType: initiator?.type ?? 'unknown',
                        initiatorUrl: initiator?.url ?? '',
                        contentType: sanitize(String(response.headers['content-type'] ?? response.headers['Content-Type'] ?? '')),
                        server: sanitize(String(response.headers['server'] ?? response.headers['Server'] ?? '')),
                    });
                }
            });
            await cdp.send('Network.enable');
            const record = async (outcome: ImportOutcome, detail = ''): Promise<void> => {
                await cdp.detach().catch(() => undefined);
                log.push({ attempt, outcome, elapsedMs: Date.now() - startedAt, dialogText: sanitize(detail), failedRequests });
            };

            await this.moreMenuButton.click();
            await this.page.getByText('Import a visual from a file').click();
            const [chooser] = await Promise.all([
                this.page.waitForEvent('filechooser'),
                this.page.getByRole('button', { name: 'Import', exact: true }).click(),
            ]);
            await chooser.setFiles(file);

            const failure = this.page.getByRole('dialog').filter({ hasText: 'error occurred while attempting to import' });
            const outcome = await Promise.race([
                this.icon(visualName).waitFor({ timeout: IMPORT_TIMEOUT_MS }).then(() => 'imported' as const),
                failure.waitFor({ timeout: IMPORT_TIMEOUT_MS }).then(() => 'error-dialog' as const),
            ]).catch(() => 'timeout' as const);

            if (outcome === 'imported') {
                await record('imported');
                return log;
            }
            const dialogs = this.page.getByRole('dialog');
            const text = (await dialogs.allInnerTexts().catch(() => [])).join(' | ');
            await record(outcome, text);
            if (await failure.isVisible()) {
                await failure.getByRole('button', { name: 'Close', exact: true }).click();
            }
        }
        throw new VisualImportError(visualName, path.basename(file), log);
    }

    async selectVisual(visualName: string): Promise<void> {
        await this.icon(visualName).click();
    }

    async readAbout(visualName: string): Promise<VisualAbout> {
        // The visual icons only exist on the Build visual tab, and earlier specs may leave the Format tab open.
        const buildTab = this.page.getByRole('tab', { name: 'Build visual' });
        if ((await buildTab.getAttribute('aria-selected')) !== 'true') {
            await buildTab.click();
        }
        await this.icon(visualName).click({ button: 'right' });
        await this.page.getByRole('menuitem', { name: /About/i }).click();
        const dialog = this.page.getByRole('dialog').filter({ hasText: 'Power BI Visual' });
        const text = await dialog.innerText();
        await dialog.getByRole('button', { name: 'Close', exact: true }).click();
        const field = (label: string) => new RegExp(`${label}:\\s*(.+)`).exec(text)?.[1].trim() ?? '';
        return { name: field('Name'), id: field('Id'), version: field('Version'), source: field('Source') };
    }
}
