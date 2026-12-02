import { expect, test } from '../fixtures';
import { rememberDevModeWasOff } from '../fixtures/devModeState';
import { DeveloperSettingsPage } from '../pages/powerbi/DeveloperSettingsPage';

// Runs after sign-in and before any spec: turns Power BI Developer mode on, then reloads so the report canvas picks it up.
// If it was off, devmode.teardown.ts turns it off again after the run.
test('enable Power BI developer mode', async ({ page }) => {
    const settings = new DeveloperSettingsPage(page);
    await settings.open();
    if (!(await settings.isEnabled())) {
        rememberDevModeWasOff();
    }
    await settings.enable();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await settings.open();
    expect(await settings.isEnabled(), 'developer mode stays on after refresh').toBe(true);
});
