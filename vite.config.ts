import { globSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createLogger, defineConfig, type Plugin } from 'vite';

type Names = Readonly<Record<string, string>>;

type Package = {
  readonly name?: string;
  readonly version: string;
  readonly license?: string;
  readonly os?: readonly string[];
  readonly cpu?: readonly string[];
  readonly dependencies?: Names;
  readonly optionalDependencies?: Names;
  readonly peerDependencies?: Names;
  readonly peerDependenciesMeta?: Readonly<Record<string, { readonly optional?: boolean }>>;
};

type Packages = Readonly<Record<string, Package>>;

function fail(message: string): never {
  throw new Error(message);
}

function locate(packages: Packages, from: string, name: string): string | undefined {
  const path = `${from && `${from}/`}node_modules/${name}`;
  if (path in packages) {
    return path;
  }
  const parent = from.slice(0, Math.max(0, from.lastIndexOf('/node_modules/')));
  return from === '' ? undefined : locate(packages, parent, name);
}

function collect(packages: Packages, from = '', found = new Set<string>()): Set<string> {
  const { dependencies, optionalDependencies, peerDependencies, peerDependenciesMeta } =
    packages[from] ?? {};
  const peers = Object.keys(peerDependencies ?? {}).filter(
    (name) => !peerDependenciesMeta?.[name]?.optional,
  );
  for (const name of [...Object.keys({ ...dependencies, ...optionalDependencies }), ...peers]) {
    const path = locate(packages, from, name);
    const entry = path === undefined ? undefined : packages[path];
    // A package for one system is a native program. No site contains it, and only that system has it.
    if (path !== undefined && !found.has(path) && !entry?.os && !entry?.cpu) {
      collect(packages, path, found.add(path));
    }
  }
  return found;
}

function describe([path, { name, version, license }]: [string, Package]): string {
  const texts = readdirSync(path)
    .filter((file) => /^(licen[cs]e|copying|notice)/i.test(file))
    .sort()
    .map((file) => readFileSync(join(path, file), 'utf8').trim());
  const title = `${name ?? path.replace(/^.*node_modules\//, '')} ${version}`;
  return [`## ${title}${license ? ` (${license})` : ''}`, ...texts].join('\n\n');
}

/** Vite's own list leaves out what only a worker or a stylesheet uses, so this one follows the lockfile. */
function licenses(): Plugin {
  return {
    name: 'licenses',
    apply: 'build',
    generateBundle() {
      const { packages }: { packages: Packages } = JSON.parse(
        readFileSync('package-lock.json', 'utf8'),
      );
      const paths = collect(packages);
      const shipped = Object.entries(packages).filter(([path]) => paths.has(path));
      const list = [...new Set(shipped.map(describe))];
      if (list.length === 0) {
        list.push('This site contains no packages of others.');
      }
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
