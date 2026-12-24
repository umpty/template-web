import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import {
  type DOMTree,
  defineFlatConfig,
  definePlugin,
  type HtmlElement,
  Rule,
} from 'html-validate';
import html5 from 'html-validate/elements/html5';
import { document, recommended } from 'html-validate/presets';

const root = resolve('dist');
const site = 'https://umpty.github.io/template-web/';
const policy = 'meta[http-equiv="Content-Security-Policy"]';
const references = ['href', 'src', 'poster', 'data'];

function value(element: HtmlElement, name: string): string | undefined {
  return element.getAttribute(name)?.value?.toString();
}

function targets(document: DOMTree): [HtmlElement, string][] {
  return document.querySelectorAll('*').flatMap((element) => {
    const plain = references.flatMap((name) => value(element, name) ?? []);
    const images = value(element, 'srcset')?.split(',') ?? [];
    return [...plain, ...images.map((image) => image.trim().split(/\s/)[0] ?? '')].map(
      (target): [HtmlElement, string] => [element, target],
    );
  });
}

function broken(target: string, base: URL): string | undefined {
  const url = new URL(target, base);
  if (url.origin !== base.origin) {
    return undefined;
  }
  if (!url.pathname.startsWith(new URL(site).pathname)) {
    return 'leaves the site';
  }
  const path = join(root, decodeURIComponent(url.href.slice(site.length).replace(/[?#].*/, '')));
  const file = [path, join(path, 'index.html'), `${path}.html`].find(
    (candidate) => existsSync(candidate) && statSync(candidate).isFile(),
  );
  if (file === undefined) {
    return 'does not exist';
  }
  const id = decodeURIComponent(url.hash.slice(1));
  if (id !== '' && !id.startsWith('/') && !readFileSync(file, 'utf8').includes(`id="${id}"`)) {
    return 'has no such id';
  }
  return undefined;
}

class Links extends Rule {
  override setup(): void {
    this.on('dom:ready', ({ document, source }) => {
      const page = new URL(relative(root, resolve(source.filename)), site);
      const start = document.querySelector('base');
      const base = new URL((start && value(start, 'href')) ?? '', page);
      for (const [node, target] of targets(document)) {
        const problem = broken(target, base);
        if (problem !== undefined) {
          this.report({ node, message: `${target} ${problem}` });
        }
      }
    });
  }
}

const scripts = /^'(self|none|strict-dynamic|wasm-unsafe-eval|sha(256|384|512)-[A-Za-z0-9+/=]+)'$/;

function isStrict(content: string): boolean {
  const directives = new Map(
    content
      .split(';')
      .map((directive): [string, string[]] => {
        const [name = '', ...sources] = directive.trim().split(/\s+/);
        return [name.toLowerCase(), sources.map((source) => source.toLowerCase())];
      })
      .reverse(),
  );
  return (
    directives.get('default-src')?.join() === "'none'" &&
    /^'(none|self)'$/.test(directives.get('base-uri')?.join() ?? '') &&
    directives.get('require-trusted-types-for')?.join() === "'script'" &&
    ['script-src', 'script-src-elem', 'script-src-attr', 'worker-src'].every((name) =>
      (directives.get(name) ?? []).every((source) => scripts.test(source)),
    ) &&
    [...directives.values()].every((sources) =>
      sources.every((source) => source !== '*' && !/^'unsafe-(inline|eval|hashes)'$/.test(source)),
    )
  );
}

class Policy extends Rule {
  override setup(): void {
    this.on('dom:ready', ({ document }) => {
      const head = document.querySelector('head');
      const first = head?.childElements.find((element) => !element.hasAttribute('charset'));
      const content = first?.matches(policy) ? value(first, 'content') : undefined;
      if (content === undefined) {
        this.report({ node: head, message: 'the Content Security Policy does not come first' });
      } else if (!isStrict(content)) {
        this.report({ node: head, message: 'the Content Security Policy is too loose' });
      }
      for (const node of document.querySelectorAll('script')) {
        const type = value(node, 'type') ?? 'module';
        if (!node.hasAttribute('src') && /^$|module|map|javascript/.test(type)) {
          this.report({ node, message: 'script is inline' });
        }
      }
      for (const node of document.querySelectorAll('*')) {
        if (node.attributes.some((attribute) => attribute.key.startsWith('on'))) {
          this.report({ node, message: 'event handler is inline' });
        }
      }
    });
  }
}

export default defineFlatConfig([
  recommended,
  document,
  {
    elements: [html5],
    plugins: [
      definePlugin({ name: 'site', rules: { 'site/links': Links, 'site/policy': Policy } }),
    ],
    rules: {
      'doctype-style': ['error', { style: 'lowercase' }],
      'require-sri': 'off',
      'site/links': 'error',
      'site/policy': 'error',
      'void-style': ['error', { style: 'omit' }],
    },
  },
]);
