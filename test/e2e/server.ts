import { readFile, stat } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { extname, join, resolve } from 'node:path';

const types: Readonly<Record<string, string>> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
};

type Reply = { status: number; file?: string; location?: string };

async function isFile(path: string): Promise<boolean> {
  return stat(path).then(
    (found) => found.isFile(),
    () => false,
  );
}

async function route(root: string, base: string, path: string): Promise<Reply> {
  if (!path.startsWith(base)) {
    return { status: 404 };
  }
  const file = join(root, decodeURIComponent(path.slice(base.length)));
  if (path.endsWith('/')) {
    if (await isFile(join(file, 'index.html'))) {
      return { status: 200, file: join(file, 'index.html') };
    }
  } else if (await isFile(file)) {
    return { status: 200, file };
  } else if (await isFile(`${file}.html`)) {
    return { status: 200, file: `${file}.html` };
  } else if (await isFile(join(file, 'index.html'))) {
    return { status: 301, location: `${path}/` };
  }
  return { status: 404, file: join(root, '404.html') };
}

/** Serves a directory under a base path the way GitHub Pages does, on a free port of this machine. */
export async function serve(directory: string, base: string): Promise<Server> {
  const root = resolve(directory);
  const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    const { status, file, location } = await route(root, base, pathname);
    response.writeHead(status, {
      'cache-control': 'max-age=600',
      'content-type': types[extname(file ?? '')] ?? 'application/octet-stream',
      ...(location !== undefined && { location }),
    });
    response.end(file === undefined ? '' : await readFile(file));
  });
  return new Promise((done) => {
    server.listen(0, '127.0.0.1', () => done(server));
  });
}
