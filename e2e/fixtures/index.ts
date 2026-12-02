import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Browser, BrowserContext, Page, test as base, expect } from '@playwright/test';
import { config } from '../config';
import { AsterPlotFormat } from '../pages/asterplot/AsterPlotFormat';
import { AsterPlotVisual } from '../pages/asterplot/AsterPlotVisual';
import { ReportAuthoringPage } from '../pages/powerbi/ReportAuthoringPage';
import { WorkspacePage } from '../pages/powerbi/WorkspacePage';
import { ImportAttempt, VisualImportError } from '../pages/powerbi/VisualizationsPane';
import { E2EBuild, prepareE2EBuild } from './e2eBuild';
import { findReportTab, markReportTab } from './reportTab';
import { datasetRowCounts } from '../testdata/datasets';

export interface AsterPlotReport {
    authoring: ReportAuthoringPage;
    visual: AsterPlotVisual;
    format: AsterPlotFormat;
    build: E2EBuild;
}

interface Fixtures {
    context: BrowserContext;
    page: Page;
    asterPlotReport: AsterPlotReport;
}

interface WorkerFixtures {
    cdpBrowser: Browser;
    e2eBuild: E2EBuild;
    sharedReport: AsterPlotReport;
}

const artifactsDir = path.resolve(__dirname, '..', 'artifacts');
const fixturePbix = path.resolve(__dirname, '..', 'testdata', 'AsterPlotE2E.pbix');
const MAX_REPORT_ATTEMPTS = 3;

// Visuals are always built on the deterministic "01-Basic" rows of the test semantic model.
const dataset = '01-Basic';

// Large enough for the legend and all labels to lay out (the default visual is too small).
const visualSize = { width: 800, height: 560 };

export const test = base.extend<Fixtures, WorkerFixtures>({
    // The browser is long-lived and already signed in; it is never closed here, only disconnected on worker exit.
    cdpBrowser: [async ({ playwright }, use) => {
        await use(await playwright.chromium.connectOverCDP(config.cdpUrl));
    }, { scope: 'worker' }],

    e2eBuild: [async ({}, use) => {
        await use(await prepareE2EBuild());
    }, { scope: 'worker' }],

    // The report is built by the import setup step (report.setup.ts) and left open; tests only attach to it. A worker that
    // restarts after a failed test attaches to the same tab instead of importing again.
    sharedReport: [async ({ cdpBrowser, e2eBuild }, use) => {
        const page = await findReportTab(cdpBrowser.contexts()[0]);
        if (!page) {
            throw new Error('No imported report tab found. The import step (report.setup.ts) did not run or its tab was closed.');
        }
        const authoring = new ReportAuthoringPage(page);
        // The report is left on the Format pane, so readiness means the visual is on the canvas.
        const visual = new AsterPlotVisual(page);
        await expect(visual.slices.first()).toBeVisible();
        await use({ authoring, visual, format: new AsterPlotFormat(page), build: e2eBuild });
    }, { scope: 'worker', timeout: 2 * 60_000 }],

    context: async ({ cdpBrowser }, use) => {
        await use(cdpBrowser.contexts()[0]);
    },

    // Each test gets its own tab; closing it discards any unsaved report.
    page: async ({ context }, use) => {
        const page = await context.newPage();
        await use(page);
        await page.close().catch(() => undefined);
    },

    // The report is shared by all tests of the run: it is built and the visual imported once, because the import is the slow,
    // flaky step. Isolation comes from resetting interaction state before each test; tests must not change the report's
    // fields, filters or format settings without restoring them.
    // The fixture has its own timeout: resetting every format card on teardown is slow and must not eat the test's 60 s.
    asterPlotReport: [async ({ sharedReport }, use) => {
        await sharedReport.visual.resetInteractionState();
        await use(sharedReport);
        // Formatting changes are reverted so the next test starts from the visual's defaults. A failed reset fails the
        // test instead of silently leaving the shared report dirty for the next one.
        await sharedReport.format.resetAll();
    }, { timeout: 2 * 60_000 }],
});

// Builds the shared report: uploads a uniquely named copy of the fixture PBIX, opens it for editing and imports the visual.
// The finished report tab is marked and left open for the specs. Only an import failure gets a retry, on a fresh upload.
export async function buildSharedReport(context: BrowserContext, e2eBuild: E2EBuild, maxReports = MAX_REPORT_ATTEMPTS): Promise<AsterPlotReport> {
    const history: { report: number; attempts: ImportAttempt[] }[] = [];
    try {
        for (let report = 1; report <= maxReports; report++) {
            const page = await context.newPage();
            try {
                const workspace = new WorkspacePage(page);
                const name = await workspace.importFixture(fixturePbix);
                await workspace.openReport(name);
                const authoring = new ReportAuthoringPage(page);
                await authoring.switchToEditing();
                await prepareReport(authoring, e2eBuild, attempts => history.push({ report, attempts }));
                await markReportTab(page);
                return { authoring, visual: new AsterPlotVisual(page), format: new AsterPlotFormat(page), build: e2eBuild };
            } catch (error) {
                await page.close().catch(() => undefined);
                if (!(error instanceof VisualImportError) || report === maxReports) {
                    throw error;
                }
            }
        }
        throw new Error('unreachable');
    } finally {
        // Per-attempt import outcomes (never contain secrets) are saved so flakiness stays visible.
        mkdirSync(artifactsDir, { recursive: true });
        writeFileSync(path.join(artifactsDir, 'import-attempts.json'), JSON.stringify(history, null, 2));
    }
}


async function prepareReport(authoring: ReportAuthoringPage, e2eBuild: E2EBuild, record: (attempts: ImportAttempt[]) => void): Promise<void> {
    await authoring.waitUntilReady();

    try {
        record(await authoring.visualizations.importVisualFromFile(e2eBuild.file, e2eBuild.displayName));
    } catch (error) {
        if (error instanceof VisualImportError) {
            record(error.attempts);
        }
        throw error;
    }
    await expect(authoring.visualizations.icon(e2eBuild.displayName)).toBeVisible();
    await authoring.visualizations.selectVisual(e2eBuild.displayName);
    for (const field of ['Category', 'Value', 'Value2']) {
        await authoring.data.toggleField(field);
    }
    await authoring.data.addToVisualFilters('Dataset');
    await authoring.filters.selectBasicFilterValues('Dataset', [dataset]);
    // The filter applies asynchronously (the visual briefly shows every category); tests start only once it has settled.
    await expect(new AsterPlotVisual(authoring.page).slices).toHaveCount(datasetRowCounts[dataset]);
    await new AsterPlotFormat(authoring.page).setVisualSize(visualSize.width, visualSize.height);
    // The default visual is 280 px wide; wait until the resize is applied before any test measures layout.
    await expect.poll(async () => (await authoring.page.locator('iframe[src*="cvSandbox"]').first().boundingBox())?.width ?? 0, { message: 'visual resized' })
        .toBeGreaterThan(350);
}


export { expect };
