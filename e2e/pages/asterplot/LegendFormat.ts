import { FormatPane } from '../powerbi/FormatPane';

export type LegendPosition = 'Top' | 'Bottom' | 'Left' | 'Right' | 'Top Center' | 'Bottom Center' | 'Left Center' | 'Right Center';

export class LegendFormat {
    constructor(private readonly pane: FormatPane) {}

    async show(on: boolean): Promise<void> {
        await this.pane.expandCard('Legend');
        await this.pane.setToggle('legend-show', on);
    }

    async setPosition(position: LegendPosition): Promise<void> {
        await this.pane.selectOption('legend-position', position);
    }

    async showTitle(on: boolean): Promise<void> {
        await this.pane.setToggle('legend-showTitle', on);
    }

    async setTitle(text: string): Promise<void> {
        await this.pane.setText('legend-titleText', text);
    }

    async setTextSize(size: number): Promise<void> {
        await this.pane.setNumber('legend-font', size);
    }

    async reset(): Promise<void> {
        await this.pane.resetCard('Legend');
    }
}
