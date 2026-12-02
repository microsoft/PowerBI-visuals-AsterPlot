import { FormatPane } from '../powerbi/FormatPane';

export class CenterLabelFormat {
    constructor(private readonly pane: FormatPane) {}

    async show(on: boolean): Promise<void> {
        await this.pane.expandCard('Center Label');
        await this.pane.setToggle('label-show', on);
    }

    async reset(): Promise<void> {
        await this.pane.resetCard('Center Label');
    }
}
