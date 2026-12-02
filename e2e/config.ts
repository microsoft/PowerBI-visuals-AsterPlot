import path from 'node:path';

export const repoRoot = path.resolve(__dirname, '..');

function required(name: string): string {
    const value = process.env[name];
    if (!value) {
        throw new Error(`Missing ${name}. Copy e2e/.env.example to e2e/.env (see e2e/README.md).`);
    }
    return value;
}

export const config = {
    get host(): string {
        return required('E2E_HOST');
    },
    cdpPort: Number(process.env.E2E_CDP_PORT || 9344),
    get baseUrl(): string {
        return `https://${this.host}`;
    },
    get cdpUrl(): string {
        return `http://127.0.0.1:${this.cdpPort}`;
    },
};
