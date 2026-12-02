import { Locator, Page } from '@playwright/test';
import { config } from '../../config';

export class DeveloperSettingsPage {
    private readonly toggle: Locator;

    constructor(private readonly page: Page) {
        // The toggle has no ARIA role; its visible label is its current state ("On"/"Off").
        this.toggle = page.getByText(/^(On|Off)$/).first();
    }

    async open(): Promise<void> {
        await this.page.goto(`${config.baseUrl}/home?experience=power-bi`, { waitUntil: 'domcontentloaded' });
        await this.page.getByRole('button', { name: 'Settings' }).click();
        // Preferences reopens on the last visited tab, so only switch tabs when the toggle isn't already shown.
        await this.toggle.or(this.page.getByText('Developer settings', { exact: true })).first().waitFor();
        if (!(await this.toggle.isVisible())) {
            await this.page.getByText('Developer settings', { exact: true }).click();
        }
        await this.toggle.waitFor();
    }

    async isEnabled(): Promise<boolean> {
        return (await this.toggle.innerText()).trim() === 'On';
    }

    async enable(): Promise<void> {
        if (!(await this.isEnabled())) {
            await this.toggle.click();
        }
    }

    async disable(): Promise<void> {
        if (await this.isEnabled()) {
            await this.toggle.click();
        }
    }
}
