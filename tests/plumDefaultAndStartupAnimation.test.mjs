import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const store = read('../src/store/useDayflowStore.ts');
const onboarding = read('../src/features/onboarding/OnboardingExperience.tsx');
const app = read('../src/app/App.tsx');
const styles = read('../src/styles/globals.css');

test('Plum is the default and reset accent for DayFlow', () => {
  assert.match(store, /theme: \{ mode: 'light', primaryColor: '#7854A8', fontFamily: 'Plus Jakarta Sans' \}/);
  const resetStart = store.indexOf('resetTheme: async');
  const resetEnd = store.indexOf('  showToast: (message: string) => {', resetStart);
  const reset = store.slice(resetStart, resetEnd);
  assert.match(reset, /primaryColor: '#7854A8'/);
  assert.match(reset, /savePreference\('theme_color', '#7854A8'\)/);
  assert.match(onboarding, /theme\.primaryColor === item\.color/);\n  assert.match(onboarding, /const palettes = \[/);
});

test('app launch has a short entrance animation and honors reduced motion', () => {
  assert.match(app, /className="app-startup-enter/);
  assert.match(styles, /\.app-startup-enter\s*\{[^}]*animation: appStartupEnter 360ms/s);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.app-startup-enter\s*\{\s*animation: none;/);
});

test('profile name is blank by default and legacy sample names are not shown', () => {
  assert.match(store, /profileName: '',/);
  assert.match(store, /profileNamePreference\?\.value === 'Benju Guzman' \|\| profileNamePreference\?\.value === 'Guzman Benjo' \? ''/);
  assert.match(onboarding, /useState\(profileName\)/);
  const profile = read('../src/features/profile/pages/ProfileScreen.tsx');
  assert.match(profile, /profileName \|\| 'Name not set'/);
});

test('first-run setup completion is persisted in SQLite and is not reopened by module navigation', () => {
  assert.match(onboarding, /getPreference\('onboarding_completed'\)/);
  assert.match(onboarding, /savePreference\('onboarding_completed', 'true'\)/);
  assert.match(onboarding, /saved\?\.value === 'true'/);
  assert.match(onboarding, /if \(!setupChecked\) return \(/);
  assert.match(onboarding, /Preparing DayFlow/);
  assert.match(onboarding, /if \(!visible\) return null/);
  assert.match(onboarding, /hasExistingUserData/);
  assert.match(onboarding, /void finish\(\)/);
  assert.match(app, /<OnboardingExperience ready=\{databaseReady\} \/>/);
  assert.doesNotMatch(onboarding, /useState\(\(\) => \{\s*try \{ return localStorage\.getItem\(STORAGE_KEY\)/);
});
