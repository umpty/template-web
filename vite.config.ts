import { execFileSync } from 'node:child_process';
import { globSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLogger, defineConfig, type Plugin } from 'vite';

type Names = Readonly<Record<string, string>>;

type Package = {
  readonly name?: string;
  readonly version?: string;
  readonly link?: boolean;
  readonly resolved?: string;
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

function collect(packages: Packages, from = '', found = new Map<string, string>()) {
  const { dependencies, optionalDependencies, peerDependencies, peerDependenciesMeta } =
    packages[from] ?? {};
  const optional = Object.keys(optionalDependencies ?? {});
  const peers = Object.keys(peerDependencies ?? {}).filter(
    (name) => !peerDependenciesMeta?.[name]?.optional,
  );
  for (const name of new Set([...Object.keys(dependencies ?? {}), ...optional, ...peers])) {
    const place = locate(packages, from, name);
    const path = packages[place ?? '']?.link ? packages[place ?? '']?.resolved : place;
    const entry = path === undefined ? undefined : packages[path];
    if (path === undefined || entry === undefined) {
      if (optional.includes(name)) {
        continue;
      }
      fail(`package-lock.json has no ${name}, which ${from || 'package.json'} needs`);
    }
    // An optional package for one system is a native program. No site contains it, and only that system has it.
    if (!found.has(path) && !(optional.includes(name) && (entry.os || entry.cpu))) {
      found.set(path, entry.name ?? name);
      collect(packages, path, found);
    }
  }
  return found;
}

function notices(shipped: string): string {
  const directory = mkdtempSync(join(tmpdir(), 'licenses-'));
  try {
    const file = join(directory, 'licenses.md');
    execFileSync('bash', ['.github/notices.sh', file], { input: shipped, stdio: 'pipe' });
    return readFileSync(file, 'utf8');
  } finally {
    rmSync(directory, { recursive: true });
  }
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
      const shipped = [...collect(packages)].sort().map(([path, name]) => {
        const { version = '-', license = 'see below' } = packages[path] ?? {};
        return `${[name, version, license, path, ''].join('\t')}\n`;
      });
      const source = notices(shipped.join(''));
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
      checks: { pluginTimings: false },
      input: globSync('**/*.html', { exclude: ['node_modules', 'dist', 'coverage'] }),
    },
    sourcemap: true,
  },
}));
