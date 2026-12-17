/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

const tokens = (block: string) =>
  Object.fromEntries(
    [...block.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1]!, m[2]!]),
  );

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const ratio = (a: string, b: string) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
};

const themes = {
  light: tokens(css.slice(css.indexOf('@theme'), css.indexOf('@media'))),
  dark: tokens(css.slice(css.indexOf(":root[data-theme='dark']"))),
  'dark by device': tokens(
    css.slice(css.indexOf('@media'), css.indexOf(":root[data-theme='dark']")),
  ),
};
const SURFACES = ['background', 'surface', 'muted'];

// WCAG 2.1 AA: 4.5 for text, 3 for the edges of controls and the focus ring.
test.each(Object.entries(themes))('%s theme meets WCAG AA', (_name, c) => {
  const failures: string[] = [];
  const check = (fg: string, bg: string, least: number) => {
    const got = ratio(c[fg]!, c[bg]!);
    if (got < least) failures.push(`${fg} on ${bg}: ${got.toFixed(2)} < ${least}`);
  };
  for (const bg of SURFACES) {
    for (const fg of ['foreground', 'muted-foreground', 'primary', 'success', 'destructive']) {
      check(fg, bg, 4.5);
    }
    for (const edge of ['input', 'ring']) check(edge, bg, 3);
  }
  check('primary-foreground', 'primary', 4.5);
  expect(failures).toEqual([]);
});
