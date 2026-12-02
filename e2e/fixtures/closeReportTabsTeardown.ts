import { chromium } from '@playwright/test';
import { config } from '../config';
import { ownsLock, releaseLock } from './profileLock';
import { closeReportTabs } from './reportTab';

// Closes the report tab the import step left open, then releases the browser lock.
// A run rejected by the lock does not own the browser and must not touch the active run's tab.
// E2E_KEEP_REPORT=1 leaves the tab open so a developer can explore the imported visual in the live session.
export default async function globalTeardown(): Promise<void> {
    if (!ownsLock()) {
        return;
    }
    try {
        if (!process.env.E2E_KEEP_REPORT) {
            const browser = await chromium.connectOverCDP(config.cdpUrl);
            await closeReportTabs(browser.contexts()[0]);
            await browser.close();
        }
        // The browser may already be gone; the lock must still be released.
    } finally {
        releaseLock();
    }
}
