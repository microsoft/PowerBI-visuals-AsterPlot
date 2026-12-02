import { test } from '../fixtures';
import { ensureSignedIn } from '../fixtures/auth';
import { closeAllTabsExcept } from '../fixtures/reportTab';

// Checks the long-lived CDP browser is signed in to Power BI; if not, waits for the developer to sign in by hand.
// No auth state is written to disk.
test('sign in to Power BI', async ({ page, context }) => {
    test.setTimeout(7 * 60_000);
    await closeAllTabsExcept(context, page);
    await ensureSignedIn(page);
});
