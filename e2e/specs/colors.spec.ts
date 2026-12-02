import { expect, test } from '../fixtures';
import { basicRows } from '../testdata/datasets';

// Intended behavior (capabilities.json "pies"): each category has its own fill color that the user can change in the
// "Pies colors" card; the other categories keep their colors.
test.describe('Aster Plot slice colors (01-Basic)', () => {
    test('changing one category color recolors only that slice, and resetting restores it', async ({ asterPlotReport }) => {
        const { visual, format } = asterPlotReport;
        await expect(visual.slices).toHaveCount(basicRows.length);
        const target = 'Bananas';
        const index = basicRows.findIndex(row => row.category === target);
        const before = await Promise.all(basicRows.map(row => visual.fill(row.category)));

        let changed = false;
        try {
            await format.open();
            changed = true;
            await format.piesColor.setColor(index, /Black/);

            await expect.poll(() => visual.fill(target), { message: `${target} fill`, timeout: 15_000 }).toBe('rgb(0, 0, 0)');
            for (const [i, row] of basicRows.entries()) {
                if (row.category !== target) {
                    expect(await visual.fill(row.category), `${row.category} fill is unchanged`).toBe(before[i]);
                }
            }

            await format.piesColor.reset();
            changed = false;
            await expect.poll(() => visual.fill(target), { message: `${target} fill after reset`, timeout: 15_000 }).toBe(before[index]);
        } finally {
            if (changed) {
                await format.piesColor.reset();
            }
        }
    });
});
