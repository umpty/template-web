import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { KnipConfig } from 'knip';

/** A package can have a stylesheet as its only user, and knip does not read CSS by itself. */
function imports(text: string, path: string): string {
  const targets = text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .matchAll(/@import\s+(?:url\(\s*)?["']?([^"')\s;]+)/g);
  return [...targets]
    .filter(([, target = '']) => !/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(target))
    .map(([, target = '']) => (existsSync(join(dirname(path), target)) ? `./${target}` : target))
    .map((target) => `import ${JSON.stringify(target)};`)
    .join('\n');
}

const config: KnipConfig = {
  entry: ['html-validate.config.ts'],
  project: ['src/**/*.{ts,css}', 'test/**/*.ts', '*.config.ts'],
  ignoreDependencies: ['@biomejs/biome'],
  compilers: { css: imports },
};

export default config;
