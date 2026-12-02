import { FormatPane } from '../powerbi/FormatPane';

// The "Pies colors" card has one color slice per category, in category order: pies-fill, pies-fill-1, pies-fill-2, ...
export class PiesColorFormat {
    constructor(private readonly pane: FormatPane) {}

    private sliceId(index: number): string {
        return index === 0 ? 'pies-fill' : `pies-fill-${index}`;
    }

    async setColor(index: number, swatch: RegExp): Promise<void> {
        await this.pane.expandCard('Pies colors');
        await this.pane.pickColor(this.sliceId(index), swatch);
    }

    async reset(): Promise<void> {
        await this.pane.resetCard('Pies colors');
    }
}
