import { expect, Page } from '@playwright/test';
import { DataPane } from './DataPane';
import { VisualizationsPane } from './VisualizationsPane';

// A built-in clustered column chart added next to the custom visual to drive cross-highlighting.
// The host renders it directly in the page; each column is a `rect.column` whose aria-label is its value.
export class ColumnChart {
    private static readonly IconName = 'Clustered column chart';

    constructor(
        private readonly page: Page,
        private readonly visualizations: VisualizationsPane,
        private readonly data: DataPane,
    ) {}

    // True once the chart is on the canvas, even if binding fields later failed: it must then still be removed.
    inserted = false;

    // Each visual sits in its own <transform> element inside one visual-container-repeat, so the column chart is
    // found by its columns; its "More options" button is not the first one on the page. A chart that never got
    // data has no columns yet, so it is the non-custom visual that has a toolbar.
    private get container() {
        const withColumns = this.page.locator('transform').filter({ has: this.page.locator('rect.column') });
        const empty = this.page.locator('transform')
            .filter({ hasNot: this.page.locator('iframe[src*="cvSandbox"]') })
            .filter({ has: this.page.locator('button[aria-label="More options"]') });
        return withColumns.or(empty);
    }

    // Clicking an icon with a visual selected would change that visual's type, so the empty canvas is clicked first.
    async add(categoryField: string, valueField: string): Promise<void> {
        const first = await this.page.locator('iframe[src*="cvSandbox"]').first().boundingBox();
        await this.page.mouse.click(first!.x + first!.width + 150, first!.y + 100);
        // The pane keeps showing the Format tab used for the custom visual.
        const buildTab = this.page.getByRole('tab', { name: 'Build visual' });
        if ((await buildTab.getAttribute('aria-selected')) !== 'true') {
            await buildTab.click();
        }
        await this.visualizations.selectVisual(ColumnChart.IconName);
        this.inserted = true;
        await this.data.toggleField(categoryField);
        await this.data.toggleField(valueField);
        await expect(this.page.locator('rect.column').first()).toBeVisible();
    }

    column(value: number): ReturnType<Page['locator']> {
        return this.page.locator(`rect.column[aria-label="${value}"]`);
    }

    // Dispatched events, like the custom visual's pointer input: real clicks on these thin columns are unreliable.
    async clickColumn(value: number): Promise<void> {
        await this.column(value).evaluate(rect => {
            const box = rect.getBoundingClientRect();
            const init = { bubbles: true, cancelable: true, composed: true, view: window, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 };
            for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
                rect.dispatchEvent(type.startsWith('pointer') ? new PointerEvent(type, { ...init, pointerType: 'mouse' }) : new MouseEvent(type, init));
            }
        });
    }

    async remove(): Promise<void> {
        // A DOM click, not a pointer click: the chart's toolbar overlaps the custom visual, so pointer coordinates hit that one.
        await this.container.locator('button[aria-label="More options"]').first().evaluate(button => (button as HTMLButtonElement).click());
        await this.page.getByRole('menuitem', { name: 'Remove', exact: true }).click();
        await expect(this.page.locator('rect.column')).toHaveCount(0);
        this.inserted = false;
    }
}
