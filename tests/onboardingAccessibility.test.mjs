import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const onboarding = readFileSync(new URL('../src/features/onboarding/OnboardingExperience.tsx', import.meta.url), 'utf8');

test('first-run onboarding explains DayFlow modules and the center quick-add button', () => {
  assert.match(onboarding, /DAYFLOW · FIRST-TIME SETUP/);
  assert.match(onboarding, /Get started/);
  assert.match(onboarding, /What does the \+ button do\?/);
  assert.match(onboarding, /Add Expense/);
  assert.match(onboarding, /Create Savings Goal/);
  assert.match(onboarding, /Create Task/);
  assert.match(onboarding, /Add Event/);
});

test('profile setup supports a name and locally saved cropped profile picture', () => {
  assert.match(onboarding, /dayflow-profile-name/);
  assert.match(onboarding, /profile_photo_data_url/);
  assert.match(onboarding, /ImageCropper/);
  assert.match(onboarding, /Your name and profile picture appear in the top area/);
});

test('appearance choices apply the selected color and font immediately', () => {
  assert.match(onboarding, /onClick=\{\(\) => updateAppearance\(item\.color, theme\.fontFamily\)\}/);
  assert.match(onboarding, /onClick=\{\(\) => updateAppearance\(theme\.primaryColor, font\)\}/);
  assert.match(onboarding, /LIVE PREVIEW · APPLIES IMMEDIATELY/);
  assert.match(onboarding, /applyTheme\('light', color, font, false\)/);
});

test('optional permissions do not block setup and completion summarizes preferences', () => {
  assert.match(onboarding, /Notifications · optional/);
  assert.match(onboarding, /Photos and files · when used/);
  assert.match(onboarding, /You can skip optional access/);
  assert.match(onboarding, /Your preferences/);
  assert.match(onboarding, /Open DayFlow/);
});
