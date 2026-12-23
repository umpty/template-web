import { expect, test } from 'vitest';
import { greet } from '../../src/greet.ts';

test('greets by name', () => {
  expect(greet('world')).toBe('hello, world');
});
