import { expect, test } from '../fixtures';
import { datasetRowCounts } from '../testdata/datasets';

// Seed: starting point for the planner/generator agents. The fixture hands over the shared, unsaved report
// that has the current build imported and an Aster Plot rendered on the "01-Basic" data.
test.describe('Aster Plot seed', () => {
    test('seed', async ({ asterPlotReport }) => {
        const { authoring, visual, build } = asterPlotReport;

        const about = await authoring.visualizations.readAbout(build.displayName);
        expect(about.version, 'the freshly built version is loaded').toBe(build.version);
        expect(about.source, 'the visual comes from the imported file, not AppSource').not.toBe('AppSource');

        await expect(visual.slices).toHaveCount(datasetRowCounts['01-Basic']);
    });
});
