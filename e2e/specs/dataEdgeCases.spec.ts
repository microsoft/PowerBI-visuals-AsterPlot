import { expect, test } from '../fixtures';
import { CategoryRow, datasetRows } from '../testdata/datasets';

const baseDataset = '01-Basic';

// Each test switches the shared report's Dataset filter and always restores the base dataset afterwards.
test.describe('Aster Plot on edge-case data', () => {
    for (const dataset of ['02-EdgeMaxima', '03-TinySlices', '04-SubOne']) {
        test(`${dataset}: every category is drawn with the intended height and angle`, async ({ asterPlotReport }) => {
            const { visual, authoring } = asterPlotReport;
            const rows: CategoryRow[] = datasetRows[dataset];

            await authoring.filters.switchBasicFilterValue('Dataset', baseDataset, dataset);
            try {
                await expect(visual.slices, 'one slice per category of the dataset').toHaveCount(rows.length);
                for (const { category } of rows) {
                    await expect(visual.slice(category), `slice for ${category}`).toHaveCount(1);
                }

                const maxValue = Math.max(...rows.map(row => row.value));
                const totalValue2 = rows.reduce((sum, row) => sum + row.value2, 0);
                const reference = await visual.geometry(rows.find(row => row.value === maxValue)!.category);
                const span = reference.outerRadius - reference.innerRadius;
                for (const row of rows) {
                    const geometry = await visual.geometry(row.category);
                    expect(geometry.outerRadius - geometry.innerRadius, `${row.category} keeps a visible height`).toBeGreaterThan(0);
                    expect((geometry.outerRadius - geometry.innerRadius) / span, `${row.category} height ratio`)
                        .toBeCloseTo(row.value / maxValue, 2);
                    expect(geometry.angleDegrees, `${row.category} angle`).toBeCloseTo((row.value2 / totalValue2) * 360, 0);
                }
            } finally {
                await authoring.filters.switchBasicFilterValue('Dataset', dataset, baseDataset);
                await expect(visual.slices).toHaveCount(datasetRows[baseDataset].length);
            }
        });
    }

    test('switching datasets leaves no stale slices', async ({ asterPlotReport }) => {
        const { visual, authoring } = asterPlotReport;
        const sequence = ['02-EdgeMaxima', '03-TinySlices', '04-SubOne'];

        let current = baseDataset;
        try {
            for (const next of sequence) {
                await authoring.filters.switchBasicFilterValue('Dataset', current, next);
                current = next;
                await expect(visual.slices, `slice count for ${next}`).toHaveCount(datasetRows[next].length);
                await expect(visual.slice(datasetRows[baseDataset][0].category), 'no slice left over from 01-Basic').toHaveCount(0);
            }
        } finally {
            await authoring.filters.switchBasicFilterValue('Dataset', current, baseDataset);
            await expect(visual.slices).toHaveCount(datasetRows[baseDataset].length);
        }
    });
});
