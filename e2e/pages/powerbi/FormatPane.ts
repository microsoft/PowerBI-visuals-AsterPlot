import { expect, Locator, Page } from '@playwright/test';

// Generic controls of the Power BI "Format visual" pane. Settings are addressed by the `data-unique-id` the host assigns
// to each formatting slice (`<object>-<property>`, e.g. `legend-position`), so card-specific classes only know ids.
export class FormatPane {
    constructor(readonly page: Page) {}

    async open(): Promise<void> {
        await this.openFormatTab('Visual');
        await this.page.getByRole('button', { name: 'Legend', exact: true }).waitFor();
    }

    // The format pane has two sub-tabs: "Visual" (the custom visual's cards) and "General" (size, title, ...).
    async openGeneral(): Promise<void> {
        await this.openFormatTab('General');
        await this.expandCard('Properties');
        await this.slice('properties-size-width').waitFor();
    }

    private async openFormatTab(sub: 'Visual' | 'General'): Promise<void> {
        const tab = this.page.getByRole('tab', { name: 'Format visual' });
        if ((await tab.getAttribute('aria-selected')) !== 'true') {
            await tab.click();
        }
        const subTab = this.page.getByRole('tab', { name: sub, exact: true });
        if ((await subTab.getAttribute('aria-selected')) !== 'true') {
            await subTab.click();
        }
    }

    slice(id: string): Locator {
        return this.page.locator(`[data-automation-type=formatting-slice][data-unique-id="${id}"]`);
    }

    async expandCard(name: string): Promise<void> {
        const header = this.page.getByRole('button', { name, exact: true });
        if ((await header.getAttribute('aria-expanded')) !== 'true') {
            await header.click();
        }
    }

    async expandGroup(name: string): Promise<void> {
        await this.expandCard(name);
    }

    // The header's aria-expanded can be stale while the pane re-renders, so success is the control itself becoming
    // visible; if it does not, the header is clicked again (toggling a group that is really collapsed).
    async revealInGroup(group: string, id: string): Promise<void> {
        const control = this.slice(id).first();
        await this.expandCard(group);
        for (let attempt = 0; attempt < 2; attempt++) {
            if (await control.waitFor({ state: 'visible', timeout: 5_000 }).then(() => true, () => false)) {
                return;
            }
            await this.page.getByRole('button', { name: group, exact: true }).click();
        }
        await control.waitFor({ state: 'visible' });
    }

    // The switch input is visually hidden, so the visible label is clicked; the wait confirms the host applied it.
    async setToggle(id: string, on: boolean): Promise<void> {
        const input = this.slice(id).getByRole('switch');
        if ((await input.isChecked()) !== on) {
            await this.slice(id).locator('label').first().click();
        }
        await expect(input).toBeChecked({ checked: on });
    }

    async selectOption(id: string, option: string): Promise<void> {
        await this.slice(id).getByRole('button').first().click();
        await this.page.getByRole('option', { name: option, exact: true })
            .or(this.page.getByRole('menuitem', { name: option, exact: true }))
            .first().click();
    }

    numberInput(id: string, index = 0): Locator {
        return this.slice(id).getByRole('spinbutton').nth(index);
    }

    async setNumber(id: string, value: number | string, index = 0): Promise<void> {
        const box = this.numberInput(id, index);
        await box.fill(String(value));
        // Tab blurs the field, which is what commits the value in these controls.
        await box.press('Tab');
    }

    async setText(id: string, text: string): Promise<void> {
        const box = this.slice(id).getByRole('textbox').first();
        await box.fill(text);
        await box.press('Enter');
    }

    // Picks a swatch from the host color palette by its accessible name (e.g. /Black/ or /Theme color 8$/).
    async pickColor(id: string, swatch: RegExp, index = 0): Promise<void> {
        await this.slice(id).getByRole('menu').nth(index).click();
        await this.page.getByRole('option', { name: swatch }).first().click();
    }

    async resetCard(name: string): Promise<void> {
        const reset = this.page.getByRole('button', { name: `${name} Reset to default` });
        // The button is absent for cards at their defaults; isEnabled() would wait the full action timeout for it.
        if (await reset.count() > 0 && await reset.first().isEnabled({ timeout: 2_000 }).catch(() => false)) {
            await reset.first().click({ timeout: 5_000 });
        }
    }
}
