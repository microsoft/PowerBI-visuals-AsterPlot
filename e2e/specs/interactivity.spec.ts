import { expect, test } from '../fixtures';
import { basicRows } from '../testdata/datasets';

// Opacities from src/utils.ts: DefaultOpacity = 1, DimmedOpacity = 0.4.
const DefaultOpacity = 1;
const DimmedOpacity = 0.4;

test.describe('Aster Plot tooltips (01-Basic)', () => {
    test('tooltip shows the category and both measure values', async ({ asterPlotReport }) => {
        const { visual } = asterPlotReport;
        await expect(visual.slices).toHaveCount(basicRows.length);

        for (const row of [basicRows[0], basicRows[basicRows.length - 1]]) {
            await visual.hoverSlice(row.category);
            await expect(visual.tooltip, `tooltip for ${row.category}`).toBeVisible();
            await expect.poll(() => visual.readTooltip(), { message: `tooltip rows for ${row.category}` }).toEqual({
                Category: row.category,
                'Sum of Value': String(row.value),
                'Sum of Value2': String(row.value2),
            });
        }
    });
});

test.describe('Aster Plot selection (01-Basic)', () => {
    test('clicking a slice selects it and dims the others; clicking the background clears', async ({ asterPlotReport }) => {
        const { visual } = asterPlotReport;
        await expect(visual.slices).toHaveCount(basicRows.length);

        const selectedCategory = 'Bananas';
        await visual.clickSlice(selectedCategory);
        await expect.poll(async () => (await visual.selectionState())[selectedCategory].selected).toBe(true);

        const selected = await visual.selectionState();
        for (const { category } of basicRows) {
            expect(selected[category].selected, `${category} selected`).toBe(category === selectedCategory);
            expect(selected[category].opacity, `${category} opacity`)
                .toBe(category === selectedCategory ? DefaultOpacity : DimmedOpacity);
        }

        await visual.clickBackground();
        await expect.poll(async () => (await visual.selectionState())[selectedCategory].selected).toBe(false);

        const cleared = await visual.selectionState();
        for (const { category } of basicRows) {
            expect(cleared[category].selected, `${category} selected after clear`).toBe(false);
            expect(cleared[category].opacity, `${category} opacity after clear`).toBe(DefaultOpacity);
        }
    });

    test('Ctrl+click adds slices to the selection and clicking a selected slice deselects it', async ({ asterPlotReport }) => {
        const { visual } = asterPlotReport;
        await expect(visual.slices).toHaveCount(basicRows.length);

        await visual.clickSlice('Apples');
        await visual.clickSlice('Cherries', ['Control']);
        await expect.poll(() => visual.selectedCategories, { message: 'two slices selected' }).toEqual(['Apples', 'Cherries']);
        const state = await visual.selectionState();
        expect(state.Dates.opacity, 'unselected slice dimmed').toBe(DimmedOpacity);
        expect(state.Apples.opacity, 'selected slice not dimmed').toBe(DefaultOpacity);

        await visual.clickSlice('Apples', ['Control']);
        await expect.poll(() => visual.selectedCategories, { message: 'Ctrl+click on a selected slice removes it' }).toEqual(['Cherries']);
    });

    test('a plain click on another slice replaces the selection', async ({ asterPlotReport }) => {
        const { visual } = asterPlotReport;
        await expect(visual.slices).toHaveCount(basicRows.length);

        await visual.clickSlice('Apples');
        await expect.poll(() => visual.selectedCategories).toEqual(['Apples']);
        await visual.clickSlice('Dates');
        await expect.poll(() => visual.selectedCategories, { message: 'only the last slice is selected' }).toEqual(['Dates']);
    });

    test('Enter and Space on a focused slice select it', async ({ asterPlotReport }) => {
        const { visual } = asterPlotReport;
        await expect(visual.slices).toHaveCount(basicRows.length);

        await visual.pressKeyOnSlice('Elderberries', 'Enter');
        await expect.poll(() => visual.selectedCategories, { message: 'Enter selects' }).toEqual(['Elderberries']);
        await visual.pressKeyOnSlice('Figs', 'Space');
        await expect.poll(() => visual.selectedCategories, { message: 'Space selects' }).toEqual(['Figs']);
    });
});
