import { Page } from '@playwright/test';
import { SignInPage } from '../pages/powerbi/SignInPage';

const SIGN_IN_TIMEOUT_MS = 5 * 60_000;

// The developer signs in by hand (password, MFA, compliance prompts) in the test browser; nothing here types or reads
// credentials. The session lives in the browser profile (outside the repo), so later runs find it already signed in.
export async function ensureSignedIn(page: Page): Promise<void> {
    const signIn = new SignInPage(page);
    await signIn.open();
    await page.waitForTimeout(3000);
    if (signIn.isSignedInUrl()) {
        return;
    }
    console.log('\nNot signed in. Sign in now in the test browser window (waiting up to 5 minutes)...\n');
    const deadline = Date.now() + SIGN_IN_TIMEOUT_MS;
    while (!signIn.isSignedInUrl() && Date.now() < deadline) {
        await page.waitForTimeout(1000);
    }
    if (!signIn.isSignedInUrl()) {
        throw new Error('Not signed in within 5 minutes. Run "npm run e2e:login" and sign in, then retry.');
    }
    await page.waitForTimeout(5000);
}
