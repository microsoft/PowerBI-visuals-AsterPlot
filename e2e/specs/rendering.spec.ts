import { expect, test } from '../fixtures';
import { basicRows } from '../testdata/datasets';

// Intended encoding (capabilities.json + src/services/asterPlotConverterService.ts):
//  - first measure (Value)  -> slice height: outer = inner + (R - inner) * value / max(value)
//  - second measure (Value2) -> slice angle: value2 / sum(value2) * 360 degrees
test.describe('Aster Plot rendering on known data (01-Basic)', () => {
    test('renders one slice per category', async ({ asterPlotReport }) => {
        const { visual } = asterPlotReport;

        await expect(visual.slices).toHaveCount(basicRows.length);
        for (const { category } of basicRows) {
            await expect(visual.slice(category), `slice for ${category}`).toHaveCount(1);
        }
    });

    test('slice height follows the first measure and angle follows the second', async ({ asterPlotReport }) => {
        const { visual } = asterPlotReport;
        await expect(visual.slices).toHaveCount(basicRows.length);

        const maxValue = Math.max(...basicRows.map(row => row.value));
        const totalValue2 = basicRows.reduce((sum, row) => sum + row.value2, 0);
        const reference = await visual.geometry(basicRows.find(row => row.value === maxValue)!.category);
        const span = reference.outerRadius - reference.innerRadius;

        for (const row of basicRows) {
            const geometry = await visual.geometry(row.category);
            expect(geometry.innerRadius, `${row.category} inner radius`).toBeCloseTo(reference.innerRadius, 2);
            expect((geometry.outerRadius - geometry.innerRadius) / span, `${row.category} height ratio`)
                .toBeCloseTo(row.value / maxValue, 2);
            expect(geometry.angleDegrees, `${row.category} angle`)
                .toBeCloseTo((row.value2 / totalValue2) * 360, 0);
        }
    });
});
