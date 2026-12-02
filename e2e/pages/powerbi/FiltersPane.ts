import { Locator, Page } from '@playwright/test';

export class FiltersPane {
    constructor(private readonly page: Page) {}

    private card(fieldName: string): Locator {
        return this.page.locator('.filterCard, [class*=filter-card], .card').filter({ hasText: new RegExp(`^${fieldName}`) }).first();
    }

    async selectBasicFilterValues(fieldName: string, values: string[]): Promise<void> {
        const card = this.card(fieldName);
        for (const value of values) {
            await card.getByText(value, { exact: true }).click();
        }
    }

    // Clicking a value toggles it in a basic filter. The new value is added first so the filter is never empty.
    async switchBasicFilterValue(fieldName: string, from: string, to: string): Promise<void> {
        await this.selectBasicFilterValues(fieldName, [to, from]);
    }
}
