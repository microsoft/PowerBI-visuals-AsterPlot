import { buildSharedReport, test } from '../fixtures';
import { closeReportTabs } from '../fixtures/reportTab';

// The import is the slow, flaky step (the test host intermittently fails it), so it runs once here with a long timeout and
// many fresh-report retries. The finished report stays open and every spec attaches to it, so specs keep a short timeout.
test('import Aster Plot into a fresh report', async ({ context, e2eBuild }) => {
    test.setTimeout(12 * 60_000);
    await closeReportTabs(context);
    await buildSharedReport(context, e2eBuild);
});
