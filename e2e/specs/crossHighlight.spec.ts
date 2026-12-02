import { expect, test } from '../fixtures';
import { ColumnChart } from '../pages/powerbi/ColumnChart';
import { basicRows } from '../testdata/datasets';

// Intended behavior (src/services/asterPlotConverterService.ts, dataRenderService.ts): when another visual selects a
// category, the Aster Plot dims its normal slices and draws highlight slices where only the selected category has height.
// The column chart is added to the shared report for the test and removed afterwards.
test.describe('Aster Plot cross-highlight (01-Basic)', () => {
    test('selecting a column in another visual highlights its category and dims the rest', async ({ asterPlotReport, sharedReport }) => {
        const { visual, authoring } = asterPlotReport;
        const chart = new ColumnChart(authoring.page, authoring.visualizations, authoring.data);
        const target = basicRows.find(row => row.category === 'Bananas')!; // its value is unique across all datasets
        const base = await visual.geometry(target.category);
        const baseHeights = await Promise.all(basicRows.map(async row => (await visual.geometry(row.category)).outerRadius));

        try {
            await chart.add('Category', 'Value');
            await chart.clickColumn(target.value);

            await expect.poll(() => visual.highlightedSlices.count(), { message: 'highlight slices appear', timeout: 15_000 }).toBe(basicRows.length);
            const highlighted = await visual.geometry(target.category, true);
            expect(highlighted.outerRadius, 'selected category keeps its height').toBeCloseTo(base.outerRadius, 0);
            for (const row of basicRows.filter(r => r !== target)) {
                const geometry = await visual.geometry(row.category, true);
                const baseInner = (await visual.geometry(row.category)).innerRadius;
                expect(geometry.outerRadius, `${row.category} has no highlighted height`).toBeCloseTo(baseInner, 0);
            }

            const state = await visual.selectionState();
            for (const row of basicRows) {
                expect(state[row.category].opacity, `${row.category} base slice is dimmed`).toBeLessThan(1);
            }

            await chart.clickColumn(target.value);
            await expect.poll(async () => (await visual.selectionState())[target.category].opacity, { message: 'dimming is cleared', timeout: 15_000 }).toBe(1);
            for (const [index, row] of basicRows.entries()) {
                expect((await visual.geometry(row.category)).outerRadius, `${row.category} height after clearing`).toBeCloseTo(baseHeights[index], 0);
            }
        } finally {
            // Also runs when adding or binding failed half way: the chart is removed if it is on the canvas, and the
            // Aster Plot is selected again so later tests never act on a leftover chart.
            if (chart.inserted) {
                await chart.remove();
            }
            await visual.select();
        }
        await expect(sharedReport.visual.slices).toHaveCount(basicRows.length);
    });
});
