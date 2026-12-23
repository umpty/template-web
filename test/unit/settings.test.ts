import { beforeEach, expect, test, vi } from 'vitest';
import { loadSettings, saveSettings } from '../../src/settings.ts';

const key = 'template-web:settings';
const version1 = '{"version":1,"name":"umpty"}';

beforeEach(() => {
  localStorage.clear();
});

test('starts with the defaults', () => {
  expect(loadSettings()).toEqual({ name: '' });
});

test('returns what was saved', () => {
  expect(saveSettings({ name: 'umpty' })).toBe(true);
  expect(loadSettings()).toEqual({ name: 'umpty' });
});

test('stores version 1 in the format it was released with', () => {
  saveSettings({ name: 'umpty' });
  expect(localStorage.getItem(key)).toBe(version1);
});

test.each([
  '',
  '{',
  'null',
  '1',
  '{}',
  '{"version":"1"}',
  '{"version":1}',
  '{"version":1,"name":1}',
])('ignores damaged data: %s', (stored) => {
  localStorage.setItem(key, stored);
  expect(loadSettings()).toEqual({ name: '' });
  expect(saveSettings({ name: 'umpty' })).toBe(true);
});

test('shortens a stored name that is too long', () => {
  localStorage.setItem(key, JSON.stringify({ version: 1, name: 'a'.repeat(1000) }));
  expect(loadSettings().name).toHaveLength(40);
});

test('leaves the data of a newer version alone', () => {
  const newer = '{"version":2,"name":["umpty"]}';
  localStorage.setItem(key, newer);
  expect(loadSettings()).toEqual({ name: '' });
  expect(saveSettings({ name: 'umpty' })).toBe(false);
  expect(localStorage.getItem(key)).toBe(newer);
});

test('reports that the browser refused to store', () => {
  const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
  expect(saveSettings({ name: 'umpty' })).toBe(false);
  setItem.mockRestore();
});
