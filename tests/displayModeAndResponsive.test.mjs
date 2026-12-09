import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('Appearance exposes persistent safe and edge-to-edge display choices', () => {
  const settings = read('../src/features/profile/pages/SettingsScreen.tsx');
  assert.match(settings, /edge_to_edge_display/);
  assert.match(settings, /Use notch area/);
  assert.match(settings, /Safe display/);
  assert.match(settings, /DisplayMode\.setEdgeToEdge/);
});

test('Android native display plugin applies cutout-aware edge-to-edge insets', () => {
  const plugin = read('../android/app/src/main/java/com/dayflow/app/DisplayModePlugin.java');
  const activity = read('../android/app/src/main/java/com/dayflow/app/MainActivity.java');
  assert.match(plugin, /setDecorFitsSystemWindows\(window, !enabled\)/);
  assert.match(plugin, /LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES/);
  assert.match(plugin, /setAppearanceLightStatusBars/);
  assert.match(activity, /registerPlugin\(DisplayModePlugin\.class\)/);
});

test('saved display mode is restored at app startup and responsive viewport rules exist', () => {
  const app = read('../src/app/App.tsx');
  const css = read('../src/styles/globals.css');
  const root = read('../src/app/RootLayout.tsx');
  assert.match(app, /getPreference\('edge_to_edge_display'\)/);
  assert.match(app, /DisplayMode\.setEdgeToEdge/);
  assert.match(css, /100dvh/);
  assert.match(css, /max-width: 1040px/);
  assert.match(css, /max-width: 1180px/);
  assert.match(css, /max-height: 500px/);
  assert.match(root, /has-app-header/);
});
