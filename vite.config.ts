import { existsSync, globSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createLogger, defineConfig, type Plugin } from 'vite';

type Package = { readonly version: string; readonly license?: string; readonly dev?: boolean };

function fail(message: string): never {
  throw new Error(message);
}

function describe([path, { version, license }]: [string, Package]): string {
  const texts = readdirSync(path)
    .filter((name) => /^(licen[cs]e|copying|notice)/i.test(name))
    .map((name) => readFileSync(join(path, name), 'utf8').trim());
  const name = path.replace(/^.*node_modules\//, '');
  return [`## ${name} ${version}${license ? ` (${license})` : ''}`, ...texts].join('\n\n');
}

/** Vite's own list leaves out what only a worker or a stylesheet uses, so this one follows the lockfile. */
function licenses(): Plugin {
  return {
    name: 'licenses',
    apply: 'build',
    generateBundle() {
      const lock: { packages: Record<string, Package> } = JSON.parse(
        readFileSync('package-lock.json', 'utf8'),
      );
      const shipped = Object.entries(lock.packages)
        .filter(([path, { dev }]) => path !== '' && !dev && existsSync(path))
        .map(describe);
      const list = shipped.length > 0 ? shipped : ['This site contains no packages of others.'];
      const source = `${['# Licenses', ...list].join('\n\n')}\n`;
      this.emitFile({ type: 'asset', fileName: 'licenses.md', source });
    },
  };
}

export default defineConfig(({ command }) => ({
  base: command === 'build' ? './' : '/template-web/',
  ...(command === 'build' && {
    customLogger: { ...createLogger('warn'), warn: fail, warnOnce: fail },
  }),
  plugins: [licenses()],
  css: {
    transformer: 'lightningcss',
    lightningcss: { drafts: { customMedia: true } },
  },
  build: {
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    reportCompressedSize: false,
    rolldownOptions: {
      input: globSync('**/*.html', { exclude: ['node_modules', 'dist', 'coverage'] }),
    },
    sourcemap: true,
  },
}));
