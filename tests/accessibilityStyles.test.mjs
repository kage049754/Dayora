import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles/globals.css', import.meta.url), 'utf8');

test('labelled icon controls retain 44px minimum touch targets', () => {
  assert.match(css, /button\[aria-label\][\s\S]*?min-inline-size:\s*44px/);
  assert.match(css, /\[role="button"\]\[aria-label\][\s\S]*?min-block-size:\s*44px/);
});

test('form controls retain a minimum 44px height', () => {
  assert.match(css, /input:not\(\[type="checkbox"\]\):not\(\[type="radio"\]\)[\s\S]*?min-block-size:\s*44px/);
  assert.match(css, /select,[\s\S]*?textarea\s*\{[\s\S]*?min-block-size:\s*44px/);
});

test('keyboard focus and forced-colors indicators remain available', () => {
  assert.match(css, /:focus-visible\s*\{[\s\S]*?outline:\s*3px solid/);
  assert.match(css, /@media\s*\(forced-colors:\s*active\)[\s\S]*?:focus-visible\s*\{[\s\S]*?outline:\s*2px solid Highlight/);
});
