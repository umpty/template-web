import { beforeAll, describe, expect, test } from 'vitest';
import { cdp } from 'vitest/browser';
import '../../src/tokens.css';

const text = 4.5;
const shape = 3;

const pairs: readonly [string, string, number][] = [
  ['text', 'background', text],
  ['text', 'surface', text],
  ['text', 'selected', text],
  ['text-muted', 'background', text],
  ['text-muted', 'surface', text],
  ['text-on-accent', 'accent', text],
  ['text-on-accent', 'accent-hover', text],
  ['text-on-accent-muted', 'accent', text],
  ['text-on-accent-muted', 'accent-hover', text],
  ['danger', 'background', text],
  ['danger', 'surface', text],
  ['warning', 'background', text],
  ['warning', 'surface', text],
  ['success', 'background', text],
  ['success', 'surface', text],
  ['info', 'background', text],
  ['info', 'surface', text],
  ['border', 'background', shape],
  ['border', 'surface', shape],
  ['focus', 'background', shape],
  ['focus', 'surface', shape],
];

function luminance(role: string): number {
  const sample = document.createElement('span');
  sample.style.color = `var(--${role})`;
  document.body.append(sample);
  const { color } = getComputedStyle(sample);
  sample.remove();
  const [red = 0, green = 0, blue = 0] = (color.match(/[\d.]+/g) ?? []).map((channel) => {
    const share = Number(channel) / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(one: string, other: string): number {
  const [low = 0, high = 0] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
}

describe.each(['light', 'dark'])('%s', (scheme) => {
  beforeAll(async () => {
    const features = [{ name: 'prefers-color-scheme', value: scheme }];
    await cdp().send('Emulation.setEmulatedMedia', { features });
    expect(matchMedia(`(prefers-color-scheme: ${scheme})`).matches).toBe(true);
  });

  test.each(pairs)('%s on %s has a contrast of at least %d', (one, other, least) => {
    expect(contrast(one, other)).toBeGreaterThanOrEqual(least);
  });
});
