import { Page } from '@playwright/test';
import { config } from '../../config';

export class SignInPage {
    constructor(private readonly page: Page) {}

    async open(): Promise<void> {
        await this.page.goto(`${config.baseUrl}/home?experience=power-bi`, { waitUntil: 'domcontentloaded' });
    }

    isSignedInUrl(): boolean {
        const url = new URL(this.page.url());
        return url.protocol === 'https:' && url.hostname === config.host && /^\/(home|groups|reports|browse)/.test(url.pathname);
    }
}
