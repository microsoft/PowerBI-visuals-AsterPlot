// Expected rows of the E2E semantic model (embedded in AsterPlotE2E.pbix; keep the two in sync), one list per value of the
// "Dataset" column.
export interface CategoryRow {
    category: string;
    // First measure in the Y well: drives the slice height (outer radius).
    value: number;
    // Second measure in the Y well: drives the slice's angular width.
    value2: number;
}

// Rows of the fixed semantic model (non-sensitive test data), as read from the model with a Table visual.
export const basicRows: CategoryRow[] = [
    { category: 'Apples', value: 120, value2: 80 },
    { category: 'Bananas', value: 95, value2: 60 },
    { category: 'Cherries', value: 70, value2: 90 },
    { category: 'Dates', value: 55, value2: 40 },
    { category: 'Elderberries', value: 30, value2: 25 },
    { category: 'Figs', value: 15, value2: 10 },
];

export const edgeMaximaRows: CategoryRow[] = [
    { category: 'Alpha', value: 1234, value2: 900 },
    { category: 'Beta', value: 800, value2: 600 },
    { category: 'Gamma', value: 450, value2: 300 },
    { category: 'Delta', value: 120, value2: 80 },
];

export const tinySlicesRows: CategoryRow[] = [
    { category: 'Huge', value: 100000, value2: 50000 },
    { category: 'Tiny A', value: 5, value2: 3 },
    { category: 'Tiny B', value: 3, value2: 2 },
    { category: 'Tiny C', value: 1, value2: 1 },
    { category: 'Tiny D', value: 0.5, value2: 0.3 },
];

export const subOneRows: CategoryRow[] = [
    { category: 'Low A', value: 0.9, value2: 0.5 },
    { category: 'Low B', value: 0.45, value2: 0.3 },
    { category: 'Low C', value: 0.12, value2: 0.08 },
    { category: 'Low D', value: 0.03, value2: 0.02 },
];

export const datasetRows: Record<string, CategoryRow[]> = {
    '01-Basic': basicRows,
    '02-EdgeMaxima': edgeMaximaRows,
    '03-TinySlices': tinySlicesRows,
    '04-SubOne': subOneRows,
};

export const datasetRowCounts: Record<string, number> = Object.fromEntries(
    Object.entries(datasetRows).map(([name, rows]) => [name, rows.length]));
