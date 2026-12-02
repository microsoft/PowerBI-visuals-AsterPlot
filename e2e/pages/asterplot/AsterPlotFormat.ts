import { expect, Page } from '@playwright/test';
import { FormatPane } from '../powerbi/FormatPane';
import { CenterLabelFormat } from './CenterLabelFormat';
import { DetailLabelsFormat } from './DetailLabelsFormat';
import { LegendFormat } from './LegendFormat';
import { OuterLineFormat } from './OuterLineFormat';
import { PiesColorFormat } from './PiesColorFormat';

// Entry point to the Aster Plot format cards; each card has its own page object.
export class AsterPlotFormat {
    readonly pane: FormatPane;
    readonly legend: LegendFormat;
    readonly centerLabel: CenterLabelFormat;
    readonly detailLabels: DetailLabelsFormat;
    readonly outerLine: OuterLineFormat;
    readonly piesColor: PiesColorFormat;

    constructor(page: Page) {
        this.pane = new FormatPane(page);
        this.legend = new LegendFormat(this.pane);
        this.centerLabel = new CenterLabelFormat(this.pane);
        this.detailLabels = new DetailLabelsFormat(this.pane);
        this.outerLine = new OuterLineFormat(this.pane);
        this.piesColor = new PiesColorFormat(this.pane);
    }

    async open(): Promise<void> {
        await this.pane.open();
    }

    // The default visual is too small for legends and labels to lay out; tests run on a larger canvas.
    // The host sometimes drops a committed size, so the value is read back from a re-opened pane and set again until it sticks.
    async setVisualSize(width: number, height: number): Promise<void> {
        await expect(async () => {
            await this.pane.openGeneral();
            await this.pane.setNumber('properties-size-width', width);
            await this.pane.setNumber('properties-size-height', height);
            await this.pane.open();
            await this.pane.openGeneral();
            await expect(this.pane.numberInput('properties-size-width')).toHaveValue(String(width), { timeout: 1_000 });
            await expect(this.pane.numberInput('properties-size-height')).toHaveValue(String(height), { timeout: 1_000 });
        }).toPass({ timeout: 25_000, intervals: [500] });
        await this.pane.open();
    }

    // Restores every card to the visual's defaults so tests stay independent on the shared report.
    async resetAll(): Promise<void> {
        await this.open();
        // Every card is attempted even when one fails, so a single timeout does not leave the others dirty.
        const failures: string[] = [];
        const cards: [string, () => Promise<void>][] = [
            ['legend', () => this.legend.reset()],
            ['center label', () => this.centerLabel.reset()],
            ['detail labels', () => this.detailLabels.reset()],
            ['outer line', () => this.outerLine.reset()],
            ['pies colors', () => this.piesColor.reset()],
        ];
        for (const [name, reset] of cards) {
            try {
                await reset();
            } catch (error) {
                failures.push(`${name}: ${error instanceof Error ? error.message.split('\n')[0] : String(error)}`);
            }
        }
        if (failures.length) {
            throw new Error(`Could not reset the format cards, the shared report may be dirty: ${failures.join('; ')}`);
        }
    }
}
