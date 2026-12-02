import { FormatPane } from '../powerbi/FormatPane';

export type DisplayUnits = 'Auto' | 'None' | 'Thousands' | 'Millions' | 'Billions' | 'Trillions';

export class DetailLabelsFormat {
    constructor(private readonly pane: FormatPane) {}

    // The "Options" and "Values" groups are collapsed until opened; their controls are not in the DOM before that.
    async show(on: boolean): Promise<void> {
        await this.pane.expandCard('Detail Labels');
        await this.pane.setToggle('labels-show', on);
    }

    async openValues(controlId: string): Promise<void> {
        await this.pane.revealInGroup('Values', controlId);
    }

    async setDisplayUnits(units: DisplayUnits): Promise<void> {
        await this.openValues('labels-displayUnits');
        await this.pane.selectOption('labels-displayUnits', units);
    }

    async setDecimalPlaces(places: number): Promise<void> {
        await this.openValues('labels-precision');
        await this.pane.setNumber('labels-precision', places);
    }

    async setTextSize(size: number): Promise<void> {
        await this.openValues('labels-font');
        // Both groups own a font control; the Values group's is the last one.
        await this.pane.slice('labels-font').last().getByRole('spinbutton').first().fill(String(size));
        await this.pane.slice('labels-font').last().getByRole('spinbutton').first().press('Enter');
    }

    async setColor(swatch: RegExp): Promise<void> {
        await this.openValues('labels-color');
        await this.pane.pickColor('labels-color', swatch);
    }

    async reset(): Promise<void> {
        await this.pane.resetCard('Detail Labels');
    }
}
