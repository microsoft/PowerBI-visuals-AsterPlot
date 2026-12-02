import { copyFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Locator, Page } from '@playwright/test';
import { config } from '../../config';

export class WorkspacePage {
    constructor(private readonly page: Page) {}

    private get importButton(): Locator {
        return this.page.getByTestId('import-button');
    }

    async open(): Promise<void> {
        await this.page.goto(`https://${config.host}/groups/me/list?experience=power-bi`);
        await this.importButton.waitFor({ timeout: 60_000 });
    }

    // Uploads a uniquely named copy of the fixture so this run's report is identifiable and never collides with existing ones.
    async importFixture(pbix: string): Promise<string> {
        const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
        const name = `AsterPlotE2E-${os.userInfo().username}-${stamp}`;
        const copy = path.join(os.tmpdir(), `${name}.pbix`);
        copyFileSync(pbix, copy);
        try {
            await this.open();
            await this.uploadPbix(copy);
            await this.waitForImport(name);
        } finally {
            rmSync(copy, { force: true });
        }
        return name;
    }

    // Uploads a .pbix through Import > Report... > From this computer.
    async uploadPbix(file: string): Promise<void> {
        await this.importButton.click();
        await this.page.getByText('Report, Paginated Report or Workbook').click();
        const chooser = this.page.waitForEvent('filechooser', { timeout: 15_000 });
        await this.page.getByText('From this computer').click();
        await (await chooser).setFiles(file);
    }

    private row(name: string, type: 'Report' | 'Semantic model'): Locator {
        return this.page.getByRole('row').filter({ hasText: name }).filter({ hasText: type });
    }

    // Waits until the imported report and its semantic model both appear in the list.
    async waitForImport(name: string, timeout = 180_000): Promise<void> {
        const deadline = Date.now() + timeout;
        // Reloading while the upload is in flight cancels it, so give it time first and then reload sparingly.
        await this.page.waitForTimeout(30_000);
        while (Date.now() < deadline) {
            if (await this.row(name, 'Report').count() && await this.row(name, 'Semantic model').count()) {
                return;
            }
            await this.page.waitForTimeout(20_000);
            await this.open();
        }
        throw new Error(`Imported report "${name}" did not appear in My workspace within ${timeout} ms.`);
    }

    // Opens the report row and returns the report id from the resulting URL.
    async openReport(name: string): Promise<string> {
        await this.row(name, 'Report').getByText(name, { exact: true }).first().click();
        await this.page.waitForURL(/\/reports\/[0-9a-f-]{36}/, { timeout: 60_000 });
        return /\/reports\/([0-9a-f-]{36})/.exec(this.page.url())![1];
    }
}
