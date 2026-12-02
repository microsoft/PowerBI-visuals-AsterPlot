import { BrowserContext, Page } from '@playwright/test';

// The import step leaves the finished report open in the long-lived browser; tests find it again by this window name,
// which survives in-app navigation and worker restarts.
const MARKER = 'aster-e2e-report';

export async function markReportTab(page: Page): Promise<void> {
    await page.evaluate((name) => { window.name = name; }, MARKER);
}

async function isReportTab(page: Page): Promise<boolean> {
    return page.evaluate(() => window.name).then(name => name === MARKER, () => false);
}

export async function findReportTab(context: BrowserContext): Promise<Page | undefined> {
    for (const page of context.pages()) {
        if (await isReportTab(page)) {
            return page;
        }
    }
    return undefined;
}

export async function closeReportTabs(context: BrowserContext): Promise<void> {
    for (const page of context.pages()) {
        if (await isReportTab(page)) {
            await page.close().catch(() => undefined);
        }
    }
}

// Starts a run from a clean browser: every tab left by earlier runs or by hand is closed except the given one.
// Safe because the account lock guarantees this run is the only user of the browser.
// One blank tab is then opened and left alone: a test's own tab is closed when the test ends, and Chromium exits
// when its last window closes, which would kill the long-lived browser between the setup steps.
export async function closeAllTabsExcept(context: BrowserContext, keep: Page): Promise<void> {
    for (const page of context.pages()) {
        if (page !== keep) {
            await page.close().catch(() => undefined);
        }
    }
    await context.newPage();
}
