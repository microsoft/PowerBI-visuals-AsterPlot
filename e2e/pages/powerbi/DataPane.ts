import { Page } from '@playwright/test';

export class DataPane {
    constructor(private readonly page: Page) {}

    private field(name: string) {
        return this.page.locator('cdk-tree-node').filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) });
    }

    // Number of fields with exactly this name in the expanded table (0 when it does not exist).
    async fieldCount(name: string): Promise<number> {
        try {
            await this.expandTableContaining(name);
        } catch {
            return 0;
        }
        return this.field(name).count();
    }

    async toggleField(name: string): Promise<void> {
        await this.expandTableContaining(name);
        await this.field(name).locator('[class*=checkbox]').first().click();
    }

    // Tables are collapsed in a fresh report, so fields are not in the DOM until the table is expanded.
    private async expandTableContaining(field: string): Promise<void> {
        if (await this.field(field).count() > 0) {
            return;
        }
        await this.page.getByRole('treeitem', { name: /^Table / }).first().locator('[class*=chevron], button, [aria-expanded]').first().click();
        await this.field(field).first().waitFor();
    }

    async addToVisualFilters(name: string): Promise<void> {
        await this.field(name).click({ button: 'right' });
        await this.page.getByRole('menuitem', { name: 'Add to filters' }).hover();
        await this.page.getByRole('menuitem', { name: 'Visual-level filters' }).click();
    }
}
