import { defineConfig } from '@playwright/test';

const site = (port, extra = '') => ({ command: `${extra} PORT=${port} uv run --project ../grace python fake_site.py`, url: `http://localhost:${port}/healthz`, reuseExistingServer: false });

export default defineConfig({
  testDir: '.', fullyParallel: true, workers: 4, timeout: 30_000, reporter: 'list',
  use: {
    baseURL: 'http://localhost:8801', viewport: { width: 1280, height: 800 }, trace: 'retain-on-failure', screenshot: 'only-on-failure',
    channel: 'chrome', // the Chrome already on this computer
    contextOptions: { reducedMotion: 'reduce' }, launchOptions: { args: ['--enable-unsafe-swiftshader'] } // 3D without a graphics card
  },
  webServer: [site(8801), site(8802, 'NO_KEY=1')] // 8802 has no key of its own, like the live site
});
