import { test } from '../fixtures';
import { devModeWasOff, forgetDevModeState } from '../fixtures/devModeState';
import { DeveloperSettingsPage } from '../pages/powerbi/DeveloperSettingsPage';

// Runs after every spec (also when they fail): puts the account-level Developer mode setting back to Off
// when this run was the one that turned it on.
test('restore Power BI developer mode', async ({ page }) => {
    if (!devModeWasOff()) {
        return;
    }
    const settings = new DeveloperSettingsPage(page);
    await settings.open();
    await settings.disable();
    forgetDevModeState();
});
