import { expect, test } from '../fixtures';
import { basicRows } from '../testdata/datasets';

// Intended behavior (src/services/asterPlotConverterService.ts):
//  - Category and the first measure are required: without either the visual clears itself (no slices, no legend).
//  - The second measure is optional: without it every slice gets the same weight, so the angles are equal.
// The report is shared, so every test puts the fields back, even when an assertion fails.
test.describe('Aster Plot data roles (01-Basic)', () => {
    test('without the second measure all slices have the same angle, and restoring it brings the weights back', async ({ asterPlotReport }) => {
        const { visual, authoring } = asterPlotReport;
        await expect(visual.slices).toHaveCount(basicRows.length);

        let removed = false;
        try {
            await authoring.data.toggleField('Value2');
            removed = true;

            await expect.poll(async () => (await visual.geometry('Apples')).angleDegrees, { message: 'Apples angle without Value2', timeout: 15_000 })
                .toBeCloseTo(360 / basicRows.length, 0);
            await expect(visual.slices, 'slices are still drawn').toHaveCount(basicRows.length);
            for (const { category } of basicRows) {
                expect((await visual.geometry(category)).angleDegrees, `${category} angle`).toBeCloseTo(360 / basicRows.length, 0);
            }

            const maxValue = Math.max(...basicRows.map(row => row.value));
            const reference = await visual.geometry(basicRows.find(row => row.value === maxValue)!.category);
            const span = reference.outerRadius - reference.innerRadius;
            for (const row of basicRows) {
                const geometry = await visual.geometry(row.category);
                expect((geometry.outerRadius - geometry.innerRadius) / span, `${row.category} height ratio`)
                    .toBeCloseTo(row.value / maxValue, 2);
            }

            await authoring.data.toggleField('Value2');
            removed = false;

            const totalValue2 = basicRows.reduce((sum, row) => sum + row.value2, 0);
            await expect.poll(async () => (await visual.geometry('Apples')).angleDegrees, { message: 'Apples angle with Value2 restored', timeout: 15_000 })
                .toBeCloseTo((basicRows[0].value2 / totalValue2) * 360, 0);
        } finally {
            if (removed) {
                await authoring.data.toggleField('Value2');
            }
        }
    });

    test('without the Category field nothing is drawn, and restoring it draws every slice again', async ({ asterPlotReport }) => {
        const { visual, authoring } = asterPlotReport;
        await expect(visual.slices).toHaveCount(basicRows.length);

        let removed = false;
        try {
            await authoring.data.toggleField('Category');
            removed = true;

            await expect(visual.slices, 'no slices without a category').toHaveCount(0);
            await expect(visual.legendItems, 'no legend items without a category').toHaveCount(0);

            await authoring.data.toggleField('Category');
            removed = false;

            await expect(visual.slices, 'slices return with the category').toHaveCount(basicRows.length);
        } finally {
            if (removed) {
                await authoring.data.toggleField('Category');
            }
        }
    });
});
