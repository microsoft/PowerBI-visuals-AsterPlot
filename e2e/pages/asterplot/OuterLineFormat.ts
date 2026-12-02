import { FormatPane } from '../powerbi/FormatPane';

export class OuterLineFormat {
    constructor(private readonly pane: FormatPane) {}

    async show(on: boolean): Promise<void> {
        await this.pane.expandCard('Outer line');
        await this.pane.setToggle('outerLine-show', on);
    }

    async setThickness(value: number): Promise<void> {
        await this.pane.setNumber('outerLine-thickness', value);
    }

    async showGrid(on: boolean): Promise<void> {
        await this.pane.setToggle('outerLine-showGrid', on);
    }

    async showGridTicksValues(on: boolean): Promise<void> {
        await this.pane.setToggle('outerLine-showGridTicksValues', on);
    }

    async reset(): Promise<void> {
        await this.pane.resetCard('Outer line');
    }
}
