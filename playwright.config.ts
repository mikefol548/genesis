import { defineConfig } from '@playwright/test';

export default defineConfig({
	testDir: 'tests/e2e',
	timeout: 120_000,
	use: {
		baseURL: 'http://localhost:4174',
		viewport: { width: 1440, height: 900 },
		screenshot: 'only-on-failure',
		trace: 'retain-on-failure'
	},
	webServer: {
		command: 'npm run build && npm run preview -- --port 4174',
		port: 4174,
		reuseExistingServer: false,
		timeout: 240_000
	},
	projects: [{ name: 'chromium', use: { browserName: 'chromium' } }]
});
