import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
import path from 'node:path';

const envFile = path.join(__dirname, '.env');
if (existsSync(envFile)) {
    process.loadEnvFile(envFile);
}

// Tests attach over CDP to the browser started by `npm run e2e:browser`; the signed-in profile lives outside the repo.
export default defineConfig({
    testDir: __dirname,
    outputDir: path.join(__dirname, 'test-results'),
    reporter: [['list'], ['html', { open: 'never', outputFolder: path.join(__dirname, 'playwright-report') }]],
    fullyParallel: false,
    workers: 1,
    retries: 0,
    timeout: 60_000,
    globalSetup: require.resolve('./fixtures/profileLock'),
    globalTeardown: require.resolve('./fixtures/closeReportTabsTeardown'),
    expect: { timeout: 10_000 },
    use: {
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
        actionTimeout: 30_000,
        navigationTimeout: 60_000,
    },
    // Each setup step is its own project so a failed sign-in stops the run before developer mode, the import and the specs.
    projects: [
        { name: 'auth', testMatch: /auth\.setup\.ts/ },
        { name: 'devmode', testMatch: /devmode\.setup\.ts/, dependencies: ['auth'], teardown: 'restore' },
        { name: 'restore', testMatch: /.*\.teardown\.ts/ },
        { name: 'report', testMatch: /report\.setup\.ts/, dependencies: ['devmode'] },
        { name: 'e2e', testMatch: /specs\/.*\.spec\.ts/, dependencies: ['report'] },
    ],
});
