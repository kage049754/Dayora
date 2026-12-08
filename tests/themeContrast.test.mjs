import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const tailwind = readFileSync(new URL('../tailwind.config.cjs', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/app/App.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles/globals.css', import.meta.url), 'utf8');

function luminance(hex) {
  const rgb = hex.replace('#', '').match(/.{2}/g).map((part) => parseInt(part, 16) / 255);
  const linear = rgb.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}
function contrast(foreground, background) {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

test('light theme secondary and tertiary text meet WCAG AA normal-text contrast', () => {
  const muted = tailwind.match(/500:\s*'(#[0-9A-Fa-f]{6})'/)?.[1];
  const tertiary = tailwind.match(/400:\s*'(#[0-9A-Fa-f]{6})'/)?.[1];
  assert.ok(muted && tertiary, 'Tailwind ink tokens must be explicit hex colors');
  for (const color of [muted, tertiary]) {
    assert.ok(contrast(color, '#F7F4FB') >= 4.5, `${color} fails contrast on app background`);
    assert.ok(contrast(color, '#FFFFFF') >= 4.5, `${color} fails contrast on cards`);
  }
});

test('runtime light and dark muted text tokens remain contrast-safe', () => {
  assert.match(app, /isDark \? '#C4B9D0' : '#62586F'/);
  assert.ok(contrast('#62586F', '#F7F4FB') >= 4.5);
  assert.ok(contrast('#C4B9D0', '#191323') >= 4.5);
  assert.match(css, /--app-muted:\s*#62586F/);
});

test('theme text and surface fallback tokens use the accessible muted palette', () => {
  assert.match(css, /--color-ink-500:\s*#62586F/);
  assert.match(css, /--color-ink-400:\s*#62586F/);
  assert.match(css, /--color-text-secondary:\s*#62586F/);
});


const themeScreen = readFileSync(new URL('../src/features/theme/pages/ThemeScreen.tsx', import.meta.url), 'utf8');

test('appearance color, font and mode selections apply immediately without an Apply step', () => {
  assert.match(themeScreen, /const updateColor = \(color: string\) => void applyTheme\(theme\.mode, color, theme\.fontFamily\)/);
  assert.match(themeScreen, /const updateFont = \(font: string\) => void applyTheme\(theme\.mode, theme\.primaryColor, font\)/);
  assert.match(themeScreen, /onClick=\{\(\) => updateColor\(color\.value\)\}/);
  assert.match(themeScreen, /onClick=\{\(\) => updateFont\(font\)\}/);
  assert.doesNotMatch(themeScreen, />Apply<|>Cancel</);
  assert.match(themeScreen, /changes apply immediately/);
});
