import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getFontStackForTheme } from '../src/utils/fontStack.ts';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const packageJson = JSON.parse(read('../package.json'));
const lock = JSON.parse(read('../package-lock.json'));
const entry = read('../src/main.tsx');
const styles = read('../src/styles/globals.css');
const theme = read('../src/features/theme/pages/ThemeScreen.tsx');
const app = read('../src/app/App.tsx');

const bundledFonts = [
  ['@fontsource-variable/plus-jakarta-sans', 'sha512-/l/4r0yyWK9JzAlmA0LiYgGgmJe/Gswt4jTJEzr5QhJfwMbvJZDmYWyW0M4X7yCK69BajMVlV/Lx8g7WDc1+sw=='],
  ['@fontsource-variable/inter', 'sha512-OupL48va4JNofb97w6NYeF9S7W/kHNKM0Er8Dem5nqi4jeOLrVJDoE8tZEpnMJmtkvNbB1EIPPwHcdkF6b1oUA=='],
];

test('Plus Jakarta Sans and Inter variable font packages are pinned and locked', () => {
  for (const [name, integrity] of bundledFonts) {
    assert.equal(packageJson.dependencies[name], '5.3.0');
    const entry = lock.packages[`node_modules/${name}`];
    assert.equal(entry?.version, '5.3.0');
    assert.equal(entry?.integrity, integrity);
    assert.equal(entry?.license, 'OFL-1.1');
    assert.equal(lock.packages[''].dependencies[name], '5.3.0');
  }
});

test('the app entry point imports local variable font styles', () => {
  assert.match(entry, /@fontsource-variable\/plus-jakarta-sans\/wght\.css/);
  assert.match(entry, /@fontsource-variable\/inter\/wght\.css/);
  assert.match(styles, /--font-sans:\s*'Plus Jakarta Sans Variable',\s*'Inter Variable',\s*sans-serif/);
  assert.doesNotMatch(entry + styles, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
});

test('theme font selections resolve to the same bundled family stack globally and in previews', () => {
  assert.equal(getFontStackForTheme('Plus Jakarta Sans'), "'Plus Jakarta Sans Variable', 'Inter Variable', sans-serif");
  assert.equal(getFontStackForTheme('Inter'), "'Inter Variable', 'Plus Jakarta Sans Variable', sans-serif");
  assert.equal(getFontStackForTheme('System Font'), 'system-ui, sans-serif');
  assert.ok(theme.includes('fontFamily: getFontStackForTheme(font)'));
  assert.ok(theme.includes('fontFamily: getFontStackForTheme(theme.fontFamily)'));
  assert.match(app, /getFontStackForTheme\(theme\.fontFamily\)/);
});
