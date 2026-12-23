import { expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import markup from '../../index.html?raw';

const key = 'template-web:settings';

test('greets while a name is typed and keeps it', async () => {
  localStorage.setItem(key, '{"version":1,"name":"umpty"}');
  document.body.replaceWith(new DOMParser().parseFromString(markup, 'text/html').body);
  await import('../../src/main.ts');
  const heading = document.querySelector('h1');
  const field = document.querySelector('input');
  if (field === null) {
    throw new Error('the page has no field');
  }
  expect(heading?.textContent).toBe('hello, umpty');

  await userEvent.fill(field, ' ada ');
  expect(heading?.textContent).toBe('hello, ada');
  expect(localStorage.getItem(key)).toBe('{"version":1,"name":"ada"}');

  await userEvent.clear(field);
  expect(heading?.textContent).toBe('hello, world');
});
