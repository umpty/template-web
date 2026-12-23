import { globSync } from 'node:fs';
import { createLogger, defineConfig } from 'vite';

function fail(message: string): never {
  throw new Error(message);
}

export default defineConfig(({ command }) => ({
  base: command === 'build' ? './' : '/template-web/',
  ...(command === 'build' && {
    customLogger: { ...createLogger('warn'), warn: fail, warnOnce: fail },
  }),
  css: {
    transformer: 'lightningcss',
    lightningcss: { drafts: { customMedia: true } },
  },
  build: {
    assetsInlineLimit: 0,
    license: { fileName: 'licenses.md' },
    modulePreload: { polyfill: false },
    reportCompressedSize: false,
    rolldownOptions: {
      input: globSync('**/*.html', { exclude: ['node_modules', 'dist', 'coverage'] }),
    },
    sourcemap: true,
  },
}));
