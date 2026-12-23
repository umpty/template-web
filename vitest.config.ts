import { playwright } from '@vitest/browser-playwright';
import { mergeConfig } from 'vite';
import { defineConfig } from 'vitest/config';
import site from './vite.config.ts';

export default defineConfig((env) =>
  mergeConfig(site(env), {
    test: {
      include: ['test/unit/**/*.test.ts'],
      browser: {
        enabled: true,
        headless: true,
        provider: playwright(),
        screenshotFailures: false,
        instances: [{ browser: 'chromium' }],
      },
      coverage: {
        enabled: true,
        include: ['src/**/*.ts'],
        reporter: ['text'],
      },
    },
  }),
);
