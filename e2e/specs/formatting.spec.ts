import { expect, test } from '../fixtures';
import { basicRows } from '../testdata/datasets';

// Formatting tests change the shared report's format cards; the fixture resets all cards after every test.
test.describe('Aster Plot formatting (01-Basic)', () => {
    test.beforeEach(async ({ asterPlotReport }) => {
        await asterPlotReport.format.open();
        await expect(asterPlotReport.visual.slices).toHaveCount(basicRows.length);
    });

    test.describe('legend', () => {
        test('legend lists one item per category and is removed when turned off', async ({ asterPlotReport }) => {
            const { visual, format } = asterPlotReport;

            await format.legend.show(true);
            await expect(visual.legendItems, 'one legend item per category').toHaveCount(basicRows.length);

            await format.legend.show(false);
            await expect(visual.legendItems, 'no legend items when off').toHaveCount(0);
        });

        test('legend position places the legend on each side of the plot', async ({ asterPlotReport }) => {
            const { visual, format } = asterPlotReport;
            await format.legend.show(true);

            for (const position of ['Top', 'Bottom', 'Left', 'Right'] as const) {
                await format.legend.setPosition(position);

                await expect.poll(async () => {
                    const { legend, slices } = await visual.layoutBoxes();
                    if (!legend) {
                        return 'no legend';
                    }
                    return {
                        Top: legend.bottom <= slices.top + 1,
                        Bottom: legend.top >= slices.bottom - 1,
                        Left: legend.right <= slices.left + 1,
                        Right: legend.left >= slices.right - 1,
                    }[position];
                }, { message: `legend is on the ${position} side` }).toBe(true);
            }
        });

        test('legend title shows the entered text', async ({ asterPlotReport }) => {
            const { visual, format } = asterPlotReport;
            await format.legend.show(true);
            await format.legend.showTitle(true);
            await format.legend.setTitle('Test title');

            await expect.poll(() => visual.legendTitleText(), { message: 'custom legend title' }).toBe('Test title');
        });

        test('legend title is removed when "Show title" is off', async ({ asterPlotReport }) => {
            const { visual, format } = asterPlotReport;
            await format.legend.show(true);
            await format.legend.showTitle(true);
            await expect(visual.legendTitle).toHaveCount(1);

            await format.legend.showTitle(false);
            await expect(visual.legendTitle, 'no legend title').toHaveCount(0);
        });

        test('legend text size follows the setting', async ({ asterPlotReport }) => {
            const { visual, format } = asterPlotReport;
            await format.legend.show(true);
            await expect(visual.legendItems).toHaveCount(basicRows.length);
            const before = await visual.legendFontSizePx();

            await format.legend.setTextSize(20);

            const defaultSize = 9;
            await expect.poll(() => visual.legendFontSizePx(), { message: 'font size scales from 9 to 20' })
                .toBeCloseTo((before * 20) / defaultSize, 0);
        });
    });

    test.describe('center label', () => {
        test('center label is shown with text when on and removed when off', async ({ asterPlotReport }) => {
            const { visual, format } = asterPlotReport;

            await format.centerLabel.show(true);
            await expect(visual.centerLabel, 'center label present').toHaveCount(1);
            await expect(visual.centerLabel, 'center label has text').not.toHaveText('');

            await format.centerLabel.show(false);
            await expect(visual.centerLabel, 'center label removed').toHaveCount(0);
        });
    });

    test.describe('detail labels', () => {
        const values = basicRows.map(row => String(row.value)).sort();

        test('labels show each slice value by default and are removed when off', async ({ asterPlotReport }) => {
            const { visual, format } = asterPlotReport;

            await format.detailLabels.show(true);
            await expect(visual.dataLabels, 'one label per slice').toHaveCount(basicRows.length);
            expect((await visual.dataLabelTexts()).sort(), 'labels show the first measure').toEqual(values);

            await format.detailLabels.show(false);
            await expect(visual.dataLabels, 'no labels when off').toHaveCount(0);
        });

        test('decimal places control the number of decimals', async ({ asterPlotReport }) => {
            const { visual, format } = asterPlotReport;
            await format.detailLabels.show(true);
            await format.detailLabels.setDisplayUnits('None');
            await format.detailLabels.setDecimalPlaces(2);

            await expect.poll(async () => (await visual.dataLabelTexts()).sort(), { message: 'two decimals' })
                .toEqual(basicRows.map(row => row.value.toFixed(2)).sort());
        });

        test('display units thousands scales the label values', async ({ asterPlotReport }) => {
            const { visual, format } = asterPlotReport;
            await format.detailLabels.show(true);
            await format.detailLabels.setDisplayUnits('Thousands');
            await format.detailLabels.setDecimalPlaces(2);

            await expect.poll(async () => (await visual.dataLabelTexts()).sort(), { message: 'values in thousands' })
                .toEqual(basicRows.map(row => `${(row.value / 1000).toFixed(2)}K`).sort());
        });

        test('label text size follows the setting', async ({ asterPlotReport }) => {
            const { visual, format } = asterPlotReport;
            await format.detailLabels.show(true);
            await expect(visual.dataLabels).toHaveCount(basicRows.length);
            const before = await visual.dataLabelFontSizePx();

            await format.detailLabels.setTextSize(18);

            const defaultSize = 9;
            await expect.poll(() => visual.dataLabelFontSizePx(), { message: 'font size scales from 9 to 18' })
                .toBeCloseTo((before * 18) / defaultSize, 0);
        });

        test('label color follows the setting', async ({ asterPlotReport }) => {
            const { visual, format } = asterPlotReport;
            await format.detailLabels.show(true);
            await format.detailLabels.setColor(/#D64550/);

            await expect.poll(() => visual.dataLabelFill(), { message: 'theme color 8 (#D64550)' }).toBe('rgb(214, 69, 80)');
        });
    });

    test.describe('outer line', () => {
        test('outer line is drawn when on and removed when off', async ({ asterPlotReport }) => {
            const { visual, format } = asterPlotReport;

            await format.outerLine.show(true);
            await expect.poll(() => visual.outerLines.count(), { message: 'outer line elements present' }).toBeGreaterThan(0);

            await format.outerLine.show(false);
            await expect(visual.outerLines, 'outer line removed').toHaveCount(0);
        });

        test('outer line thickness follows the setting', async ({ asterPlotReport }) => {
            const { visual, format } = asterPlotReport;
            await format.outerLine.show(true);
            await expect.poll(() => visual.outerLines.count()).toBeGreaterThan(0);
            const before = await visual.outerLineStrokeWidth();

            await format.outerLine.setThickness(5);

            await expect.poll(() => visual.outerLineStrokeWidth(), { message: 'thicker outer line' }).toBeGreaterThan(before);
        });

        test('grid and grid tick values are drawn when turned on', async ({ asterPlotReport }) => {
            const { visual, format } = asterPlotReport;
            await format.outerLine.show(true);
            await expect(visual.gridLines, 'no grid by default').toHaveCount(0);

            await format.outerLine.showGrid(true);
            await expect.poll(() => visual.gridLines.count(), { message: 'grid lines present' }).toBeGreaterThan(0);

            await format.outerLine.showGridTicksValues(true);
            await expect.poll(() => visual.gridTickValues.count(), { message: 'tick values present' }).toBeGreaterThan(0);
        });
    });
});
