import { expect, test } from '../fixtures';
import { basicRows } from '../testdata/datasets';

// Intended behavior (src/services/dataRenderService.ts): the plot radius follows the smaller side of the viewport,
// so shrinking the visual shrinks every slice while all of them stay drawn.
test.describe('Aster Plot layout (01-Basic)', () => {
    test('shrinking the visual height shrinks the plot, and restoring the size brings it back', async ({ asterPlotReport }) => {
        const { visual, format } = asterPlotReport;
        await expect(visual.slices).toHaveCount(basicRows.length);
        const before = await visual.geometry('Apples');

        let resized = false;
        try {
            await format.setVisualSize(800, 260);
            resized = true;

            await expect.poll(async () => (await visual.geometry('Apples')).outerRadius, { message: 'outer radius after shrinking', timeout: 15_000 })
                .toBeLessThan(before.outerRadius * 0.9);
            await expect(visual.slices, 'every slice is still drawn').toHaveCount(basicRows.length);

            await format.setVisualSize(800, 560);
            resized = false;

            await expect.poll(async () => (await visual.geometry('Apples')).outerRadius, { message: 'outer radius after restoring', timeout: 15_000 })
                .toBeCloseTo(before.outerRadius, 0);
        } finally {
            if (resized) {
                await format.setVisualSize(800, 560);
            }
        }
    });
});
