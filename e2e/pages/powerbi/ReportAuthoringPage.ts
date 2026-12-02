import { Page } from '@playwright/test';
import { DataPane } from './DataPane';
import { FiltersPane } from './FiltersPane';
import { VisualizationsPane } from './VisualizationsPane';

// An unsaved report in the authoring (edit) experience. It is never saved; closing the tab discards it.
export class ReportAuthoringPage {
    readonly visualizations: VisualizationsPane;
    readonly data: DataPane;
    readonly filters: FiltersPane;

    constructor(readonly page: Page) {
        this.visualizations = new VisualizationsPane(page);
        this.data = new DataPane(page);
        this.filters = new FiltersPane(page);
    }

    async waitUntilReady(): Promise<void> {
        await this.page.locator('button[aria-label="Get more visuals"]').first().waitFor();
    }

    // An imported report opens in reading view; switch it to the authoring (edit) experience.
    async switchToEditing(): Promise<void> {
        await this.page.locator('#viewModeFlyout').click();
        await this.page.locator('#viewModeFlyoutDropdown').getByText('Editing', { exact: true }).click();
        await this.waitUntilReady();
    }
}
