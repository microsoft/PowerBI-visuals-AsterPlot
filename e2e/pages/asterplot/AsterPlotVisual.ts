import { FrameLocator, Locator, Page } from '@playwright/test';

export interface Box {
    left: number;
    top: number;
    right: number;
    bottom: number;
}

export interface SliceGeometry {
    innerRadius: number;
    outerRadius: number;
    // Angular width of the slice in degrees, from the arc's start and end points (not from the bounding box).
    angleDegrees: number;
}

// Locators and interactions for the rendered Aster Plot inside the Power BI custom-visual sandbox iframe.
// Slices are identified by category name: in authoring mode the visual labels each slice `"<category>" Slice`
// (data-sub-selection-display-name); the data order is never relied on.
export class AsterPlotVisual {
    private readonly frame: FrameLocator;

    constructor(private readonly page: Page) {
        // Locators below target the iframe; `tooltip` targets the host page.
        this.frame = page.frameLocator('iframe[src*="cvSandbox"]').first();
    }

    get slices(): Locator {
        return this.frame.locator('path.asterSlice');
    }

    get legendItems(): Locator {
        return this.frame.locator('.legendItem');
    }

    get canvas(): Locator {
        return this.frame.locator('svg.asterPlot');
    }

    get legendTitle(): Locator {
        return this.frame.locator('.legendTitle');
    }

    // The title element also holds a <title> child with the same text, so read only its own text nodes.
    async legendTitleText(): Promise<string> {
        return this.legendTitle.first().evaluate(node =>
            [...node.childNodes].filter(child => child.nodeType === Node.TEXT_NODE).map(child => child.textContent).join(''));
    }

    get centerLabel(): Locator {
        return this.frame.locator('text.centerLabel');
    }

    get dataLabels(): Locator {
        return this.frame.locator('text.data-labels');
    }

    // Outer line elements: the outline circle(s) and radial lines, the grid circles (with optional tick values).
    get outerLines(): Locator {
        return this.frame.locator('path.outerLine, circle.outerCircle, circle.innerCircle');
    }

    get gridLines(): Locator {
        return this.frame.locator('g.circleLine');
    }

    get gridTickValues(): Locator {
        return this.frame.locator('text.circleText');
    }

    async dataLabelTexts(): Promise<string[]> {
        return this.dataLabels.evaluateAll(nodes => nodes.map(node => (node.textContent ?? '').trim()));
    }

    async legendFontSizePx(): Promise<number> {
        return this.frame.locator('.legendItem text').first().evaluate(node => parseFloat(getComputedStyle(node).fontSize));
    }

    async dataLabelFontSizePx(): Promise<number> {
        return this.dataLabels.first().evaluate(node => parseFloat(getComputedStyle(node).fontSize));
    }

    async dataLabelFill(): Promise<string> {
        return this.dataLabels.first().evaluate(node => getComputedStyle(node).fill);
    }

    async outerLineStrokeWidth(): Promise<number> {
        return this.outerLines.first().evaluate(node => parseFloat(getComputedStyle(node).strokeWidth));
    }

    // Bounding boxes (iframe coordinates) used to compare where the legend sits relative to the slices.
    async layoutBoxes(): Promise<{ legend: Box | null; slices: Box }> {
        return this.frame.locator('svg.asterPlot').evaluate((svg: SVGSVGElement) => {
            const union = (nodes: Element[]) => {
                const rects = nodes.map(node => node.getBoundingClientRect());
                return {
                    left: Math.min(...rects.map(r => r.left)),
                    top: Math.min(...rects.map(r => r.top)),
                    right: Math.max(...rects.map(r => r.right)),
                    bottom: Math.max(...rects.map(r => r.bottom)),
                };
            };
            const legendNodes = [...svg.ownerDocument.querySelectorAll('.legendItem, .legendTitle')];
            return { legend: legendNodes.length ? union(legendNodes) : null, slices: union([...svg.querySelectorAll('path.asterSlice')]) };
        });
    }

    slice(category: string, highlighted = false): Locator {
        const cls = highlighted ? 'asterHighlightedSlice' : 'asterSlice';
        return this.frame.locator(`path.${cls}[data-sub-selection-display-name='"${category}" Slice']`);
    }

    // The overlay slices the visual draws when another visual on the page cross-highlights it. Slices outside the
    // highlight keep their inner radius (zero height).
    get highlightedSlices(): Locator {
        return this.frame.locator('path.asterHighlightedSlice');
    }

    // Real click on the visual's frame so the Power BI host selects it (and shows its format pane).
    async select(): Promise<void> {
        await this.page.locator('iframe[src*="cvSandbox"]').first().click({ position: { x: 4, y: 4 } });
    }

    async fill(category: string): Promise<string> {
        return this.slice(category).evaluate(node => getComputedStyle(node).fill);
    }

    async geometry(category: string, highlighted = false): Promise<SliceGeometry> {
        return this.slice(category, highlighted).evaluate((path: SVGPathElement) => {
            const nums = (path.getAttribute('d') ?? '').match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi)!.map(Number);
            const [x0, y0, outer, , , , , x1, y1, , , inner] = nums;
            let delta = Math.atan2(x1, -y1) - Math.atan2(x0, -y0);
            if (delta <= 0) {
                delta += 2 * Math.PI;
            }
            return { innerRadius: inner, outerRadius: outer, angleDegrees: (delta * 180) / Math.PI };
        });
    }

    // Selection state of every slice keyed by category: aria-selected plus the fill opacity the visual applies.
    async selectionState(): Promise<Record<string, { selected: boolean; opacity: number }>> {
        const entries = await this.slices.evaluateAll(paths => paths.map(path => [
            (path.getAttribute('data-sub-selection-display-name') ?? '').replace(/^"(.*)" Slice$/, '$1'),
            path.getAttribute('aria-selected') === 'true',
            Number((path as SVGElement).style.fillOpacity),
        ] as const));
        return Object.fromEntries(entries.map(([category, selected, opacity]) => [category, { selected, opacity }]));
    }

    // The data tooltip is rendered by the Power BI host (outside the visual iframe).
    get tooltip(): Locator {
        return this.page.locator('visual-tooltip-modern.tooltip-content');
    }

    // Tooltip rows as { displayName: value }. The host renders each row as a name line followed by a value line.
    async readTooltip(): Promise<Record<string, string>> {
        const lines = (await this.tooltip.innerText()).split('\n').map(line => line.trim()).filter(Boolean);
        const rows: Record<string, string> = {};
        for (let i = 0; i + 1 < lines.length; i += 2) {
            rows[lines[i]] = lines[i + 1];
        }
        return rows;
    }

    // Page coordinates of a point inside the slice's arc (the middle of its ring segment), for real mouse input.
    private async slicePoint(category: string): Promise<{ x: number; y: number }> {
        await this.slice(category).scrollIntoViewIfNeeded();
        const local = await this.slice(category).evaluate((path: SVGPathElement) => {
            const nums = (path.getAttribute('d') ?? '').match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi)!.map(Number);
            const [x0, y0, outer, , , , , x1, y1, , , inner] = nums;
            const a0 = Math.atan2(x0, -y0);
            let a1 = Math.atan2(x1, -y1);
            if (a1 <= a0) {
                a1 += 2 * Math.PI;
            }
            const mid = (a0 + a1) / 2;
            const radius = (outer + inner) / 2;
            const point = path.ownerSVGElement!.createSVGPoint();
            point.x = Math.sin(mid) * radius;
            point.y = -Math.cos(mid) * radius;
            const { x, y } = point.matrixTransform(path.getScreenCTM()!);
            return { x, y };
        });
        const frame = await this.page.locator('iframe[src*="cvSandbox"]').first().boundingBox();
        if (!frame) {
            throw new Error('The visual iframe has no bounding box.');
        }
        return { x: frame.x + local.x, y: frame.y + local.y };
    }

    // Real mouse input at the slice's arc point; the host's hit-testing decides what receives it.
    async hoverSlice(category: string): Promise<void> {
        const { x, y } = await this.slicePoint(category);
        await this.page.mouse.move(x - 6, y - 6);
        await this.page.mouse.move(x, y, { steps: 5 });
    }

    // Returns the visual to a neutral state shared by all tests: no selection and no hover.
    async resetInteractionState(): Promise<void> {
        await this.slices.evaluateAll(paths => paths.forEach(path => {
            for (const type of ['pointerout', 'mouseout', 'pointerleave', 'mouseleave']) {
                path.dispatchEvent(new MouseEvent(type, { bubbles: true, view: window }));
            }
        }));
        if ((await this.slices.count()) > 0 && (await this.slices.evaluateAll(paths => paths.some(p => p.getAttribute('aria-selected') === 'true')))) {
            await this.clickBackground();
        }
    }

    async clickSlice(category: string, modifiers: Array<'Control' | 'Shift'> = []): Promise<void> {
        const { x, y } = await this.slicePoint(category);
        for (const key of modifiers) {
            await this.page.keyboard.down(key);
        }
        try {
            await this.page.mouse.click(x, y);
        } finally {
            for (const key of modifiers.reverse()) {
                await this.page.keyboard.up(key);
            }
        }
    }

    // Keyboard selection: slices are focusable (tabindex=0) and react to Enter/Space.
    async pressKeyOnSlice(category: string, key: 'Enter' | 'Space', modifiers: Array<'Control' | 'Shift'> = []): Promise<void> {
        const slice = this.slice(category);
        await slice.focus();
        await slice.press([...modifiers, key === 'Space' ? 'Space' : 'Enter'].join('+'));
    }

    get selectedCategories(): Promise<string[]> {
        return this.selectionState().then(state => Object.keys(state).filter(category => state[category].selected));
    }

    // Clicking the svg itself (not a slice) is the "clear selection" gesture.
    async clickBackground(): Promise<void> {
        // The top-left corner of the iframe is empty canvas, away from the plot and legend.
        await this.page.locator('iframe[src*="cvSandbox"]').first().click({ position: { x: 4, y: 4 } });
    }
}
